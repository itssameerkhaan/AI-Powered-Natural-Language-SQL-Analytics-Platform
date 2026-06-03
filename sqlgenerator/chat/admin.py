from django.contrib import admin

from .models import ChatSession, ColumnMetadata, QueryHistory, TableMetadata, UsersActivity
from .models import ChatSession, ColumnMetadata, QueryHistory, TableMetadata

admin.site.register(ChatSession)
admin.site.register(QueryHistory)
admin.site.register(TableMetadata)
admin.site.register(ColumnMetadata)
admin.site.register(UsersActivity)


