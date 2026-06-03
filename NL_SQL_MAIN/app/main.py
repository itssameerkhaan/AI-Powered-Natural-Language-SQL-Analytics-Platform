import json
import re
import math
from functools import lru_cache
from httpx import ConnectError
from typing import List, Optional
from pydantic import BaseModel, Field


from app.core.constants import Table_schema
from app.db.db_connections import run_sql
from app.models.llm_config import exp_llm, sql_llm
from app.services.execute_queries import execute
from app.services.prompt_builder import (
    get_prompt_for_explanation_and_chart,
    get_prompt_for_explanation,
    get_prompt_for_chart_selection,
    get_prompt_for_sql_query,
)
from app.services.char_selection import is_numeric_like, select_chart_config
from app.services.prompt_creation import get_classification_prompt,final_followup_question,get_all_sql_generation_prompt, get_explaination_prompt
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage, SystemMessage

import pandas as pd
from pandas.errors import DatabaseError
app = FastAPI()
ALLOWED_CHART_TYPES = {"bar", "line", "pie"}

SQL_KEYWORDS = {
    "SELECT", "TOP", "AS", "DISTINCT", "COUNT", "SUM", "AVG", "MIN", "MAX",
    "CAST", "CONVERT", "DATEADD", "DATEDIFF", "BETWEEN", "AND", "OR", "NOT",
    "LIKE", "IN", "IS", "NULL", "CASE", "WHEN", "THEN", "ELSE", "END",
    "FROM", "WHERE", "GROUP", "ORDER", "BY", "HAVING", "ASC", "DESC", "ON",
}


def is_followup_question(q: str) -> bool:
    """
    Detects if a question is a follow-up question (refers to previous context).
    
    Args:
        q: The question to analyze
        
    Returns:
        True if question contains follow-up keywords; False otherwise
    """
    keywords = ["that", "it", "those", "these", "last", "previous", "above"]
    return any(word in q.lower() for word in keywords)


@lru_cache(maxsize=1)
def get_table_columns_map():
    table_columns = {}

    for table in Table_schema.Tables:
        result = run_sql(
            f"""
            SELECT c.name AS ColumnName
            FROM sys.columns c
            WHERE c.object_id = OBJECT_ID('{table}')
            ORDER BY c.column_id
            """
        )
        table_columns[table] = {row["ColumnName"].upper() for row in result}

    return table_columns


def extract_primary_table(sql_query: str):
    match = re.search(r"\bFROM\s+([A-Za-z_][A-Za-z0-9_]*)", sql_query or "", re.IGNORECASE)
    return match.group(1) if match else None


def extract_select_columns(sql_query: str):
    match = re.search(r"\bSELECT\s+(.*?)\s+\bFROM\b", sql_query or "", re.IGNORECASE | re.DOTALL)
    if not match:
        return set()

    select_part = re.sub(r"^\s*TOP\s+\d+\s+", "", match.group(1), flags=re.IGNORECASE)
    columns = set()

    for expression in select_part.split(","):
        expr = re.sub(r"\s+AS\s+[A-Za-z_][A-Za-z0-9_]*\s*$", "", expression.strip(), flags=re.IGNORECASE)
        if not expr or expr == "*":
            continue

        identifiers = re.findall(r"\b[A-Za-z_][A-Za-z0-9_]*\b", expr)
        for token in identifiers:
            upper_token = token.upper()
            if upper_token not in SQL_KEYWORDS and not upper_token.isdigit():
                columns.add(upper_token)

    return columns


class ChatHistoryItem(BaseModel):
    user_query: str
    sql_response: str
    explanation: Optional[str] = None
    subject_area: Optional[str] = Field(default=None, alias="Subject_area")

    class Config:
        populate_by_name = True

"""
class QueryRequest(BaseModel):
    user_input: str
    chat_history: Optional[List[ChatHistoryItem]] = None
"""

class QueryRequest(BaseModel):
    user_input: str
    chat_history: Optional[List[ChatHistoryItem]] = None
    cached_sql: Optional[str] = None          # NEW: SQL from semantic cache
    skip_sql_generation: Optional[bool] = False  # NEW: if True, skip LLM SQL step
    subject_area: Optional[str] = None  # Subject area selected from dropdown, defaults to None

def extract_where_columns(sql_query: str):
    match = re.search(
        r"\bWHERE\s+(.*?)(?:\bGROUP\s+BY\b|\bORDER\s+BY\b|\bHAVING\b|$)",
        sql_query or "",
        re.IGNORECASE | re.DOTALL,
    )
    if not match:
        return set()

    where_part = match.group(1)

    # 🔥 IMPORTANT: remove string literals (values)
    where_part = re.sub(r"'[^']*'", "", where_part)

    columns = set()

    # Extract only columns BEFORE operators
    matches = re.findall(r"\b([A-Za-z_][A-Za-z0-9_]*)\s*(=|>|<|LIKE|IN)", where_part, re.IGNORECASE)

    for col, _ in matches:
        upper_col = col.upper()
        if upper_col not in SQL_KEYWORDS:
            columns.add(upper_col)

    return columns


def convert_limit_to_top(sql_query: str):
    """Convert MySQL LIMIT syntax to SQL Server TOP/OFFSET syntax."""

    if not sql_query:
        return sql_query

    sql_query = re.sub(
        r"\bLIMIT\s+(\d+)\s*,\s*(\d+)\b",
        r"OFFSET \1 ROWS FETCH NEXT \2 ROWS ONLY",
        sql_query,
        flags=re.IGNORECASE,
    )

    simple_limit = re.search(r"\bLIMIT\s+(\d+)\s*;?\s*$", sql_query, re.IGNORECASE)
    if not simple_limit:
        return sql_query

    limit_value = simple_limit.group(1)
    sql_query = sql_query[:simple_limit.start()].rstrip()

    if re.search(r"\bTOP\s+\d+\b", sql_query, re.IGNORECASE):
        return sql_query

    return re.sub(
        r"\bSELECT\s+(DISTINCT\s+)?",
        lambda match: f"SELECT {match.group(1) or ''}TOP {limit_value} ",
        sql_query,
        flags=re.IGNORECASE,
        count=1,
    )


def validate_and_rewrite_table(sql_query: str):
    """Apply final lightweight SQL Server syntax cleanup."""

    sql_query = re.sub(r"`([^`]+)`", r"[\1]", sql_query)
    return convert_limit_to_top(sql_query)

def extract_batch_ids(user_input: str):
    return list(dict.fromkeys(re.findall(r"\b\d{6,}\b", user_input or "")))


def is_batch_count_comparison(user_input: str):
    lowered_question = (user_input or "").lower()
    batch_ids = extract_batch_ids(user_input)
    return (
        len(batch_ids) >= 2
        and "batch" in lowered_question
        and ("how many" in lowered_question or "count" in lowered_question)
        and "container" in lowered_question
    )


def extract_iso_dates(user_input: str):
    return list(dict.fromkeys(re.findall(r"\b\d{4}-\d{2}-\d{2}\b", user_input or "")))


def is_mdate_trend_query(user_input: str):
    lowered_question = (user_input or "").lower()
    dates = extract_iso_dates(user_input)
    return (
        "mdate" in lowered_question
        and len(dates) >= 2
        and ("count" in lowered_question or "how many" in lowered_question or "number" in lowered_question)
        and "container" in lowered_question
    )


def build_mdate_trend_sql(user_input: str):
    dates = extract_iso_dates(user_input)
    if len(dates) < 2:
        return None

    start_date, end_date = dates[0], dates[1]
    return (
        "SELECT CAST(MDATE AS DATE) AS MDATE_DATE, COUNT(ID_CONTAINER) AS CONTAINER_COUNT "
        "FROM view_container_filter "
        f"WHERE CAST(MDATE AS DATE) BETWEEN '{start_date}' AND '{end_date}' "
        "GROUP BY CAST(MDATE AS DATE) "
        "ORDER BY MDATE_DATE"
    )


def extract_packaging_ids(user_input: str):
    return list(
        dict.fromkeys(
            re.findall(r"\b[A-Z0-9]{4,}\b", (user_input or "").upper())
        )
    )


def is_packaging_distribution_query(user_input: str):
    lowered_question = (user_input or "").lower()
    packaging_ids = extract_packaging_ids(user_input)
    return (
        "packaging" in lowered_question
        and len(packaging_ids) >= 1
        and any(token in lowered_question for token in ["distribution", "percentage", "share", "breakdown"])
        and "container" in lowered_question
    )


def is_packaging_count_query(user_input: str):
    lowered_question = (user_input or "").lower()
    packaging_ids = extract_packaging_ids(user_input)
    return (
        "packaging" in lowered_question
        and len(packaging_ids) >= 1
        and ("how many" in lowered_question or "count" in lowered_question or "number" in lowered_question)
        and "container" in lowered_question
        and not any(token in lowered_question for token in ["distribution", "percentage", "share", "breakdown"])
    )


def build_packaging_count_sql(user_input: str):
    packaging_ids = extract_packaging_ids(user_input)
    if not packaging_ids:
        return None

    if len(packaging_ids) == 1:
        packaging_id = packaging_ids[0]
        return (
            "SELECT COUNT(ID_CONTAINER) AS CONTAINER_COUNT "
            "FROM view_container_filter "
            f"WHERE ID_PACKAGING = '{packaging_id}'"
        )

    values = ", ".join(f"'{packaging_id}'" for packaging_id in packaging_ids)
    return (
        "SELECT ID_PACKAGING, COUNT(ID_CONTAINER) AS CONTAINER_COUNT "
        "FROM view_container_filter "
        f"WHERE ID_PACKAGING IN ({values}) "
        "GROUP BY ID_PACKAGING "
        "ORDER BY ID_PACKAGING"
    )


def build_packaging_distribution_sql(user_input: str):
    packaging_ids = extract_packaging_ids(user_input)
    if not packaging_ids:
        return None

    values = ", ".join(f"'{packaging_id}'" for packaging_id in packaging_ids)
    return (
        "SELECT ID_PACKAGING, COUNT(ID_CONTAINER) AS CONTAINER_COUNT, "
        "CAST(COUNT(ID_CONTAINER) AS FLOAT) * 100.0 / "
        f"(SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE ID_PACKAGING IN ({values})) AS PERCENTAGE "
        "FROM view_container_filter "
        f"WHERE ID_PACKAGING IN ({values}) "
        "GROUP BY ID_PACKAGING "
        "ORDER BY CONTAINER_COUNT DESC"
    )


def build_batch_count_comparison_sql(user_input: str):
    batch_ids = extract_batch_ids(user_input)
    if len(batch_ids) < 2:
        return None

    values = ", ".join(f"'{batch_id}'" for batch_id in batch_ids)
    return (
        "SELECT BATCH, COUNT(ID_CONTAINER) AS CONTAINER_COUNT "
        "FROM view_container_filter "
        f"WHERE BATCH IN ({values}) "
        "GROUP BY BATCH "
        "ORDER BY BATCH"
    )


def infer_value_key_from_sql(sql_query: str):
    normalized_sql = " ".join((sql_query or "").split()).lower()

    alias_match = re.search(r"\bas\s+([a-zA-Z_][a-zA-Z0-9_]*)", sql_query or "", re.IGNORECASE)
    if alias_match:
        return alias_match.group(1)

    if "count(" in normalized_sql and "id_container" in normalized_sql:
        return "CONTAINER_COUNT"
    if "count(" in normalized_sql:
        return "COUNT_VALUE"
    if "sum(" in normalized_sql:
        return "SUM_VALUE"
    if "avg(" in normalized_sql:
        return "AVG_VALUE"
    if "min(" in normalized_sql:
        return "MIN_VALUE"
    if "max(" in normalized_sql:
        return "MAX_VALUE"

    return "VALUE"


def is_numeric_value(value):
    return is_numeric_like(value)


def is_time_dimension_key(key):
    normalized = str(key or "").strip().lower()
    normalized = normalized.replace("_", " ").replace("-", " ")
    words = set(normalized.split())

    if any(token in words for token in {"month", "year", "date", "day", "week", "quarter"}):
        return True

    return any(token in normalized for token in ["mdate", "created date", "updated date"])


#this is for cleaning Nane value from executed data
def clean_nan(obj):
    if isinstance(obj, list):
        return [clean_nan(i) for i in obj]
    elif isinstance(obj, dict):
        return {k: clean_nan(v) for k, v in obj.items()}
    elif isinstance(obj, float) and math.isnan(obj):
        return None
    return obj

def infer_chart_columns(executed_data):
    # Handle None, empty list, or non-list types
    if not executed_data or not isinstance(executed_data, list) or not isinstance(executed_data[0], dict):
        return [], []

    keys = list(executed_data[0].keys())
    numeric_keys = []
    categorical_keys = []

    for key in keys:
        values = [row.get(key) for row in executed_data]
        if is_time_dimension_key(key):
            categorical_keys.append(key)
        elif values and all(is_numeric_value(value) or value is None for value in values):
            numeric_keys.append(key)
        else:
            categorical_keys.append(key)

    return categorical_keys, numeric_keys


def choose_default_chart_config(executed_data, user_input=""):
    if not executed_data:
        return {
            "showChart": False,
            "chartType": "bar",
            "xKey": None,
            "yKey": None,
            "title": "Query Result Chart",
        }

    categorical_keys, numeric_keys = infer_chart_columns(executed_data)
    first_row = executed_data[0] if executed_data else {}

    if is_batch_count_comparison(user_input):
        return {
            "showChart": True,
            "chartType": "bar",
            "xKey": "BATCH" if "BATCH" in first_row else (categorical_keys[0] if categorical_keys else "label"),
            "yKey": "CONTAINER_COUNT" if "CONTAINER_COUNT" in first_row else (numeric_keys[0] if numeric_keys else None),
            "title": "Containers in Batches",
        }

    if is_packaging_count_query(user_input):
        first_row = executed_data[0] if executed_data else {}
        if "ID_PACKAGING" in first_row:
            return {
                "showChart": True,
                "chartType": "bar",
                "xKey": "ID_PACKAGING",
                "yKey": "CONTAINER_COUNT",
                "title": "Containers by Packaging",
            }
        return {
            "showChart": True,
            "chartType": "bar",
            "xKey": "label",
            "yKey": "CONTAINER_COUNT" if "CONTAINER_COUNT" in first_row else (numeric_keys[0] if numeric_keys else None),
            "title": "Containers in Packaging",
        }

    if is_mdate_trend_query(user_input):
        first_row = executed_data[0] if executed_data else {}
        return {
            "showChart": True,
            "chartType": "line",
            "xKey": "MDATE_DATE" if "MDATE_DATE" in first_row else (categorical_keys[0] if categorical_keys else None),
            "yKey": "CONTAINER_COUNT" if "CONTAINER_COUNT" in first_row else (numeric_keys[0] if numeric_keys else None),
            "title": "Container Count by Date",
        }

    if is_packaging_distribution_query(user_input):
        first_row = executed_data[0] if executed_data else {}
        return {
            "showChart": True,
            "chartType": "pie",
            "xKey": "ID_PACKAGING" if "ID_PACKAGING" in first_row else (categorical_keys[0] if categorical_keys else None),
            "yKey": "PERCENTAGE" if "PERCENTAGE" in first_row else ("CONTAINER_COUNT" if "CONTAINER_COUNT" in first_row else (numeric_keys[0] if numeric_keys else None)),
            "title": "Container Distribution by Packaging",
        }

    if len(first_row.keys()) == 1 and numeric_keys:
        return {
            "showChart": True,
            "chartType": "bar",
            "xKey": "label",
            "yKey": numeric_keys[0],
            "title": "Query Result Chart",
        }

    if categorical_keys and numeric_keys:
        x_key = categorical_keys[0]
        chart_type = "line" if any(token in x_key.lower() for token in ["date", "time", "month", "year"]) else "bar"
        if len(executed_data) <= 6 and chart_type == "bar":
            chart_type = "pie"
        return {
            "showChart": True,
            "chartType": chart_type,
            "xKey": x_key,
            "yKey": numeric_keys[0],
            "title": "Query Result Chart",
        }

    return {
        "showChart": False,
        "chartType": "bar",
        "xKey": None,
        "yKey": numeric_keys[0] if numeric_keys else None,
        "title": "Query Result Chart",
    }


def normalize_graph_from_axes(executed_data, chart_type, x_key, y_key, title):
    if not executed_data:
        return {
            "showChart": False,
            "chartType": chart_type,
            "xKey": x_key,
            "yKey": y_key,
            "title": title,
            "labels": [],
            "values": [],
            "data": [],
        }

    if x_key == "label":
        data = [
            {
                **row,
                "label": f"Result {index + 1}" if len(executed_data) > 1 else "Result",
            }
            for index, row in enumerate(executed_data)
        ]
    else:
        data = executed_data

    labels = [str(row.get(x_key, "")) for row in data] if x_key else []
    values = [row.get(y_key, 0) for row in data] if y_key else []
    first_row = data[0] if data else {}
    has_valid_axes = (
        bool(x_key)
        and bool(y_key)
        and isinstance(first_row, dict)
        and x_key in first_row
        and y_key in first_row
    )

    show_chart = bool(data) and has_valid_axes

    return {
        "showChart": show_chart,
        "chartType": chart_type,
        "xKey": x_key,
        "yKey": y_key,
        "title": title,
        "labels": labels,
        "values": values,
        "data": data,
    }


def rewrite_comparison_count_query(user_input: str, sql_query: str):
    batch_ids = re.findall(r"\b\d{6,}\b", user_input or "")
    unique_batch_ids = list(dict.fromkeys(batch_ids))
    lowered_question = (user_input or "").lower()
    normalized_sql = " ".join((sql_query or "").split()).lower()

    if len(unique_batch_ids) < 2:
        return sql_query

    if "how many" not in lowered_question and "count" not in lowered_question:
        return sql_query

    if "view_container_filter" not in normalized_sql:
        return sql_query

    if "count(" not in normalized_sql:
        return sql_query

    select_match = re.search(r"select\s+(.*?)\s+from\s", normalized_sql, re.IGNORECASE)
    selected_columns = select_match.group(1) if select_match else ""

    if "group by" in normalized_sql and "batch" in normalized_sql and "batch" in selected_columns:
        return sql_query

    return build_batch_count_comparison_sql(user_input) or sql_query


def normalize_executed_data(executed_data, sql_query=""):
    if isinstance(executed_data, pd.DataFrame):
        executed_data = executed_data.to_dict(orient="records")

    cleaned = []
    fallback_value_key = infer_value_key_from_sql(sql_query)

    for row in executed_data:
        cleaned_row = {}
        unnamed_index = 0
        for key, value in row.items():
            normalized_key = key
            if normalized_key is None or str(normalized_key).strip() == "":
                normalized_key = fallback_value_key if unnamed_index == 0 else f"{fallback_value_key}_{unnamed_index + 1}"
                unnamed_index += 1
            cleaned_row[str(normalized_key)] = value.item() if hasattr(value, "item") else value
        cleaned.append(cleaned_row)

    return cleaned


def build_graph_payload(executed_data, user_input=None, sql_query=None):
    try:
        default_config = choose_default_chart_config(executed_data, user_input=user_input or "")
        return normalize_graph_from_axes(
            executed_data=executed_data,
            chart_type=default_config["chartType"],
            x_key=default_config["xKey"],
            y_key=default_config["yKey"],
            title=default_config["title"],
        )
    except Exception as error:
        print("Graph conversion error:", str(error))
        return normalize_graph_from_axes(
            executed_data=[],
            chart_type="bar",
            x_key=None,
            y_key=None,
            title="Query Result Chart",
        )


def extract_json_object(raw_text: str):
    raw_text = raw_text.strip()
    start = raw_text.find("{")
    end = raw_text.rfind("}")

    if start == -1 or end == -1 or end <= start:
        raise ValueError("No JSON object found in LLM response.")

    return json.loads(raw_text[start : end + 1])


def apply_chart_config(graph, executed_data, chart_config, user_input=""):
    # Extract preview data if dictionary format (summary format)
    if isinstance(executed_data, dict):
        executed_data = executed_data.get('preview', [])
    
    if not executed_data:
        graph["showChart"] = False
        return graph

    default_config = choose_default_chart_config(executed_data, user_input=user_input)
    chart_type = chart_config.get("chartType", default_config["chartType"])
    if chart_type not in ALLOWED_CHART_TYPES:
        chart_type = default_config["chartType"]

    show_chart = chart_config.get("showChart", default_config["showChart"])
    if not isinstance(show_chart, bool):
        show_chart = default_config["showChart"]

    categorical_keys, numeric_keys = infer_chart_columns(executed_data)
    desired_x_key = chart_config.get("xKey", default_config["xKey"])
    desired_y_key = chart_config.get("yKey", default_config["yKey"])
    first_row = executed_data[0] if executed_data else {}

    if desired_y_key not in numeric_keys:
        desired_y_key = default_config["yKey"]
    if desired_y_key not in numeric_keys:
        desired_y_key = numeric_keys[0] if numeric_keys else None

    if desired_x_key != "label" and desired_x_key not in first_row:
        desired_x_key = default_config["xKey"]
    if desired_x_key != "label" and desired_x_key not in first_row:
        desired_x_key = categorical_keys[0] if categorical_keys else None

    if desired_x_key == "label" and len(first_row.keys()) > 1:
        desired_x_key = categorical_keys[0] if categorical_keys else default_config["xKey"]

    if not desired_x_key and numeric_keys and len(first_row.keys()) == 1:
        desired_x_key = "label"

    if (not categorical_keys or not numeric_keys) and desired_x_key != "label":
        show_chart = False
        desired_x_key = None

    if chart_type == "pie" and (not categorical_keys or not desired_x_key or desired_x_key == "label"):
        chart_type = "bar"

    if not show_chart:
        return {
            "showChart": False,
            "chartType": chart_type,
            "xKey": desired_x_key,
            "yKey": desired_y_key,
            "title": chart_config.get("title", default_config["title"]),
            "labels": [],
            "values": [],
            "data": [],
        }

    return normalize_graph_from_axes(
        executed_data=executed_data,
        chart_type=chart_type,
        x_key=desired_x_key,
        y_key=desired_y_key,
        title=chart_config.get("title", default_config["title"]),
    )








async def generate_explanation_and_graph(user_question, sql_query, executed_data, graph):
    """
    Generate explanation and chart configuration using separate LLM calls.
    
    This function:
    1. Calls the explanation LLM separately for data interpretation
    2. Uses predefined chart rules first, then LLM fallback for chart selection
    
    Args:
        user_question: The original user question
        sql_query: The SQL query that was executed
        executed_data: The query result data (list or summary dict with 'preview' key)
        graph: The initial graph payload
    
    Returns:
        Tuple of (explanation, graph)
    """
    
    # Extract preview if summary format
    explanation_data = executed_data.get('preview', []) if isinstance(executed_data, dict) else executed_data
    
    # ==================== STEP 1: Generate Explanation ====================
    explanation_prompt = get_prompt_for_explanation(
        user_question=user_question,
        data=explanation_data,
        sql_query=sql_query,
    )
    
    explanation = "No explanation generated."
    try:
        print("Calling Explanation LLM.............................................................")
        explanation_response = await exp_llm.ainvoke(explanation_prompt)
        explanation = explanation_response.content.strip() or "No explanation generated."
        print(f"Explanation: {explanation}")
    except ConnectError as error:
        raise RuntimeError(
            "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
            "or set OLLAMA_BASE_URL to your Ollama server."
        ) from error
    except Exception as error:
        print(f"Explanation generation error: {str(error)}")
        # Continue with default explanation
    
    
    # ==================== STEP 2: Select Chart Configuration ====================
    async def chart_llm_fallback(user_q, data, sql_q):
        """
        Fallback function to call LLM for chart selection if no predefined rule matches.
        """
        try:
            print("Calling Chart Selection LLM.............................................................")
            chart_prompt = get_prompt_for_chart_selection(
                user_question=user_q,
                data=data,
                sql_query=sql_q,
            )
            chart_response = await exp_llm.ainvoke(chart_prompt)
            chart_config = extract_json_object(chart_response.content)
            print(f"Chart config from LLM: {chart_config}")
            return chart_config
        except Exception as error:
            print(f"Chart selection LLM error: {str(error)}")
            return {"showChart": False}
    
    # Try predefined rules first, then LLM
    chart_config = await select_chart_config(
        data=executed_data,
        user_question=user_question,
        sql_query=sql_query,
        llm_fallback_function=chart_llm_fallback
    )
    
    print(f"Final chart config: {chart_config}")
    graph = apply_chart_config(graph, executed_data, chart_config, user_input=user_question)
    print(f"Final graph payload: {graph}")
    
    return explanation, graph





# async def generate_explanation_and_graph(user_question, sql_query, executed_data, graph):
#     # Extract preview rows from the summary object
#     preview_rows = executed_data.get("preview", []) if isinstance(executed_data, dict) else executed_data
#     # Prepare columns from preview rows
#     columns = json.dumps(list(preview_rows[0].keys())) if preview_rows else "[]"
#     # Prepare executed_result as JSON string for the prompt
#     executed_result_json = json.dumps(executed_data, indent=2) if isinstance(executed_data, dict) else json.dumps(preview_rows, indent=2)
    
#     prompt = get_explaination_prompt(
#         user_question=user_question,
#         sql_query=sql_query,
#         executed_result=executed_result_json,
#         columns=columns
#     )

#     # print("EXPLAINATION PROMPT IS :- ",prompt)

#     try:
#         print("Calling Explanation LLM.............................................................")
#         response = await exp_llm.ainvoke(prompt)

#         print("THIS IS THE RESPONSE OF EXPLAINATIONS :- \n",response.content)
#     except ConnectError as error:
#         raise RuntimeError(
#             "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
#             "or set OLLAMA_BASE_URL to your Ollama server."
#         ) from error
#     except Exception as error:
#         print("Explanation/chart planning fallback:", str(error))
#         return "No explanation generated.", graph

#     try:
#         payload = extract_json_object(response.content)
#     except Exception as error:
#         print("Explanation/chart JSON fallback:", str(error))
#         return response.content.strip(), graph

#     explanation = payload.get("explanation", "").strip() or "No explanation generated."
#     chart_config = payload.get("chart", {}) if isinstance(payload.get("chart"), dict) else {}
#     graph = apply_chart_config(graph, preview_rows, chart_config, user_input=user_question)

#     return explanation, graph

"""
async def prepare_query_parts(user_input: str, chat_history: list = None):
    print("User question:", user_input)
    print("Chat history received:", chat_history)

    user_question = user_input
    sql_query = None

    if is_batch_count_comparison(user_input):
        sql_query = build_batch_count_comparison_sql(user_input)
        print("Using deterministic grouped comparison SQL:", sql_query)
    elif is_packaging_count_query(user_input):
        sql_query = build_packaging_count_sql(user_input)
        print("Using deterministic packaging count SQL:", sql_query)
    elif is_mdate_trend_query(user_input):
        sql_query = build_mdate_trend_sql(user_input)
        print("Using deterministic MDATE trend SQL:", sql_query)
    elif is_packaging_distribution_query(user_input):
        sql_query = build_packaging_distribution_sql(user_input)
        print("Using deterministic packaging distribution SQL:", sql_query)
    else:
        sql_system_prompt, user_question = get_prompt_for_sql_query(user_question=user_input, chat_history=chat_history)
        messages = [
            SystemMessage(content=sql_system_prompt),
            HumanMessage(content=user_question),
        ]

        print("Calling SQL LLM...")
        try:
            response = await sql_llm.ainvoke(messages)
        except ConnectError as error:
            raise RuntimeError(
                "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
                "or set OLLAMA_BASE_URL to your Ollama server."
            ) from error

        print("LLM raw response:", response.dict())
        sql_query = response.content.replace("```sql", "").replace("```", "").strip()
        sql_query = rewrite_comparison_count_query(user_input, sql_query)
"""


def summarize_result_for_llm(executed_data, top_n=10):
    if not executed_data:
        return {
            "preview": [],
            "summary_text": "No data found."
        }

    total_rows = len(executed_data)

    # detect numeric columns
    numeric_keys = []
    sample = executed_data[0]

    for k, v in sample.items():
        if isinstance(v, (int, float)):
            numeric_keys.append(k)

    # top N rows
    preview = executed_data[:top_n]

    summary_text = f"Showing top {min(top_n, total_rows)} of {total_rows} rows."

    # totals
    totals = {}
    for key in numeric_keys:
        totals[key] = sum(row.get(key, 0) or 0 for row in executed_data)

    if totals:
        summary_text += f" Total summary: {totals}"

    return {
        "preview": preview,
        "summary_text": summary_text,
        "total_rows": total_rows,
        "totals": totals
    }



def clean_sql_query(sql_query: str):
    """Clean SQL query by removing extra text, markdown, and converting MySQL syntax to MS SQL Server."""
    
    # Remove markdown code fences (```sql, ```, etc.)
    sql_query = re.sub(r"```(?:sql)?|```", "", sql_query, flags=re.IGNORECASE).strip()

    # Remove stray braces and brackets
    sql_query = sql_query.replace("{", "").replace("}", "").replace("[", "").replace("]", "").strip()

    # Keep the complete SELECT statement. The previous regex could stop at a
    # newline before FROM, turning "SELECT COUNT(...)\nFROM ..." into SELECT only.
    select_match = re.search(r"\bSELECT\b", sql_query, re.IGNORECASE)
    if select_match:
        sql_query = sql_query[select_match.start():]
        if ";" in sql_query:
            sql_query = sql_query.split(";", 1)[0]
        sql_query = sql_query.strip()

    # Remove all text after common explanation markers
    stop_patterns = [
        r"\n\s*(?:--.*)?(?:This|The|It|Here|Note|Explanation|Result|Here's|To|Now)\b",
        r"\n\s*(?:--.*)?(?:The result|The query|The SQL|Example|Another|You can|Let me|According)",
    ]
    for pattern in stop_patterns:
        sql_query = re.split(pattern, sql_query, flags=re.IGNORECASE)[0]

    # Remove SQL comments (-- style)
    sql_query = re.sub(r"--[^\n]*", "", sql_query)
    sql_query = re.sub(r"/\*[\s\S]*?\*/", "", sql_query)

    # Split by lines and remove lines that look like prose
    sql_lines = []
    prose_patterns = re.compile(
        r"^\s*(?:this|the|it|here|note|explanation|result|here's|to|now|another|you can|let me|according|please|thanks|hope|best|should|would|could|can|may|might|will|also)",
        re.IGNORECASE,
    )
    
    for line in sql_query.splitlines():
        stripped = line.strip()
        # Skip empty lines and prose-like lines
        if not stripped or prose_patterns.search(stripped):
            continue
        sql_lines.append(line)
    
    sql_query = "\n".join(sql_lines).strip()

    # ==================== CONVERT MYSQL SYNTAX TO MS SQL SERVER ====================
    # Convert LIMIT to TOP
    # Pattern: ... LIMIT n or ... LIMIT offset, count
    sql_query = convert_limit_to_top(sql_query)

    # Normalize spaces and newlines
    sql_query = re.sub(r"\s+\n", "\n", sql_query)
    sql_query = re.sub(r"\n{2,}", "\n", sql_query)
    sql_query = re.sub(r"\s+", " ", sql_query).strip()

    return sql_query


def enforce_safe_sql(sql_query: str):
    """Enforce MS SQL Server syntax and safety rules."""

    has_top = re.search(r"\bTOP\s+\d+\b", sql_query, re.IGNORECASE)
    has_group_by = re.search(r"\bGROUP\s+BY\b", sql_query, re.IGNORECASE)
    aggregate_total = re.search(
        r"\bSELECT\s+(?:DISTINCT\s+)?(?:COUNT|SUM|AVG|MIN|MAX)\s*\(",
        sql_query,
        re.IGNORECASE,
    )

    # Block SELECT * and replace with TOP clause
    if not has_top and re.search(r"\bSELECT\s+\*", sql_query, re.IGNORECASE):
        sql_query = re.sub(
            r"\bSELECT\s+\*",
            "SELECT TOP 100 *",
            sql_query,
            flags=re.IGNORECASE
        )
        has_top = True

    # Enforce TOP clause for record-returning queries if not present.
    if not has_top and not (aggregate_total and not has_group_by):
        sql_query = re.sub(
            r"\bSELECT\s+(DISTINCT\s+)?",
            lambda match: f"SELECT {match.group(1) or ''}TOP 100 ",
            sql_query,
            flags=re.IGNORECASE,
            count=1
        )

    return sql_query


def convert_mysql_to_mssql(sql_query: str):
    """Convert MySQL syntax to MS SQL Server syntax."""
    
    # Convert backtick identifiers to square brackets
    sql_query = re.sub(r"`([^`]+)`", r"[\1]", sql_query)
    
    # Convert auto_increment to IDENTITY (handled during table creation)
    sql_query = re.sub(r"\bAUTO_INCREMENT\b", "IDENTITY(1,1)", sql_query, flags=re.IGNORECASE)
    
    sql_query = convert_limit_to_top(sql_query)
    
    # Convert CAST with different syntax if needed
    sql_query = re.sub(
        r"CAST\s*\(([^)]+)\s+AS\s+CHAR\b",
        r"CAST(\1 AS VARCHAR",
        sql_query,
        flags=re.IGNORECASE
    )
    sql_query = re.sub(
        r"CAST\s*\(([^)]+)\s+AS\s+TEXT\b",
        r"CAST(\1 AS VARCHAR(MAX)",
        sql_query,
        flags=re.IGNORECASE
    )
    
    # Convert IFNULL to ISNULL (MS SQL Server)
    sql_query = re.sub(
        r"\bIFNULL\s*\(",
        "ISNULL(",
        sql_query,
        flags=re.IGNORECASE
    )
    
    return sql_query

def extract_subject_area(model_output,valid_subjects):

    model_output = re.sub(r'\*+', '', model_output).strip()
    text = model_output.strip()

    # Check first line first
    first_line = text.splitlines()[0].strip()

    for subject in valid_subjects:
        pattern = r'^' + re.escape(subject) + r'$'
        if re.search(pattern, first_line, re.IGNORECASE):
            return subject

    # fallback: search whole text
    for subject in valid_subjects:
        pattern = r'\b' + re.escape(subject) + r'\b'
        if re.search(pattern, text, re.IGNORECASE):
            return subject

    return "Others"

async def prepare_query_parts(user_input: str, chat_history: list = None, cached_sql: str = None, skip_sql_generation: bool = False, subject_area: str = None):
    print("User question:", user_input)
    # print("Chat history received:", chat_history)

    user_question = user_input
    sql_query = None
    subject = subject_area  # Use passed subject_area or None

    # ------------------------------------------------------------------
    # NEW: If Django found a similar past question via semantic search,
    # it sends the cached SQL here. We skip all LLM/deterministic SQL
    # generation and jump straight to execution with the cached SQL.
    # ------------------------------------------------------------------
    # if skip_sql_generation and cached_sql:
    #     sql_query = cached_sql
    #     print(f"[FastAPI] Skipping SQL generation. Using cached SQL: {sql_query[:100]}")

    # if is_batch_count_comparison(user_input):
    #     sql_query = build_batch_count_comparison_sql(user_input)
    #     print("Using deterministic grouped comparison SQL:", sql_query)
    # elif is_packaging_count_query(user_input):
    #     sql_query = build_packaging_count_sql(user_input)
    #     print("Using deterministic packaging count SQL:", sql_query)
    # elif is_mdate_trend_query(user_input):
    #     sql_query = build_mdate_trend_sql(user_input)
    #     print("Using deterministic MDATE trend SQL:", sql_query)
    # elif is_packaging_distribution_query(user_input):
    #     sql_query = build_packaging_distribution_sql(user_input)
    #     print("Using deterministic packaging distribution SQL:", sql_query)
    # else:

    if 2==2:

        print("GETTING SUBJECT IS 123 :- ",subject)

        if subject == None or subject == "":
                #getting classification subjects
            classification_prompt,all_subject_list = get_classification_prompt()
            # print("USING THIS CLASSIFICATION PROMPT :- ",classification_prompt)
            classificatiom_massage = [
                SystemMessage(content=classification_prompt),
                HumanMessage(content=user_input),
            ]
            print("CALLING LLM FOR SUBJECT CLASSIFICATION ....")
            try:
                response_classification = await exp_llm.ainvoke(classificatiom_massage)
                print("CLASSIFIED SUBJECT IS :- ", response_classification.content)
                subject = response_classification.content
                subject = extract_subject_area(model_output=subject,valid_subjects=all_subject_list)
                # subject = re.sub(r'\*+', '', subject).strip()
                print("ROW SUBJECT NAME : -", subject)
                if subject in all_subject_list:
                    subject =subject
                else:
                    subject = "Others_"
            except ConnectError as error:
                raise RuntimeError(
                    "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
                    "or set OLLAMA_BASE_URL to your Ollama server."
                ) from error
            
            # try:
            #     response_classification = await exp_llm.ainvoke(classificatiom_massage)
            #     print("CLASSIFIED SUBJECT IS :- ", response_classification.content)
            #     subject = response_classification.content
            #     subject = re.sub(r'\*+', '', subject).strip()
            #     print("ROW SUBJECT NAME : -", subject)
            #     if subject in ["Container Details", "Preparation Order", "Silo", "Repacking"]:
            #         subject = subject
            #     else:
            #         subject = "Others_"
            #         raise HTTPException(
            #             status_code=400,
            #             detail="Unable to find subject area for this query. please ask only of databse analytics quesetions",
            #         )
            # except ConnectError as error:
            #     raise RuntimeError(
            #         "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
            #         "or set OLLAMA_BASE_URL to your Ollama server."
            #     ) from error
            
        else:
            print("GETTING SUBJECT AREA FROM USER, AND SUBJECT AREA IS :- ",subject)

        


        
        #making follow up questions
        # final_question = user_input;

        if not chat_history:
            print("THERE IS NO ANY PREVIOUS CHAT SO FINAL QUESTION IS USER INPUT")
            final_question = user_input
        else:
            # Check if this is a follow-up question before calling LLM
            if True == False: # not is_followup_question(user_input):
                print("NO REWRITE NEEDED : NOT A FOLLOW-UP QUESTION")
                final_question = user_input
            else:
                print("FOLLOW-UP DETECTED -- CALL LLM TO EXPAND QUESTION WITH CONTEXT")
                filtered_history = [
                    item for item in chat_history
                    if (item.get("subject_area") or item.get("Subject_area", "")).strip().lower() == subject.lower()
                ]

                history_lines = []
                for item in filtered_history:
                    user_q = item.get("user_query")
                    subject_area = item.get("subject_area") or item.get("Subject_area")
                    if user_q:

                        set_a = set(user_q.lower().split())
                        set_b = set(user_input.lower().split())
                        not_include = {'i','each','of','want','which','is','are','the','same','name','count','give','me','number','containers',
                                       'in','maximum','has','have','containers?','highest','show','Show','how','many','there','their','to','for'
                                       'dont',"don't",'on','this','per'}
                        common = set_a.intersection(set_b)
                        common = common - not_include
                        if len(common) >= 1:
                            print("\n inserting this quesion :- ",user_q)
                            print("         common vlaue is :-",common)
                            history_lines.append(f"User: {user_q}")
                    # if subject_area:
                    #     history_lines.append(f"Subject Area: {subject_area}")
                history_lines = history_lines[-5:]
                extracted_previouse_queries = "\n".join(history_lines)
                # print("EXTRACTED PREVIOUSE HISTORY ON SAME SUBJECT IS :- ",extracted_previouse_queries)
                follow_up_question_prompt = final_followup_question(user_question=user_input,chat_history=extracted_previouse_queries,subject=subject)
                # print("\n\nTHIS IS THE PROPT FOR FOLLOW UP QUESTIONS :- ", follow_up_question_prompt)

                final_question_message= [
                    SystemMessage(content=follow_up_question_prompt),
                ]
                print("\n\n CALLING LLM TO GET FINAL QUESTION....")
                try:
                    final_question_response =await exp_llm.ainvoke(final_question_message)
                    print("FINAL QUESTION GENERATED BY LLM IS :- ",final_question_response.content)

                    final_question = final_question_response.content
                except ConnectError as error:
                    raise RuntimeError(
                        "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
                        "or set OLLAMA_BASE_URL to your Ollama server."
                    ) from error
            

        #getting final prompt for each subject area
        print("SUBJECT AREA IS :- SAMEER :- ", subject)
        print("\n\nFINAL QUESTION IS :- ",final_question,"\n\n")
        prompt = get_all_sql_generation_prompt(user_question=final_question,subject_area=subject)
        # print("FINAL PROMPT IS :- ", prompt)


        # sql_system_prompt, user_question = get_prompt_for_sql_query(user_question=user_input, chat_history=chat_history)
        messages = [
            SystemMessage(content=prompt),   #sql_system_prompt
            # HumanMessage(content=final_question),
        ]
        print("Calling SQL LLM...................................................")
        try:
            response = await sql_llm.ainvoke(messages)
        except ConnectError as error:
            raise RuntimeError(
                "Cannot connect to Ollama. Start Ollama on http://127.0.0.1:11434 "
                "or set OLLAMA_BASE_URL to your Ollama server."
            ) from error

        print("LLM raw response:", response.dict())
        sql_query = response.content

        #  CLEAN LLM OUTPUT (removes extra text, markdown, converts MySQL to MS SQL)
        sql_query = clean_sql_query(sql_query)
        print(f"Cleaned SQL:\n{sql_query}")

        # CONVERT MySQL syntax to MS SQL Server
        sql_query = convert_mysql_to_mssql(sql_query)
        print(f"Converted SQL:\n{sql_query}")

        #  ENFORCE SAFE SQL (adds TOP, converts LIMIT, etc.)
        sql_query = enforce_safe_sql(sql_query)
        print(f"Safe SQL:\n{sql_query}")
        
        #  VALIDATE AND REWRITE TABLE IF NEEDED
        sql_query = validate_and_rewrite_table(sql_query)
        print(f"Validated SQL:\n{sql_query}")

    # executed_data = normalize_executed_data(execute(sql_query), sql_query=sql_query)
    try:
        try:
            executed_data = normalize_executed_data(execute(sql_query), sql_query=sql_query)
            executed_data = clean_nan(executed_data)
            executed_data_summary = summarize_result_for_llm(executed_data=executed_data)
            print("THIS IS THE REUSLT OF EXECUTED DATA :- ",executed_data_summary)
        except DatabaseError as error:
            print(f"SQL execution failed: {error}")
            raise HTTPException(
                status_code=400,
                detail="Unable to classify subject area, please explain little more..",
            )

        # Extract the preview list for graph and explanation generation
        executed_data_for_processing = executed_data_summary.get('preview', []) if isinstance(executed_data_summary, dict) else executed_data

        # if is_batch_count_comparison(user_input):
        #     first_row = executed_data_for_processing[0] if executed_data_for_processing else {}
        #     if not isinstance(first_row, dict) or "BATCH" not in first_row:
        #         fallback_sql = build_batch_count_comparison_sql(user_input)
        #         print("Re-running deterministic grouped comparison SQL:", fallback_sql)
        #         executed_data_for_processing = normalize_executed_data(execute(fallback_sql), sql_query=fallback_sql)
        #         sql_query = fallback_sql
        # elif is_packaging_count_query(user_input):
        #     first_row = executed_data_for_processing[0] if executed_data_for_processing else {}
        #     fallback_sql = build_packaging_count_sql(user_input)
        #     if len(extract_packaging_ids(user_input)) > 1:
        #         if not isinstance(first_row, dict) or "ID_PACKAGING" not in first_row:
        #             print("Re-running deterministic packaging count SQL:", fallback_sql)
        #             executed_data_for_processing = normalize_executed_data(execute(fallback_sql), sql_query=fallback_sql)
        #             sql_query = fallback_sql
        # elif is_mdate_trend_query(user_input):
        #     first_row = executed_data_for_processing[0] if executed_data_for_processing else {}
        #     if not isinstance(first_row, dict) or "MDATE_DATE" not in first_row:
        #         fallback_sql = build_mdate_trend_sql(user_input)
        #         print("Re-running deterministic MDATE trend SQL:", fallback_sql)
        #         executed_data_for_processing = normalize_executed_data(execute(fallback_sql), sql_query=fallback_sql)
        #         sql_query = fallback_sql
        # elif is_packaging_distribution_query(user_input):
        #     first_row = executed_data_for_processing[0] if executed_data_for_processing else {}
        #     if not isinstance(first_row, dict) or "ID_PACKAGING" not in first_row:
        #         fallback_sql = build_packaging_distribution_sql(user_input)
        #         print("Re-running deterministic packaging distribution SQL:", fallback_sql)
        #         executed_data = normalize_executed_data(execute(fallback_sql), sql_query=fallback_sql)
        #         sql_query = fallback_sql

        graph = build_graph_payload(executed_data_for_processing, user_input=user_input, sql_query=sql_query)
        graph = clean_nan(graph)
        explanation, graph = await generate_explanation_and_graph(
            user_question=user_question,
            sql_query=sql_query,
            executed_data=executed_data_summary,
            graph=graph,
        )

        return sql_query, executed_data_summary, graph, explanation, subject, final_question
    except Exception as error:
        print(f"Query execution failed: {str(error)}")
        raise HTTPException(
            status_code=400,
            detail="Unable to classify subject area, please explain little more",
        )

"""
@app.post("/ask")
async def generate_sql(request: QueryRequest):
    sql_query, executed_data, graph, explanation = await prepare_query_parts(
        request.user_input, 
        [item.dict() for item in request.chat_history] if request.chat_history else None
    )
    return {
        "sql": sql_query,
        "explanation": explanation,
        "table": executed_data,
        "graph": graph,
    }
"""

@app.post("/ask")
async def generate_sql(request: QueryRequest):
    sql_query, executed_data, graph, explanation, subject, final_question = await prepare_query_parts(
        request.user_input,
        [item.dict() for item in request.chat_history] if request.chat_history else None,
        cached_sql=request.cached_sql,                      # NEW: pass cached SQL
        skip_sql_generation=request.skip_sql_generation,    # NEW: pass skip flag
        subject_area=request.subject_area,                  # NEW: pass subject_area from request
    )
    return {
        "sql": sql_query,
        "explanation": explanation,
        "table": executed_data,
        "graph": graph,
        "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
        "subject_area": subject,
        "final_question": final_question,
    }

@app.get("/ask")
async def generate_sql_get(user_input: str, subject_area: str = None):
    sql_query, executed_data, graph, explanation, subject, final_question = await prepare_query_parts(user_input, subject_area=subject_area)
    return {
        "sql": sql_query,
        "explanation": explanation,
        "table": executed_data,
        "graph": graph,
        "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
        "subject_area": subject,
        "final_question": final_question,
    }


@app.post("/ask-stream")
async def generate_sql_stream_post(request: QueryRequest):
    async def event_stream():
        try:
            sql_query, executed_data, graph, explanation, subject, final_question = await prepare_query_parts(
                request.user_input, 
                [item.dict() for item in request.chat_history] if request.chat_history else None,
                subject_area=request.subject_area
            )

            yield json.dumps(
                {
                    "type": "partial",
                    "sql": sql_query,
                    "graph": graph,
                    "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
                    "table": executed_data,
                    "subject_area": subject,
                    "final_question": final_question,
                }
            ) + "\n"

            yield json.dumps(
                {
                    "type": "final",
                    "sql": sql_query,
                    "explanation": explanation,
                    "graph": graph,
                    "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
                    "table": executed_data,
                    "subject_area": subject,
                    "final_question": final_question,
                }
            ) + "\n"
        except Exception as error:
            yield json.dumps({"type": "error", "error": str(error)}) + "\n"

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")


@app.get("/ask-stream")
async def generate_sql_stream(user_input: str):
    async def event_stream():
        try:
            sql_query, executed_data, graph, explanation, subject, final_question = await prepare_query_parts(user_input)

            yield json.dumps(
                {
                    "type": "partial",
                    "sql": sql_query,
                    "graph": graph,
                    "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
                    "table": executed_data,
                    "subject_area": subject,
                    "final_question": final_question,
                }
            ) + "\n"

            yield json.dumps(
                {
                    "type": "final",
                    "sql": sql_query,
                    "explanation": explanation,
                    "graph": graph,
                    "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
                    "table": executed_data,
                    "subject_area": subject,
                    "final_question": final_question,
                }
            ) + "\n"
        except Exception as error:
            yield json.dumps({"type": "error", "error": str(error)}) + "\n"

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")


# athar
# from fastapi import FastAPI
# from fastapi.middleware.cors import CORSMiddleware

# app = FastAPI()

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# @app.get("/ask")
# def ask_get(user_input: str):
#     return {"sql": "SELECT COUNT(*) FROM employees;"}

# @app.post("/api/chatHistory/ask/")
# def ask_post(data: dict):
#     user_input = data.get("natural_query", "")
#     return {
#         "sql": f"SELECT * FROM table WHERE query = '{user_input}';",
#         "Explanation": "Generated SQL query"
#     }


