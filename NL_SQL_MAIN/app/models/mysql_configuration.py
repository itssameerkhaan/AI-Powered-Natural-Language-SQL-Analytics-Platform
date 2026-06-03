from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Replace with your credentials
MYSQL_URL = "mysql+pymysql://root:root@localhost:3306/sql_ai_generator"

# Create engine (connection pool)
engine = create_engine(
    MYSQL_URL,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True
)

# Create session
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# Dependency for FastAPI
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


