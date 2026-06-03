import pyodbc
import pandas as pd
from sqlalchemy import create_engine

import sys
import os

# Add project root to path for imports
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# Try to import from NL_SQL_MAIN, fallback to local constants
try:
    from NL_SQL_MAIN.app.core.constants import SQLConstants
except ModuleNotFoundError:
    # Fallback: Define constants locally if NL_SQL_MAIN is not accessible
    print("Fails to get containts of sql")
    raise
    # class SQLConstants:
    #     SERVER = "DESKTOP-F97JPRD"
    #     DATABASE = "proddb_11-01-2026_3"
    #     DRIVER = "SQL Server"
    #     TRUSTED_CONNECTION = "yes"

#connecting sql server

conn = pyodbc.connect(
    "Driver={ODBC Driver 17 for SQL Server};"
    f"Server={SQLConstants.SERVER};"
    f"Database={SQLConstants.DATABASE};"
    "UID=sa;"
    "PWD=manager;"
)

engine = create_engine(
    f"mssql+pyodbc://sa:manager@{SQLConstants.SERVER}/{SQLConstants.DATABASE}?driver=ODBC+Driver+17+for+SQL+Server"
)

def table_exists(table_name):
    """Check if a table exists in the MSSQL database"""
    query = "SELECT OBJECT_ID(?) AS id"
    try:
        result = pd.read_sql(query, engine, params=(table_name,))
        return result['id'].iloc[0] is not None
    except Exception as e:
        print(f"Error checking table existence: {str(e)}")
        return False

def execute_query_get_mdata(table_name):
    query = f'''
                SELECT 
                    c.name AS column_name,
                    t.name AS data_type,
                    ep.value AS description
                FROM sys.columns c
                JOIN sys.types t 
                    ON c.user_type_id = t.user_type_id
                LEFT JOIN sys.extended_properties ep 
                    ON ep.major_id = c.object_id 
                    AND ep.minor_id = c.column_id
                    AND ep.name = 'MS_Description'
                WHERE c.object_id = OBJECT_ID(?)
                ORDER BY c.column_id;
            '''
    print("executing queries")
    data = pd.read_sql(query,engine,params=(table_name,))
    return data