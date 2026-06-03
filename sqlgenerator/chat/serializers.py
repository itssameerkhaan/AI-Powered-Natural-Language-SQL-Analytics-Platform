
from rest_framework import serializers
from .models import (
    ChatSession,        Conversation_histo,    FavouriteQuery,
    PromptStore,
    QueryHistory,
    
)

class PromptStoreSerializer(serializers.ModelSerializer):
    class Meta:
        model = PromptStore
        fields = [
            "id",
            "ai_key",
            "prompt",
            "description",
            "is_active",
            "version",
            "created_at",
            "updated_at",
        ]



class ChatSessionSerializer(serializers.ModelSerializer):
    title = serializers.SerializerMethodField()

    class Meta:
        model = ChatSession
        fields = ["session_id", "user", "created_at", "is_active", "title"]

    def get_title(self, obj):
        first_query = obj.queries.order_by("timestamp").first()
        if first_query and first_query.natural_query:
            return first_query.natural_query[:60]
        return "New chat"


class QueryHistorySerializer(serializers.ModelSerializer):
    execution_time_second = serializers.SerializerMethodField()
    graph = serializers.SerializerMethodField()
    table = serializers.SerializerMethodField()

    class Meta:
        model = QueryHistory
        fields = [
            "id",
            "natural_query",
            "final_question",
            "generated_sql",
            "Subject_area",
            "explanation",
            "graph_data",
            "table_data",
            "execution_time_second",
            "timestamp",
            "result_status",
            "session",
            "graph",
            "table",
        ]

    def get_execution_time_second(self, obj):
        if obj.execution_time_second is None:
            return None
        return f"{obj.execution_time_second:.4f}"

    def get_graph(self, obj):
        return obj.graph_data

    def get_table(self, obj):
        return obj.table_data or []

class ConversationHistoSerializer(serializers.ModelSerializer):
    
    class Meta:
        model = Conversation_histo
        fields = [
            "id",
            "user_query",
            "response",
            "explanation",
            "Subject_area",
            "session",
            "created_at",
        ]

class FavouriteQuerySerializer(serializers.ModelSerializer):

    class Meta:
        model = FavouriteQuery
        fields = "__all__"
        read_only_fields = ["favourite_id", "user", "created_at"]

class add_chatHistorySerializer(serializers.ModelSerializer):

    class Meta:
        model = QueryHistory
        fields = "__all__"  

        
