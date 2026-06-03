
import json
import re
import time
import requests

from django.http import JsonResponse, StreamingHttpResponse
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.decorators import permission_classes
from .models import ChatSession, Conversation_histo, FavouriteQuery, QueryHistory, UsersActivity
from .serializers import ChatSessionSerializer, QueryHistorySerializer, FavouriteQuerySerializer, add_chatHistorySerializer
from .semantic_search import find_similar_query, save_embedding


# PromptStore CRUD API views for integration with UI
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import PromptStore
from .serializers import PromptStoreSerializer

import time 


def save_user_activity(user, session, question, explanation, result_status):
    try:
        UsersActivity.objects.create(
            user_id=user.id,
            username=user.username,
            email=user.email or "",
            question=question or "",
            explanation=explanation or "",
            result_status=result_status,
            session_id=session.session_id if session else None,
        )
    except Exception as error:
        print("Failed to save user activity:", error)


def extract_error_message(error):
    response = getattr(error, "response", None)

    if response is not None:
        try:
            data = response.json()
            detail = data.get("detail") or data.get("error")
            if detail:
                return str(detail)
        except ValueError:
            if response.text:
                return response.text

    return str(error)


def is_numeric_like(value):
    if value is None or isinstance(value, bool):
        return False

    if isinstance(value, (int, float)):
        return True

    if isinstance(value, str):
        normalized = value.strip().replace(",", "")
        if not normalized:
            return False
        try:
            float(normalized)
            return True
        except ValueError:
            return False

    try:
        float(value)
        return True
    except (TypeError, ValueError):
        return False


def get_chartable_keys(table):
    if not isinstance(table, list) or not table or not isinstance(table[0], dict):
        return None, None

    keys = list(table[0].keys())
    numeric_keys = []
    categorical_keys = []

    for key in keys:
        values = [row.get(key) for row in table if isinstance(row, dict)]
        non_empty_values = [value for value in values if value not in (None, "")]
        if non_empty_values and all(is_numeric_like(value) for value in non_empty_values):
            numeric_keys.append(key)
        else:
            categorical_keys.append(key)

    if not categorical_keys or not numeric_keys:
        return None, None

    return categorical_keys[0], numeric_keys[0]


def build_graph_fallback(natural_query, generated_sql, explanation, graph, table):
    if graph:
        return graph

    if isinstance(table, list) and table:
        first_row = table[0]
        if isinstance(first_row, dict):
            x_key, y_key = get_chartable_keys(table)
            if x_key and y_key:
                return {
                    "showChart": True,
                    "chartType": "bar",
                    "xKey": x_key,
                    "yKey": y_key,
                    "title": natural_query,
                    "labels": [str(row.get(x_key, "")) for row in table],
                    "values": [row.get(y_key, 0) for row in table],
                    "data": table,
                }
            keys = list(first_row.keys())
            if len(keys) == 1 and is_numeric_like(first_row.get(keys[0])):
                value_key = keys[0]
                return {
                    "showChart": True,
                    "chartType": "bar",
                    "xKey": "label",
                    "yKey": value_key,
                    "title": natural_query,
                    "labels": ["Result"],
                    "values": [first_row.get(value_key, 0)],
                    "data": [{"label": "Result", value_key: first_row.get(value_key, 0)}],
                }

    return None


#  For create a new chat session
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_session(request):

    serializer = ChatSessionSerializer(data=request.data)
    user = request.user

    if serializer.is_valid():
        session = serializer.save(user=user)

        # Delete orphan sessions EXCEPT current one
        orphaned_sessions = ChatSession.objects.filter(
            user=user,
            queries__isnull=True
        ).exclude(session_id=session.session_id)
        orphaned_sessions.delete()

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)



# @api_view(['POST'])
# @permission_classes([IsAuthenticated])
# def create_session(request):

#     serializer = ChatSessionSerializer(data=request.data)
#     user = request.user
#     if serializer.is_valid():
#         session = serializer.save(user=user)
        
#         # Clean up orphaned sessions: delete sessions with no queries for this user
#         orphaned_sessions = ChatSession.objects.filter(user=user).exclude(queries__isnull=False)
#         orphaned_sessions.delete()
        
#         return Response(serializer.data, status=status.HTTP_201_CREATED)

#     return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)





# for get all chat sessions of a user
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_sessions(request):

    sessions = ChatSession.objects.filter(user=request.user).order_by("-created_at")
    serializer = ChatSessionSerializer(sessions, many=True)
    return Response(serializer.data)


#for delete a chat session of a user
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_session(request, session_id):
    try:
        session = ChatSession.objects.get(pk=session_id, user=request.user)
    except ChatSession.DoesNotExist:
        return Response(
            {"detail": "Session not found or does not belong to you."},
            status=status.HTTP_404_NOT_FOUND,
        )

    session.delete()
    return Response(
        {"detail": "Session deleted successfully."},
        status=status.HTTP_204_NO_CONTENT
        )




# for add a query to chat history of user
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_chatHistory(request):
    user = request.user

    # Determine the session: use provided session id or the user's active session
    session_id = request.data.get("session")
    if session_id:
        try:
            session = ChatSession.objects.get(pk=session_id)
        except ChatSession.DoesNotExist:
            return Response({"session": "Session not found."}, status=status.HTTP_400_BAD_REQUEST)
    else:
        session, _ = ChatSession.objects.get_or_create(user=user, is_active=True)

    data = request.data.copy()
    data["session"] = session.session_id

    # Calculate execution time dynamically
    start = time.perf_counter()
    serializer = add_chatHistorySerializer(data=data)

    if serializer.is_valid():
        instance = serializer.save(session=session, execution_time_second=(time.perf_counter() - start))
        response_serializer = QueryHistorySerializer(instance)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)




# for add in list of queries to chat history of user
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_chatHistory_list(request):
    # Expect request.data to be a list of objects.
    serializer = add_chatHistorySerializer(data=request.data, many=True)

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# # for a ask query from user and get the generated SQL query in response from ui payload is session_id name and user query
# @api_view(['POST'])
# @permission_classes([IsAuthenticated])
# def ask_query(request):

#     user = request.user
#     print(user)
#     session_id = request.data.get("session_id")
#     user_query = request.data.get("query")

#     # Here you would implement the logic to process the user's query and generate the SQL response.
#     # For demonstration, let's assume we have a function `generate_sql_response` that does this.

#     sql_response = generate_sql_response(user_query)
#     # need to call Fast api from package NL_SQL_MAIN to get the sql response from the user query and then save this interaction to the chat history as well.
    

#     # Optionally, you can save this interaction to the chat history as well.

#     return Response({"sql_response": sql_response}, status=status.HTTP_200_OK)


"""
# for a ask query from user and get the generated SQL query in response from ui payload is session_id name and user query
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ask_query(request):

    print("Received ask_query request with data:", request.data)
    user = request.user
    session_id = request.data.get("session_id")
    natural_query = request.data.get("natural_query")

    if not session_id or not natural_query:
        return Response(
            {"error": "session_id and natural_query are required"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        session = ChatSession.objects.get(session_id=session_id, user=user)
    except ChatSession.DoesNotExist:
        return Response(
            {"error": "Session not found"},
            status=status.HTTP_404_NOT_FOUND
        )

    try:
        # Start timer
        start_time = time.perf_counter()

        # Fetch chat history for the session (excluding current query)
        chat_history = QueryHistory.objects.filter(session=session).order_by("timestamp")
        history_list = [
            {
                "user_query": item.natural_query,
                "sql_response": item.generated_sql,
                "explanation": item.explanation,
                "Subject_area": item.Subject_area
            }
            for item in chat_history
        ]

        # Call FastAPI service with chat history
        fastapi_url = "http://127.0.0.1:8001/ask"

        payload = {
            "user_input": natural_query,
            "chat_history": history_list
        }

        response = requests.post(
            fastapi_url,
            json=payload
        )

        response_data = response.json()
        print("FastAPI /ask response:", response_data)

        generated_sql = response_data.get("sql")
        final_question = response_data.get("final_question") or natural_query
        graph = response_data.get("graph")
        table = response_data.get("table")

        explanation = (
            response_data.get("Explanation")
            or response_data.get("Explaination")
            or response_data.get("explanation")
        )
        graph = build_graph_fallback(natural_query, generated_sql, explanation, graph, table)
        table = table or []

        # End timer
        end_time = time.perf_counter()
        execution_time = round(end_time - start_time, 4)

        # Save query history
        QueryHistory.objects.create(
            natural_query=natural_query,
            final_question=final_question,
            generated_sql=generated_sql,
            explanation=explanation,
            graph_data=graph,
            table_data=table,
            execution_time_second=execution_time,
            result_status="SUCCESS",
            session=session,
            Subject_area=response_data.get("subject_area")
        )


   # Save conversation history
        Conversation_histo.objects.create(
            user_query=natural_query,
            response=generated_sql,
            explanation=explanation,
            session=session,
            Subject_area=response_data.get("subject_area")
        )



        payload = {
            "natural_query": natural_query,
            "final_question": final_question,
            "generated_sql": generated_sql,
            "explanation": explanation,
            "execution_time_second": execution_time,
            "graph": graph,
            "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
            "table": table,
        }
        # print("Django /api/chatHistory/ask/ response:", payload)
        # print("pay load ================> :", payload)
        return JsonResponse(payload, status=status.HTTP_200_OK)

    except Exception as e:

        # QueryHistory.objects.create(
        #     natural_query=natural_query,
        #     generated_sql="",
        #     execution_time_second=0,
        #     result_status="FAILED",
        #     session=session
        # )

        return Response(
            {"error": str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
"""


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ask_query(request):

    print("Received ask_query request with data:", request.data)
    user = request.user
    session_id = request.data.get("session_id")
    natural_query = request.data.get("natural_query")
    subject_area = request.data.get("subject_area")  # NEW: Get subject_area from request

    if not session_id or not natural_query:
        return Response(
            {"error": "session_id and natural_query are required"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        session = ChatSession.objects.get(session_id=session_id, user=user)
    except ChatSession.DoesNotExist:
        return Response(
            {"error": "Session not found"},
            status=status.HTTP_404_NOT_FOUND
        )

    try:
        # Start timer — UNCHANGED
        start_time = time.perf_counter()

        # Fetch chat history — UNCHANGED
        chat_history = QueryHistory.objects.filter(session=session).order_by("timestamp")
        print("chat_history ===========================", chat_history)
        history_list = [
            {
                "user_query": item.natural_query,
                "sql_response": item.generated_sql,
                "explanation": item.explanation,
                "subject_area": item.Subject_area
            }
            for item in chat_history
        ]

        # ---------------------------------------------------------------
        # NEW: Semantic search — check if a similar question was asked before
        # find_similar_query always returns a dict with similarity info
        # ---------------------------------------------------------------
        cache_result = find_similar_query(natural_query)
        similarity_score = cache_result['similarity']
        is_cache_hit = cache_result['is_match']

        fastapi_url = "http://127.0.0.1:8001/ask"

        if is_cache_hit:
            # -----------------------------------------------------------
            # CACHE HIT: Similar question found in history.
            # Send cached SQL to FastAPI so it skips LLM SQL generation.
            # FastAPI will still run the SQL on MSSQL and generate explanation.
            # -----------------------------------------------------------
            similarity_message = f"✓ CACHED RESULT (Similarity: {similarity_score:.1%}) - Using previously cached SQL query"
            print(f"[CACHE HIT] similarity={similarity_score:.3f}")
            print(f"  New question    : {natural_query}")
            print(f"  Matched question: {cache_result['matched_question']}")
            print(f"  Reusing SQL     : {cache_result['cached_sql'][:100]}")

            payload = {
                "user_input": natural_query,
                "chat_history": history_list,
                "cached_sql": cache_result['cached_sql'],  # NEW: pass cached SQL
                "skip_sql_generation": True,               # NEW: tell FastAPI to skip LLM
                "subject_area": subject_area               # NEW: pass subject_area
            }
        else:
            # -----------------------------------------------------------
            # CACHE MISS: No similar question found (or didn't meet threshold).
            # Normal flow — FastAPI calls LLM to generate SQL.
            # Show the best similarity score anyway.
            # -----------------------------------------------------------
            if similarity_score > 0:
                similarity_message = f"⚠ FRESH QUERY (Similarity: {similarity_score:.1%}) - Generating new SQL with AI"
                print(f"[CACHE MISS] similarity={similarity_score:.3f} (threshold=0.72)")
                if cache_result['matched_question']:
                    print(f"  Best match was  : {cache_result['matched_question']}")
                    print("Below threshold, so not using cached SQL , Generating new SQL with AI  ")
            else:
                similarity_message = "🆕 FRESH QUERY - No similar history found, generating with AI"
                print(f"[CACHE MISS] No stored embeddings found. Calling LLM.")
            

            payload = {
                "user_input": natural_query,
                "chat_history": history_list,
                "subject_area": subject_area  # NEW: pass subject_area
                # no cached_sql, no skip_sql_generation — normal flow
            }

        # Call FastAPI — same URL, same call, just payload differs
        response = requests.post(
            fastapi_url,
            json=payload,
            timeout=300,
        )
        response.raise_for_status()

        response_data = response.json()
       # print("FastAPI /ask response:", response_data)

        # Everything below is UNCHANGED — same field extraction as before
        generated_sql = response_data.get("sql")
        final_question = response_data.get("final_question") or natural_query
        graph = response_data.get("graph")
        table = response_data.get("table")

        explanation = (
            response_data.get("Explanation")
            or response_data.get("Explaination")
            or response_data.get("explanation")
        )
        graph = build_graph_fallback(natural_query, generated_sql, explanation, graph, table)
        table = table or []

        # End timer — UNCHANGED
        end_time = time.perf_counter()
        execution_time = round(end_time - start_time, 4)

        print("response_data ==============================" , response_data)
        # Save query history — UNCHANGED
        history_obj = QueryHistory.objects.create(
            natural_query=natural_query,
            final_question=final_question,
            generated_sql=generated_sql,
            explanation=explanation,
            graph_data=graph,
            table_data=table,
            execution_time_second=execution_time,
            result_status="SUCCESS",
            session=session,
            Subject_area=response_data['subject_area']
        )

        # Save conversation history — UNCHANGED
        Conversation_histo.objects.create(
            user_query=natural_query,
            response=generated_sql,
            explanation=explanation,
            session=session,
            Subject_area=response_data['subject_area']
        )

        # ---------------------------------------------------------------
        # NEW: Save embedding only on cache miss so future queries can find this one.
        # We do NOT save on cache hit — the original embedding already exists.
        # ---------------------------------------------------------------
        if not is_cache_hit:
            save_embedding(history_obj, natural_query)

        save_user_activity(user, session, natural_query, explanation, "SUCCESS")

        payload = {
            "natural_query": natural_query,
            "final_question": final_question,
            "generated_sql": generated_sql,
            "explanation": explanation,
            "execution_time_second": execution_time,
            "graph": graph,
            "show_chart": bool(graph.get("showChart")) if isinstance(graph, dict) else False,
            "table": table,
            "subject_area": response_data.get("subject_area"),
            "similarity_message": similarity_message,  # NEW: User-friendly similarity status
            "is_cached": is_cache_hit,                  # NEW: Flag for frontend styling
            "similarity_score": round(similarity_score, 3),  # NEW: Numeric score for display
        }
        return JsonResponse(payload, status=status.HTTP_200_OK)

    except Exception as e:
        error_message = extract_error_message(e)
        save_user_activity(user, session, natural_query, error_message, "FAILED")
        return Response(
            {"error": error_message},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )





@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ask_query_stream(request):

    user = request.user
    session_id = request.GET.get("session_id")
    natural_query = request.GET.get("natural_query")

    if not session_id or not natural_query:
        return Response(
            {"error": "session_id and natural_query are required"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        session = ChatSession.objects.get(session_id=session_id, user=user)
    except ChatSession.DoesNotExist:
        return Response(
            {"error": "Session not found"},
            status=status.HTTP_404_NOT_FOUND
        )

    start_time = time.perf_counter()

    def stream():
        generated_sql = ""
        explanation = ""
        final_question = natural_query

        try:
            # Fetch chat history for the session
            chat_history = QueryHistory.objects.filter(session=session).order_by("timestamp")
            print("chat_history ===========================", chat_history)
            history_list = [
                {
                    "user_query": item.natural_query,
                    "sql_response": item.generated_sql,
                    "explanation": item.explanation,
                    "subject_area": item.Subject_area
                }
                for item in chat_history
            ]

            payload = {
                "user_input": natural_query,
                "chat_history": history_list
            }

            response = requests.post(
                "http://127.0.0.1:8001/ask-stream",
                json=payload,
                stream=True,
                timeout=300,
            )
            response.raise_for_status()

            for line in response.iter_lines(decode_unicode=True):
                if not line:
                    continue

                payload = json.loads(line)

                if payload.get("type") == "partial":
                    generated_sql = payload.get("sql", generated_sql)

                if payload.get("type") == "final":
                    generated_sql = payload.get("sql", generated_sql)
                    final_question = payload.get("final_question") or final_question
                    explanation = (
                        payload.get("Explanation")
                        or payload.get("Explaination")
                        or payload.get("explanation")
                        or explanation
                    )

                    execution_time = round(time.perf_counter() - start_time, 4)
                    QueryHistory.objects.create(
                        natural_query=natural_query,
                        final_question=final_question,
                        generated_sql=generated_sql,
                        explanation=explanation,
                        graph_data=payload.get("graph"),
                        table_data=payload.get("table") or [],
                        execution_time_second=execution_time,
                        result_status="SUCCESS",
                        session=session,
                        Subject_area=payload.get("subject_area")
                    )
                    save_user_activity(user, session, natural_query, explanation, "SUCCESS")

                    payload["natural_query"] = natural_query
                    payload["final_question"] = final_question
                    payload["execution_time_second"] = execution_time

                yield json.dumps(payload) + "\n"
        except Exception as error:
            error_message = extract_error_message(error)
            save_user_activity(user, session, natural_query, error_message, "FAILED")
            yield json.dumps({
                "type": "error",
                "error": error_message,
            }) + "\n"

    return StreamingHttpResponse(stream(), content_type="application/x-ndjson")







#for get all chat history of a user
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_chat_history(request, session_id):

    history = QueryHistory.objects.filter(
        session_id=session_id,
        session__user=request.user
    ).order_by("timestamp", "id")
    serializer = QueryHistorySerializer(history, many=True)

    return Response(serializer.data)


# for a ask query from user and get the generated SQL query in response from ui payload is session_id name and user query




# for add a query to favourite list of user
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_favourite(request):

    serializer = FavouriteQuerySerializer(data=request.data)
    user = request.user

    if serializer.is_valid():
        session = serializer.validated_data.get("session")

        if not session:
            return Response(
                {"session": "This field is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if session.user_id != user.id:
            return Response(
                {"detail": "Session not found or does not belong to you."},
                status=status.HTTP_404_NOT_FOUND,
            )

        favourite = FavouriteQuery.objects.filter(
            user=user,
            session=session,
        ).first()
        created = favourite is None

        if created:
            favourite = FavouriteQuery.objects.create(
                user=user,
                session=session,
            )

        response_serializer = FavouriteQuerySerializer(favourite)
        return Response(
            response_serializer.data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)




# for get all favourite queries of a user
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_favourites(request):
    user = request.user

    session_ids = FavouriteQuery.objects.filter(
        user=user,
        session__user=user,
    ).values_list("session_id", flat=True)

    history = QueryHistory.objects.filter(
        session_id__in=session_ids,
        session__user=user,
    ).order_by("session_id", "timestamp", "id")
    serializer = QueryHistorySerializer(history, many=True)

    return Response(serializer.data)


# for remove a query from favourite list of user
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def remove_favourite(request, favourite_id):
    user = request.user

    try:
        favourite = FavouriteQuery.objects.get(pk=favourite_id, user=user)
    except FavouriteQuery.DoesNotExist:
        return Response(
            {"detail": "Favourite not found or does not belong to you."},
            status=status.HTTP_404_NOT_FOUND,
        )

    favourite.delete()
    return Response(
        {"detail": "Favourite removed successfully."},
        status=status.HTTP_204_NO_CONTENT
        )


# CREATE
@api_view(['POST'])
@permission_classes([IsAdminUser])
def api_create_prompt(request):
    serializer = PromptStoreSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# READ (Get all)
@api_view(['GET'])
@permission_classes([IsAdminUser])
def api_get_all_prompts(request):
    prompts = PromptStore.objects.all()
    search = request.query_params.get("search", "").strip()
    if search:
        if search.isdigit():
            prompts = prompts.filter(id=int(search))
        else:
            prompts = prompts.filter(
                ai_key__icontains=search
            ) | prompts.filter(
                prompt__icontains=search
            ) | prompts.filter(
                description__icontains=search
            )
        prompts = prompts.distinct()
    serializer = PromptStoreSerializer(prompts, many=True)
    return Response(serializer.data)

# READ (Get by ID)
@api_view(['GET'])
@permission_classes([IsAdminUser])
def api_get_prompt_by_id(request, prompt_id):
    try:
        prompt = PromptStore.objects.get(id=prompt_id)
    except PromptStore.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
    serializer = PromptStoreSerializer(prompt)
    return Response(serializer.data)

# UPDATE
@api_view(['PUT', 'PATCH'])
@permission_classes([IsAdminUser])
def api_update_prompt(request, prompt_id):
    try:
        prompt = PromptStore.objects.get(id=prompt_id)
    except PromptStore.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
    serializer = PromptStoreSerializer(prompt, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# DELETE
@api_view(['DELETE'])
@permission_classes([IsAdminUser])
def api_delete_prompt(request, prompt_id):
    try:
        prompt = PromptStore.objects.get(id=prompt_id)
    except PromptStore.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
    prompt.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)

# #  CREATE
# def create_prompt(prompt, type, description=None, version=1, is_active=True):
#     return PromptStore.objects.create(
#         prompt=prompt,
#         type=type,
#         description=description,
#         version=version,
#         is_active=is_active
#     )


# #  READ (Get all)
# def get_all_prompts():
#     return PromptStore.objects.all()


# #  READ (Get by ID)
# def get_prompt_by_id(prompt_id):
#     try:
#         return PromptStore.objects.get(id=prompt_id)
#     except PromptStore.DoesNotExist:
#         return None


# # READ (Get active prompt by type)
# def get_active_prompt_by_type(type):
#     return PromptStore.objects.filter(
#         type=type,
#         is_active=True
#     ).order_by('-created_at').first()


# #  UPDATE
# def update_prompt(prompt_id, **kwargs):
#     try:
#         prompt_obj = PromptStore.objects.get(id=prompt_id)

#         for key, value in kwargs.items():
#             setattr(prompt_obj, key, value)

#         prompt_obj.save()
#         return prompt_obj

#     except PromptStore.DoesNotExist:
#         return None


# #  DELETE
# def delete_prompt(prompt_id):
#     try:
#         prompt_obj = PromptStore.objects.get(id=prompt_id)
#         prompt_obj.delete()
#         return True
#     except PromptStore.DoesNotExist:
#         return False
