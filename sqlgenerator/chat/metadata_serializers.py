from rest_framework import serializers

from .models import ColumnMetadata, TableMetadata


class ColumnMetadataSerializer(serializers.ModelSerializer):
    table_name = serializers.CharField(source="table.table_name", read_only=True)
    table_id = serializers.PrimaryKeyRelatedField(
        source="table",
        queryset=TableMetadata.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = ColumnMetadata
        fields = ["id", "table_id", "table_name", "column_name", "column_type", "comments"]
        read_only_fields = ["column_type"]
        extra_kwargs = {
            "column_name": {"required": False, "allow_blank": True},
            "comments": {"required": False, "allow_blank": True},
        }


class TableMetadataSerializer(serializers.ModelSerializer):
    column_description = serializers.CharField(required=False, allow_blank=True)
    columns = ColumnMetadataSerializer(many=True, read_only=True)

    class Meta:
        model = TableMetadata
        fields = [
            "id",
            "table_name",
            "table_description",
            "column_description",
            "columns",
        ]
