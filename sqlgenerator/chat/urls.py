from django.urls import path
from .views import (
    add_chatHistory_list, ask_query, ask_query_stream, create_session, delete_session, get_favourites, get_sessions, add_favourite, add_chatHistory, get_chat_history, remove_favourite,
     api_create_prompt, api_get_all_prompts, api_get_prompt_by_id, api_update_prompt, api_delete_prompt
)
from .metadata_views import (
    api_create_column_metadata,
    api_create_table_metadata,
    api_delete_column_metadata,
    api_delete_table_metadata,
    api_get_all_column_metadata,
    api_get_all_table_metadata,
    api_get_column_metadata_by_id,
    api_get_columns_by_table_id,
    api_get_table_metadata_by_id,
    api_update_column_metadata,
    api_update_table_metadata,
    api_update_table_metadata_refresh,
)

urlpatterns = [
    path("session/create/", create_session),
    path("sessions/", get_sessions),
    path("sessions/delete/<int:session_id>/", delete_session),
    path("chatHistory/add/", add_chatHistory),
    path("chatHistory/ask/", ask_query),    # for ask query from user and get the generated SQL query in response from ui payload is session_id name and user query
    path("chatHistory/ask/stream/", ask_query_stream),
    path("chatHistory/<int:session_id>/", get_chat_history),
    path("chatHistory/add_list/", add_chatHistory_list),
    path("favourite/add/", add_favourite),
    path("favourite/", get_favourites),
    path('favourite/delete/<int:favourite_id>/', remove_favourite),

    # PromptStore CRUD API endpoints
    path('prompts/', api_get_all_prompts, name='get_all_prompts'),
    path('prompts/create/', api_create_prompt, name='create_prompt'),
    path('prompts/<int:prompt_id>/', api_get_prompt_by_id, name='get_prompt_by_id'),
    path('prompts/<int:prompt_id>/update/', api_update_prompt, name='update_prompt'),
    path('prompts/<int:prompt_id>/delete/', api_delete_prompt, name='delete_prompt'),

    # TableMetadata CRUD endpoints
    path('tables/', api_get_all_table_metadata, name='get_all_table_metadata'),
    path('tables/create/', api_create_table_metadata, name='create_table_metadata'),
    path('tables/<int:table_id>/', api_get_table_metadata_by_id, name='get_table_metadata_by_id'),
    path('tables/<int:table_id>/update/', api_update_table_metadata, name='update_table_metadata'),
    path('tables/<int:table_id>/refresh/', api_update_table_metadata_refresh, name='refresh_table_metadata'),
    path('tables/<int:table_id>/delete/', api_delete_table_metadata, name='delete_table_metadata'),
    path('tables/<int:table_id>/columns/', api_get_columns_by_table_id, name='get_columns_by_table_id'),

    # ColumnMetadata CRUD endpoints
    path('columns/', api_get_all_column_metadata, name='get_all_column_metadata'),
    path('columns/create/', api_create_column_metadata, name='create_column_metadata'),
    path('columns/<int:column_id>/', api_get_column_metadata_by_id, name='get_column_metadata_by_id'),
    path('columns/<int:column_id>/update/', api_update_column_metadata, name='update_column_metadata'),
    path('columns/<int:column_id>/delete/', api_delete_column_metadata, name='delete_column_metadata'),
]

