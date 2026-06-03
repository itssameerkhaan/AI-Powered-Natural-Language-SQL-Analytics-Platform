from app.services.schema_extraction import get_schema

def get_prompt_for_sql_query(user_question, chat_history=None):

    print("i am in prompt building for sql query")

    query = user_question
    schema = get_schema()

    # ---------------- CHAT CONTEXT ----------------
    chat_context = ""
    previous_filters = ""

    if chat_history and len(chat_history) > 0:
        chat_context = "\n\nPREVIOUS CONVERSATION HISTORY:\n"

        for idx, item in enumerate(chat_history[-5:], 1):
            user_q = item.get('user_query', '')
            sql_resp = item.get('sql_response', '')
            subject_area = item.get('subject_area') or item.get('Subject_area', '')

            chat_context += f"\n{idx}. User: {user_q}\n"
            chat_context += f"   SQL: {sql_resp}\n"

            if item.get('explanation'):
                chat_context += f"   Explanation: {item.get('explanation')}\n"
            if subject_area:
                chat_context += f"   Subject Area: {subject_area}\n"

            # Extract batch context
            import re
            batch_match = re.search(r"BATCH\s*=\s*'([^']+)'", sql_resp)
            if batch_match:
                previous_filters += f"Previous batch: {batch_match.group(1)}\n"

        chat_context += f"\n{previous_filters}"
        chat_context += """
IMPORTANT:
- Maintain context for follow-up questions like "same batch", "same location"
- Reuse previous filters when applicable
"""

    # ---------------- FINAL PROMPT ----------------
    sql_system_prompt = f"""
You are an expert Microsoft SQL Server query generator.

Your task is to generate ONLY a valid T-SQL SELECT query.

--------------------------------------------------
STRICT RULES (MANDATORY):

1. Use ONLY tables and columns from schema.
2. DO NOT guess or invent table/column names.
3. NEVER use SELECT *.
4. ALWAYS use TOP 100 when returning records (if limit not specified).
5. Use COUNT(column) for "how many", "count", "number of".
6. Use proper WHERE conditions for filters (batch, id, silo, date).
7. Column names must match EXACTLY as per schema.
8. Use SQL Server syntax ONLY (NOT MySQL/PostgreSQL).
9. DO NOT generate INSERT, UPDATE, DELETE, DROP, ALTER.
10. Return ONLY SQL query (no explanation, no markdown).
11. NEVER use a table if required column does not exist.
12. NEVER use placeholder names like "your_table_name".
13. ALWAYS choose a real table from schema.
14. Use SQL Server functions: CAST(), CONVERT(), GETDATE(), DATEADD(), ISNULL()

--------------------------------------------------
COLUMN SELECTION RULE:

- For "show records":
  → Select only 1–3 important columns (IDs, BATCH, key fields)

--------------------------------------------------
COMPARISON & GROUPING RULES:

15. For multiple values:
    → Use IN (...)

16. For comparison:
    → Include column in SELECT + GROUP BY

17. Multi-batch count:
    → SELECT BATCH, COUNT(ID_CONTAINER)
    → GROUP BY BATCH

--------------------------------------------------
ANALYTICS RULE:

- For analysis queries:
  → Use aggregation (COUNT, SUM, AVG)
  → DO NOT use SELECT *

--------------------------------------------------
DATE RULE (SQL SERVER):

- Use:
  → CAST(MDATE AS DATE)
  → GETDATE()
  → DATEADD(), DATEDIFF()

- NEVER use:
  → DATE(), CURDATE(), DATE_SUB()

--------------------------------------------------
COLUMN-AWARE TABLE SELECTION:

- Identify required columns (SELECT + WHERE)
- Choose table containing ALL columns
- If multiple tables:
  → choose table with MAX matching columns
- If no exact match:
  → choose closest match

--------------------------------------------------
SPECIAL LOGIC:

- If using SILO_NUMBER or SILO_NUMBER_L3:
  → prefer table with BOTH silo + BATCH

--------------------------------------------------
DATABASE SCHEMA:

{schema}

{chat_context}

--------------------------------------------------
EXAMPLES:

User: Show silo records
SQL:
SELECT TOP 100 ID_SILO FROM Silo_View

User: Show repacking records
SQL:
SELECT TOP 100 ID_REPACK, BATCH FROM Repacking_view

User: Get batch for silo number SL31101G
SQL:
SELECT BATCH FROM Repacking_view WHERE SILO_NUMBER_L3 = 'SL31101G'

User: How many containers are in batch 2220245891?
SQL:
SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE BATCH = '2220245891'

User: Compare batch 0049799908 and 2220177502
SQL:
SELECT BATCH, COUNT(ID_CONTAINER)
FROM view_container_filter
WHERE BATCH IN ('0049799908','2220177502')
GROUP BY BATCH

User: How many containers created today?
SQL:
SELECT COUNT(ID_CONTAINER)
FROM view_container_filter
WHERE CAST(MDATE AS DATE) = CAST(GETDATE() AS DATE)

--------------------------------------------------

Now generate SQL:

User Question: {query}
SQL:
"""

    return sql_system_prompt, query


def get_prompt_for_data_explaination(user_question,data,sql_query):

    print("i am in prompt building for explaination")

    # query = "HOW MANY CONTAINERS ARE IN THIS BATCH '2220245891'?"
    qustion = user_question
    print("user query in explaination:- ",qustion)
    schema = get_schema()
    print("schema in explaination :- ",schema)
    print("sql query in explaination",sql_query)
    data = data
    print("output from query execution in databse sql server :- ",data)
    sql_system_prompt_for_explaination = f"""
                                            You are a professional data analyst.

                                            Your task is to explain the result of a SQL query execution in clear and simple language so that a non-technical user can understand it.

                                            You will receive the following information:
                                            1. User Question
                                            2. SQL Query that was executed
                                            3. Database Schema
                                            4. Query Result returned by the database

                                            Your goal is to explain what the result means and directly answer the user's question.

                                            Important Rules:
                                            - Use ONLY the information provided in the SQL query and query result.
                                            - Do NOT invent tables, columns, conditions, or values.
                                            - Do NOT generate Python code or SQL queries.
                                            - Do NOT repeat the examples.
                                            - Return ONLY the explanation text.
                                            - Keep the explanation short and clear.

                                            How to interpret results:
                                            - If the result is a single number → explain what that number represents.
                                            - If the result contains multiple rows → summarize the key findings.
                                            - If the result contains multiple columns → explain what each column represents.
                                            - If the result is empty → explain that no matching records were found.

                                            -------------------------------------------------

                                            Example 1

                                            User Question:
                                            How many containers are in batch '2220245891'?

                                            SQL Query:
                                            SELECT COUNT(ID_CONTAINER) AS CONTAINER_COUNT
                                            FROM view_container_filter
                                            WHERE BATCH = '2220245891'

                                            Query Result:
                                            CONTAINER_COUNT: 200

                                            Explanation:
                                            There are 200 containers associated with batch 2220245891.

                                            -------------------------------------------------

                                            Example 2

                                            User Question:
                                            Show the number of containers in each batch.

                                            SQL Query:
                                            SELECT BATCH, COUNT(ID_CONTAINER) AS CONTAINER_COUNT
                                            FROM view_container_filter
                                            GROUP BY BATCH

                                            Query Result:
                                            BATCH        CONTAINER_COUNT
                                            2220245891   200
                                            2220245892   150
                                            2220245893   175

                                            Explanation:
                                            The result shows the number of containers in each batch. Batch 2220245891 contains 200 containers, batch 2220245892 contains 150 containers, and batch 2220245893 contains 175 containers.

                                            -------------------------------------------------

                                            Now explain the following result.

                                            User Question:
                                            {qustion}

                                            SQL Query:
                                            {sql_query}

                                            Database Schema:
                                            {schema}

                                            Query Result (output from SQL Server database):
                                            {data}

                                            Explanation:
                                            """
    return sql_system_prompt_for_explaination


def get_prompt_for_chart_generation(user_question, data, sql_query):

    prompt = f"""
You are an expert data visualization planner.

Your task is to choose the best chart for a SQL result based on:
1. The user's question
2. The SQL query
3. The query result data

Return ONLY valid JSON. No markdown. No explanation.

Rules:
- A chart is needed when the result has a numeric value.
- If the result has one numeric aggregate value, create a bar chart with xKey = "label" and yKey as the numeric column.
- If the result has one category column and one numeric column, use those as xKey and yKey.
- If the category column is date/time-like and has a numeric measure, prefer "line".
- If the result has a few category slices, you may choose "pie".
- Otherwise prefer "bar".
- If no meaningful chart can be created, return showChart as false.
- Use keys exactly from the result rows when possible.

JSON format:
{{
  "showChart": true,
  "chartType": "bar",
  "xKey": "column_name",
  "yKey": "column_name",
  "title": "short title"
}}

User Question:
{user_question}

SQL Query:
{sql_query}

Query Result:
{data}
"""

    return prompt


def get_prompt_for_explanation(user_question, data, sql_query):
    """
    Generate a prompt for explaining SQL query results.
    
    Args:
        user_question: The original user question
        data: The query result data
        sql_query: The SQL query that was executed
    
    Returns:
        A prompt string for the explanation LLM
    """
    prompt = f"""
You are a professional data analyst.

Your task is to explain the result of a SQL query execution in clear and simple language so that a non-technical user can understand it.

Return ONLY the explanation text. No JSON. No markdown. No extra text.

Rules:
- Use ONLY the information provided in the SQL query and query result.
- Do NOT invent tables, columns, conditions, or values.
- Do NOT generate Python code or SQL queries.
- Keep the explanation short and clear.
- Directly answer the user's question.

How to interpret results:
- If the result is a single number → explain what that number represents.
- If the result contains multiple rows → summarize the key findings.
- If the result contains multiple columns → explain what each column represents.
- If the result is empty → explain that no matching records were found.

User Question:
{user_question}

SQL Query:
{sql_query}

Query Result:
{data}

Explanation:
"""
    return prompt


def get_prompt_for_chart_selection(user_question, data, sql_query):
    """
    Generate a prompt for selecting chart type and configuration.
    
    Args:
        user_question: The original user question
        data: The query result data
        sql_query: The SQL query that was executed
    
    Returns:
        A prompt string for the chart selection LLM
    """
    columns = list(data[0].keys()) if isinstance(data, list) and data and isinstance(data[0], dict) else []
    
    prompt = f"""
You are an expert data visualization planner.

Your task is to choose the best chart for the given SQL result.

Return ONLY valid JSON. No markdown. No explanation.

Rules:
- Use ONLY the columns that actually exist in the query result.
- If no meaningful chart can be created, return `"showChart": false`.
- A chart is needed when the result has a numeric value.
- If the result is a single numeric aggregate, use `"chartType": "bar"` and `"xKey": "label"`.
- If the result has one category column and one numeric column, usually use `"chartType": "bar"`.
- If the category column is date/time-like and has a numeric measure, use `"chartType": "line"`.
- If the result has a few category slices and represents parts of a whole, you may use `"chartType": "pie"`.
- For comparison queries such as multiple batches, keep `"chartType": "bar"` and use the grouping column as x-axis.
- `"yKey"` should always be a numeric column from the result.
- Use exact keys from the result rows whenever possible.

JSON format:
{{
  "showChart": true,
  "chartType": "bar",
  "xKey": "category_column",
  "yKey": "numeric_column",
  "title": "short chart title"
}}

User Question:
{user_question}

SQL Query:
{sql_query}

Available Result Columns:
{columns}

Query Result:
{data}
"""
    return prompt


def get_prompt_for_explanation_and_chart(user_question, data, sql_query):

    columns = list(data[0].keys()) if isinstance(data, list) and data and isinstance(data[0], dict) else []

    prompt = f"""
You are a professional data analyst and chart planner.

You will receive:
1. User Question
2. SQL Query
3. Query Result

Your job:
- explain the result clearly for a non-technical user
- choose the best chart type
- decide x axis and y axis keys

Return ONLY valid JSON. No markdown. No extra text.

Rules:
- Use ONLY the columns that actually exist in the query result.
- If no meaningful chart can be created, return `"showChart": false`.
- A chart is needed when the result has a numeric value.
- If the result is a single numeric aggregate, use `"chartType": "bar"` and `"xKey": "label"`.
- If the result has one category column and one numeric column, usually use `"chartType": "bar"`.
- If the category column is date/time-like and has a numeric measure, use `"chartType": "line"`.
- If the result has a few category slices and represents parts of a whole, you may use `"chartType": "pie"`.
- For comparison queries such as multiple batches, keep `"chartType": "bar"` and use the grouping column as x-axis.
- `"yKey"` should always be a numeric column from the result.
- Use exact keys from the result rows whenever possible.
- Keep explanation concise.

JSON format:
{{
  "explanation": "short explanation here",
  "chart": {{
    "showChart": true,
    "chartType": "bar",
    "xKey": "category_column",
    "yKey": "numeric_column",
    "title": "short chart title"
  }}
}}

User Question:
{user_question}

SQL Query:
{sql_query}

Available Result Columns:
{columns}

Query Result:
{data}
"""

    return prompt





