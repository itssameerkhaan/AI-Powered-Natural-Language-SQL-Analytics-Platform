"""
Predefined chart selection logic for different result types.

This module contains functions to detect result types and select appropriate 
chart configurations without needing an LLM call.
"""

from typing import Dict, List, Optional, Any


def is_numeric_like(value: Any) -> bool:
    if value is None or isinstance(value, bool):
        return False

    if isinstance(value, (int, float)):
        return True

    if isinstance(value, str):
        value = value.strip()
        if not value:
            return False
        try:
            float(value.replace(",", ""))
            return True
        except ValueError:
            return False

    try:
        float(value)
        return True
    except (ValueError, TypeError):
        return False


def is_time_dimension_column(column_name: str) -> bool:
    normalized = (column_name or "").strip().lower()
    normalized = normalized.replace("_", " ").replace("-", " ")
    words = set(normalized.split())

    if any(token in words for token in {"month", "year", "date", "day", "week", "quarter"}):
        return True

    return any(token in normalized for token in ["mdate", "created date", "updated date"])


def get_chartable_columns(data: List[Dict]) -> tuple[List[str], List[str]]:
    if not data or not isinstance(data[0], dict):
        return [], []

    categorical_columns = []
    numeric_columns = []

    for column in data[0].keys():
        values = [row.get(column) for row in data]
        non_empty_values = [value for value in values if value is not None and value != ""]

        if is_time_dimension_column(column):
            categorical_columns.append(column)
        elif non_empty_values and all(is_numeric_like(value) for value in non_empty_values):
            numeric_columns.append(column)
        else:
            categorical_columns.append(column)

    return categorical_columns, numeric_columns


def is_chartable_result(data: List[Dict]) -> bool:
    """
    A chart is useful when the result has at least one numeric measure.
    A missing category dimension can be represented with generated labels.
    """
    categorical_columns, numeric_columns = get_chartable_columns(data)
    return bool(numeric_columns or (categorical_columns and numeric_columns))


def detect_numeric_column(data: List[Dict], column_name: str) -> bool:
    """
    Check if a column contains numeric values.
    
    Args:
        data: Query result data
        column_name: Column name to check
    
    Returns:
        True if column contains numeric values
    """
    if not data:
        return False

    if is_time_dimension_column(column_name):
        return False
    
    values = [row.get(column_name) for row in data[:5]]
    non_empty_values = [value for value in values if value is not None and value != ""]
    return bool(non_empty_values) and all(is_numeric_like(value) for value in non_empty_values)


def detect_result_type(data: List[Dict]) -> Optional[str]:
    """
    Detect the type of query result to suggest chart type.
    
    Args:
        data: Query result data
    
    Returns:
        One of: 'single_aggregate', 'single_column', 'category_numeric', 
        'time_series', 'multi_column', or None if unknown
    """
    if not data:
        return None
    
    # Single row, single value - aggregate result
    if len(data) == 1:
        first_row = data[0]
        if len(first_row) == 1:
            return 'single_aggregate'
        # Check if it has common aggregate column names
        aggregate_columns = {'count', 'sum', 'avg', 'max', 'min', 'total'}
        col_names = {k.lower() for k in first_row.keys()}
        if col_names & aggregate_columns:
            return 'single_aggregate'
    
    # Multiple rows
    first_row = data[0]
    columns = list(first_row.keys())
    
    # Single column result
    if len(columns) == 1:
        return 'single_column'
    
    # Two columns: check if one is category and one is numeric
    if len(columns) == 2:
        col1, col2 = columns[0], columns[1]
        is_col1_numeric = detect_numeric_column(data, col1)
        is_col2_numeric = detect_numeric_column(data, col2)
        
        # One numeric, one not - perfect for bar chart
        if is_col1_numeric != is_col2_numeric:
            return 'category_numeric'
        
        # Both numeric - could be time series or multi-value
        if is_col1_numeric and is_col2_numeric:
            return 'time_series'
    
    # Multiple columns - check for time series pattern
    _, numeric_columns = get_chartable_columns(data)
    if numeric_columns:
        return 'multi_column'
    
    return None


def get_chart_for_single_aggregate(data: List[Dict], title: str = "") -> Dict[str, Any]:
    """
    Create chart config for single aggregate values (COUNT, SUM, etc).
    
    Args:
        data: Single row with one numeric value
        title: Chart title
    
    Returns:
        Chart configuration dict
    """
    if not data or len(data) != 1:
        return {"showChart": False}
    
    row = data[0]
    col_names = list(row.keys())
    numeric_col = col_names[0]
    
    return {
        "showChart": True,
        "chartType": "bar",
        "xKey": "label",
        "yKey": numeric_col,
        "title": title or f"{numeric_col} Value"
    }


def get_chart_for_category_numeric(data: List[Dict], title: str = "") -> Dict[str, Any]:
    """
    Create chart config for category vs numeric data.
    
    Args:
        data: Multiple rows with one category and one numeric column
        title: Chart title
    
    Returns:
        Chart configuration dict
    """
    if not data:
        return {"showChart": False}
    
    columns = list(data[0].keys())
    if len(columns) != 2:
        return {"showChart": False}
    
    col1, col2 = columns[0], columns[1]
    is_col1_numeric = detect_numeric_column(data, col1)
    
    # Determine which column is category and which is numeric
    if is_col1_numeric:
        x_key, y_key = col2, col1
    else:
        x_key, y_key = col1, col2
    
    # Use bar chart for category-numeric comparison
    return {
        "showChart": True,
        "chartType": "bar",
        "xKey": x_key,
        "yKey": y_key,
        "title": title or f"{y_key} by {x_key}"
    }


def get_chart_for_time_series(data: List[Dict], title: str = "") -> Dict[str, Any]:
    """
    Create chart config for time series or progression data.
    
    Args:
        data: Data with progression pattern
        title: Chart title
    
    Returns:
        Chart configuration dict
    """
    if not data:
        return {"showChart": False}
    
    columns = list(data[0].keys())
    if len(columns) != 2:
        return {"showChart": False}
    
    col1, col2 = columns[0], columns[1]
    is_col1_numeric = detect_numeric_column(data, col1)
    
    # Use line chart for progression
    if is_col1_numeric:
        x_key, y_key = col2, col1
    else:
        x_key, y_key = col1, col2
    
    return {
        "showChart": True,
        "chartType": "line",
        "xKey": x_key,
        "yKey": y_key,
        "title": title or f"{y_key} over {x_key}"
    }


def get_chart_for_pie(data: List[Dict], category_col: str, numeric_col: str, title: str = "") -> Dict[str, Any]:
    """
    Create chart config for pie chart (parts of a whole).
    
    Args:
        data: Data for pie chart
        category_col: Category column name
        numeric_col: Numeric column name
        title: Chart title
    
    Returns:
        Chart configuration dict
    """
    if not data:
        return {"showChart": False}
    
    return {
        "showChart": True,
        "chartType": "pie",
        "xKey": category_col,
        "yKey": numeric_col,
        "title": title or f"Distribution of {numeric_col}"
    }


async def select_chart_config(
    data: any,
    user_question: str,
    sql_query: str,
    llm_fallback_function=None
) -> Dict[str, Any]:
    """
    Select chart configuration using predefined rules or LLM fallback.
    
    This function attempts to select a chart using predefined rules based on
    result type. If no predefined rule matches, it calls the LLM for chart
    prediction.
    
    Handles both list and dict formats:
    - List: [{'col': value}, ...]
    - Dict: {'preview': [...], 'summary_text': '...', 'total_rows': N, 'totals': {...}}
    
    Args:
        data: Query result data (list or dict with 'preview' key)
        user_question: Original user question
        sql_query: SQL query that was executed
        llm_fallback_function: Async function to call LLM for chart prediction
                               Signature: async def(user_question, data, sql_query) -> Dict
    
    Returns:
        Chart configuration dict with showChart, chartType, xKey, yKey, title
    """
    # Extract preview data if dictionary format
    if isinstance(data, dict):
        data = data.get('preview', [])
    
    if not data:
        return {"showChart": False}

    if not is_chartable_result(data):
        return {"showChart": False}
    
    result_type = detect_result_type(data)
    
    # Try predefined rules first
    if result_type == 'single_aggregate':
        return get_chart_for_single_aggregate(data, title="Result")
    
    elif result_type == 'single_column':
        col_name = list(data[0].keys())[0]
        if detect_numeric_column(data, col_name):
            return {
                "showChart": True,
                "chartType": "bar",
                "xKey": "label",
                "yKey": col_name,
                "title": col_name
            }
        return {"showChart": False}
    
    elif result_type == 'category_numeric':
        # Perfect for bar chart - use it directly
        return get_chart_for_category_numeric(data, title="Analysis")
    
    elif result_type == 'time_series':
        # Check if question mentions time-related keywords
        question_lower = user_question.lower()
        time_keywords = {'trend', 'over time', 'progression', 'growth', 'change', 'history', 'timeline'}
        
        if any(keyword in question_lower for keyword in time_keywords):
            return get_chart_for_time_series(data, title="Trend")
        else:
            # Default to bar chart if not explicitly time series
            return get_chart_for_category_numeric(data, title="Analysis")
    
    elif result_type == 'multi_column':
        # Multiple numeric columns - try bar chart first
        columns = list(data[0].keys())
        numeric_cols = [col for col in columns if detect_numeric_column(data, col)]
        
        if numeric_cols:
            # Use first numeric column as y-axis and first column as x-axis
            y_key = numeric_cols[0]
            x_key = columns[0] if columns[0] != y_key else (columns[1] if len(columns) > 1 else "index")
            
            return {
                "showChart": True,
                "chartType": "bar",
                "xKey": x_key,
                "yKey": y_key,
                "title": "Analysis"
            }
    
    # Fallback to LLM if no rule matched and function is provided
    if llm_fallback_function and is_chartable_result(data):
        return await llm_fallback_function(user_question, data, sql_query)
    
    # Default fallback
    return {"showChart": False}
