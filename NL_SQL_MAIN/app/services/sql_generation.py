from app.models.llm_config import sql_llm
from fastapi import FastAPI
from app.services.prompt_builder import get_prompt
from langchain_core.messages import SystemMessage, HumanMessage

print("i am in sql llm calling")
def generate_sql(user_question):
    sql_system_prompt,user_question = get_prompt(user_question=user_question)
    messages = [
        SystemMessage(content=sql_system_prompt),
        HumanMessage(content=user_question)
    ]
    print("now invoking llm")
    response = sql_llm.invoke(messages)
    return response.content

sql_query = generate_sql("HOW MANY CONTAINERS ARE IN THIS BATCH '2220245891'?")

print(sql_query)
