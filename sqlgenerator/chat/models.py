import json

from django.contrib.auth.models import User
from django.db import models

class ChatSession(models.Model):

    session_id = models.AutoField(primary_key=True)

    # Allow null for existing sessions created before this field existed
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)

    # created_at = models.DateTimeField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)

    is_active = models.BooleanField(default=True)



    class Meta:
        db_table = "chat_session"

    def __str__(self):
        return f"Session {self.session_id} - User {self.user.username}"
    


class QueryHistory(models.Model):

    natural_query = models.TextField()

    final_question = models.TextField(null=True, blank=True)

    generated_sql = models.TextField()

    Subject_area = models.TextField(null=True, blank=True)

    explanation = models.TextField(null=True, blank=True)

    graph_data = models.JSONField(null=True, blank=True)

    table_data = models.JSONField(null=True, blank=True)

    execution_time_second = models.FloatField(null=True, blank=True)

    timestamp = models.DateTimeField(auto_now_add=True)

    RESULT_STATUS = [
        ("SUCCESS", "SUCCESS"),
        ("FAILED", "FAILED"),
    ]

    result_status = models.CharField(max_length=20, choices=RESULT_STATUS)

    session = models.ForeignKey(
        ChatSession,
        on_delete=models.CASCADE,
        related_name="queries"
    )

    class Meta:
        db_table = "query_history"

    def __str__(self):
        return f"QueryHistory {self.id} - {self.natural_query}"


class UsersActivity(models.Model):
    RESULT_STATUS = [
        ("SUCCESS", "SUCCESS"),
        ("FAILED", "FAILED"),
    ]

    user_id = models.IntegerField(db_index=True)
    username = models.CharField(max_length=150)
    email = models.EmailField(blank=True)
    question = models.TextField()
    explanation = models.TextField(null=True, blank=True)
    result_status = models.CharField(max_length=20, choices=RESULT_STATUS)
    date = models.DateTimeField(auto_now_add=True)
    session_id = models.IntegerField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "users_activity"
        ordering = ["-date"]

    def __str__(self):
        return f"{self.username} - {self.result_status} - {self.question[:60]}"





class FavouriteQuery(models.Model):

    favourite_id = models.AutoField(primary_key=True)

    # Allow null for existing favourites created before this field existed
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="favourite_queries",
        null=True,
        blank=True,
    )

    session = models.ForeignKey(
        ChatSession,
        on_delete=models.CASCADE,
        related_name="favourites",
        null=True,
        blank=True
    )
    

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "favourite_query"

    def __str__(self):
        username = self.user.username if self.user else "Anonymous"
        session_id = self.session.session_id if self.session else "No session"
        return f"Favourite {self.favourite_id} - User {username} - Session {session_id}"


class Conversation_histo(models.Model):

    id = models.AutoField(primary_key=True)

    user_query = models.TextField()

    response = models.TextField()

    explanation = models.TextField(null=True, blank=True)

    session = models.ForeignKey(
        ChatSession,
        on_delete=models.CASCADE,
        related_name="Conversation_histo"
    )

    Subject_area = models.TextField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "Conversation_histo"

    def __str__(self):
        return f"Conversation {self.id} - Session {self.session.session_id}"
    

    
class QueryEmbedding(models.Model):
    """
     Stores the vector embedding for each user query.

     This is what enables semantic (meaning-based) search.
     Every time a user asks a question and gets a successful answer,
     we store:
      - the original question text
     - a list of ~384 numbers that represent its meaning (the embedding)
       - a link to the QueryHistory row that has the generated SQL

    On the next query, we compare the new question's embedding
     against all stored embeddings to find similar past questions.
    """

    # Link to the query whose SQL we want to reuse
    query_history = models.OneToOneField(
        'QueryHistory',
        on_delete=models.CASCADE,
        related_name='embedding'
    )

    # The original question text (stored for debugging/inspection)
    natural_query = models.TextField()

    # The embedding stored as a JSON array of floats, e.g. [0.12, -0.34, ...]
    # We use TextField (not JSONField) for compatibility with all MySQL versions
    embedding_json = models.TextField()

    # When this embedding was created
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # Index on created_at so we can efficiently fetch recent embeddings
        ordering = ['-created_at']

    def get_embedding(self):
        """Deserialize the JSON string back to a Python list of floats."""
        return json.loads(self.embedding_json)

    def set_embedding(self, embedding_list):
        """Serialize a Python list of floats to a JSON string for storage."""
        self.embedding_json = json.dumps(embedding_list)

    def __str__(self):
        return f"Embedding for: {self.natural_query[:60]}"
    

class PromptStore(models.Model):
    ai_key = models.CharField(
        max_length=255,
        unique=True,
        db_index=True,
        help_text="Unique key for the prompt",
    )

    prompt = models.TextField()

    description = models.TextField(
        blank=True,
        null=True,
    )

    is_active = models.BooleanField(
        default=True,
        help_text="Only one active prompt should be used"
    )

    version = models.IntegerField(
        default=1,
        help_text="Version of the prompt"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "prompt_store"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['ai_key', 'is_active']),
        ]

    def __str__(self):
        return f"{self.ai_key} (v{self.version}) - {'Active' if self.is_active else 'Inactive'}"


class TableMetadata(models.Model):
    table_name = models.CharField(max_length=255, unique=True)
    table_description = models.TextField()
    column_description = models.TextField()

    class Meta:
        ordering = ["table_name"]

    def __str__(self):
        return self.table_name


class ColumnMetadata(models.Model):
    table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name="columns",
    )
    column_name = models.CharField(max_length=255)
    column_type = models.CharField(max_length=100, default="unknown", editable=False)
    comments = models.TextField()

    class Meta:
        ordering = ["table__table_name", "column_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["table", "column_name"],
                name="unique_column_per_table",
            )
        ]

    def __str__(self):
        return f"{self.table.table_name} - {self.column_name}"
