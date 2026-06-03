import pyodbc
from app.core.constants import SQLConstants


def run_sql(query: str):

    conn = pyodbc.connect(
        f"DRIVER={{{SQLConstants.DRIVER}}};"
        f"SERVER={SQLConstants.SERVER};"
        f"DATABASE={SQLConstants.DATABASE};"
        f"Trusted_Connection={SQLConstants.TRUSTED_CONNECTION};"
    )

    cursor = conn.cursor()
    cursor.execute(query)

    columns = [column[0] for column in cursor.description]

    result = []
    for row in cursor.fetchall():
        result.append(dict(zip(columns, row)))

    conn.close()
    return result