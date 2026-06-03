from app.db.db_connections import run_sql
from app.core.constants import Table_schema

def get_schema(table_list = Table_schema.Tables):

    print("i am in schema extraction")

    schema = ""

    for table in table_list:

        query = f"""
            SELECT 
                c.name AS ColumnName,
                t.name AS DataType,
                c.max_length,
                c.precision,
                c.scale,
                c.is_nullable
            FROM sys.columns c
            JOIN sys.types t 
                ON c.user_type_id = t.user_type_id
            WHERE c.object_id = OBJECT_ID('{table}')
            ORDER BY c.column_id;
        """
        result = run_sql(query=query)
        # print(result)

        schema += f"\n\nTable: {table}\nSchema of table is :- {result}"


    return schema
