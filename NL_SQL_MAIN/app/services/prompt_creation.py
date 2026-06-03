import sys
import os

# Add parent directory to path so 'app' module can be found
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from sqlalchemy import text
from app.models.mysql_configuration import SessionLocal

def test_connection():
    try:
        db = SessionLocal()
        result = db.execute(text("SELECT 1"))
        print("MySQL Connected:", result.scalar())
    except Exception as e:
        print("onnection Failed:", str(e))
    finally:
        db.close()


def get_all_subject_areas() -> list:
    try:
        db = SessionLocal()
        subject_areas = db.execute(text("SELECT subject_area FROM sql_ai_generator.accounts_subjectareaentry ORDER BY id;"))
        subject_areas = [row[0] for row in subject_areas.fetchall()]
        # print("SUBJECT AREAS ARE :- ", subject_areas)

        subject_description = db.execute(text("SELECT description FROM sql_ai_generator.accounts_subjectareaentry ORDER BY id;"))
        subject_description = [row[0] for row in subject_description.fetchall()]
        # print("\n\n\nDESCRIPTIONS ARE :- ",subject_description)

        subject_kpi = db.execute(text("SELECT kpi FROM sql_ai_generator.accounts_subjectareaentry ORDER BY id;"))
        subject_kpi = [row[0] for row in subject_kpi.fetchall()]

        subject_questions = db.execute(text("SELECT questions FROM sql_ai_generator.accounts_subjectareaentry ORDER by id;"))
        subject_questions = [row[0] for row in subject_questions.fetchall()]

        subject_tables = db.execute(text("SELECT tables FROM sql_ai_generator.accounts_subjectareaentry ORDER BY id;"))
        subject_tables = [row[0] for row in subject_tables.fetchall()]


    except Exception as e:
        print("onnection Failed:", str(e))
    finally:
        db.close()
    return subject_areas,subject_description,subject_kpi,subject_questions,subject_tables


def get_classification_prompt():
    try:
        subject_areas,subject_description,subject_kpi,subject_questions,subject_tables = get_all_subject_areas()


        db = SessionLocal()
        # classification_key_name = db.execute(text("SELECT ai_key from prompt_store;"))
        classification_prompt = db.execute(text("select prompt from prompt_store where ai_key = 'subject_classification_prompt';")).scalar()
        print("CLASSIFICATION PROMPT GETTING COMPLETED....")
        print(f"CREATING CLASSIFICATION PROMPT FOR THESE SUBJECT AREAS :- {subject_areas}")
        list_classification = classification_prompt.split("---")
        # print("list of calassification :- ",list_classification[1],"\n\n", "length of list is :- ", len(list_classification))

        classification_prompt_1=""
        for subjects,description,kpi,questions,tables in zip(subject_areas,subject_description,subject_kpi,subject_questions,subject_tables):
            classification_prompt_1 = classification_prompt_1 + list_classification[1].format(
                                                                    subject_area=subjects or None,
                                                                    subject_description=description or None,
                                                                    kpi_columns=kpi or None,
                                                                    subject_quesion=questions or None
                                                                )
        final_classification_prompt = list_classification[0]+classification_prompt_1+list_classification[2]
    except Exception as e:
        print("classification prompt getting Failed:", str(e))
    finally:
        db.close()
    return final_classification_prompt,subject_areas





def final_followup_question(user_question, chat_history,subject):
    db = SessionLocal()

    # print("subject in final question is :-", f"its-'follow_up_question {subject}'")
    prompt_template = db.execute(
        text(f"select prompt from prompt_store where ai_key = 'follow_up_question {subject}';")
    ).scalar()
    print("User question is :- ",user_question)
    print("\n\nChat history for same subject area is :- ", chat_history)
    formatted_prompt = prompt_template.format(
        user_question=user_question or "None",
        chat_history=chat_history or "None"
    )

    return formatted_prompt


def get_all_sql_generation_prompt(user_question,subject_area):
    db = SessionLocal()
    print("SUBJECT AREA NAME IS :- ",subject_area)

    table_name = db.execute(
        text(f"select tables from sql_ai_generator.accounts_subjectareaentry where subject_area = '{subject_area}';")
    ).scalar()
    print("TABLE NAME IS :- ",table_name)
    prompt_template = db.execute(
        text(f"select prompt from prompt_store where ai_key = '{subject_area+' sql_prompt'}';")
    ).scalar()

    # print("PROMPT TABLPLET IS :- ",prompt_template)

    prompt = prompt_template.format(
        user_question=user_question or None,
        table = table_name  or None
    )

    # print("FINAL PROMPT IS :- ",prompt)
    return prompt




def get_explaination_prompt(user_question, sql_query, columns, executed_result):
    db = SessionLocal()
    prompt_template = db.execute(
        text(f"select prompt from prompt_store where ai_key = 'explaination_prompt';")
    ).scalar()
    # print("PROMPT TABLPLET IS :- ",prompt_template)
    print("\nexecution data SAMEER KHAN:- ",executed_result)

    try:
        explaination_prompt = prompt_template.format(
            user_question=user_question or None,
            sql_query=sql_query or None,
            columns=columns or None,
            executed_result=executed_result or None
        )
    except KeyError as e:
        print(f"Prompt template missing placeholder: {str(e)}")
        # Fallback: return template as-is if placeholder is missing
        explaination_prompt = prompt_template
    except Exception as e:
        print(f"Error formatting explanation prompt: {str(e)}")
        explaination_prompt = prompt_template

    return explaination_prompt







if __name__ == "__main__":
    # subject_areas = ['container','preperation oder','silo']
    # subject_areas,subject_description,subject_kpi,subject_questions,subject_tables = get_all_subject_areas();
    test_connection()
    print(get_all_sql_generation_prompt(subject_area='Silo',user_question='how many container are there?'))