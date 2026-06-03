import pyodbc
import pandas as pd
from sqlalchemy import create_engine
from app.core.constants import SQLConstants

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
def execute(query):
    print("executing queries")
    data = pd.read_sql(query,engine)
    return data


# query = "SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE BATCH = '2220245891'"
# print(execute(query=query))
