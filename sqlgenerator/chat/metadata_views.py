from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .metadata_serializers import ColumnMetadataSerializer, TableMetadataSerializer
from .models import ColumnMetadata, TableMetadata
from .mssql_connection_run import execute_query_get_mdata, table_exists


@api_view(["POST"])
@permission_classes([IsAdminUser])
def api_create_table_metadata(request):
    print("request data is :- ",request.data)
    
    table_name = request.data.get('table_name', '').strip()
    
    if not table_name:
        return Response(
            {"detail": "Table name is required."},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if table exists in MSSQL
    if not table_exists(table_name):
        return Response(
            {"detail": f"Table '{table_name}' does not exist in the database. Please verify the table name."},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    data = execute_query_get_mdata(table_name)
    print("output from query execution from ms sql server :- ", data)
    
    # Check if query returned any columns
    if data.empty:
        return Response(
            {"detail": f"Table '{table_name}' has no columns or is inaccessible."},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    serializer = TableMetadataSerializer(data=request.data)
    if serializer.is_valid():
        table = serializer.save()
        print("serializer data is :- ",serializer.data['table_name'])
        
        # Automatically save columns from metadata
        for _, row in data.iterrows():
            ColumnMetadata.objects.create(
                table=table,
                column_name=row['column_name'],
                column_type=row['data_type'],
                comments=row.get('description', '') or ''
            )
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_get_all_table_metadata(request):
    tables = TableMetadata.objects.all()
    search = request.query_params.get("search", "").strip()
    if search:
        if search.isdigit():
            tables = tables.filter(id=int(search))
        else:
            tables = tables.filter(
                table_name__icontains=search
            ) | tables.filter(
                table_description__icontains=search
            ) | tables.filter(
                column_description__icontains=search
            )
        tables = tables.distinct()
    serializer = TableMetadataSerializer(tables, many=True)
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_get_table_metadata_by_id(request, table_id):
    try:
        table = TableMetadata.objects.get(id=table_id)
    except TableMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    serializer = TableMetadataSerializer(table)
    return Response(serializer.data)


@api_view(["PUT", "PATCH"])
@permission_classes([IsAdminUser])
def api_update_table_metadata(request, table_id):
    try:
        table = TableMetadata.objects.get(id=table_id)
    except TableMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    serializer = TableMetadataSerializer(table, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["DELETE"])
@permission_classes([IsAdminUser])
def api_delete_table_metadata(request, table_id):
    try:
        table = TableMetadata.objects.get(id=table_id)
    except TableMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    table.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([IsAdminUser])
def api_update_table_metadata_refresh(request, table_id):
    """
    Refresh table metadata by re-executing the query and updating all columns.
    Deletes old columns and creates new ones from the latest metadata.
    """
    try:
        table = TableMetadata.objects.get(id=table_id)
    except TableMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    
    # Check if table still exists in MSSQL
    if not table_exists(table.table_name):
        return Response(
            {"detail": f"Table '{table.table_name}' no longer exists in the database."},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Re-execute query to get fresh metadata
        data = execute_query_get_mdata(table.table_name)
        print(f"Refreshed metadata for table {table.table_name}:- ", data)
        
        if data.empty:
            return Response(
                {"detail": f"Table '{table.table_name}' has no columns or is inaccessible."},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Delete existing columns
        table.columns.all().delete()
        
        # Create columns from fresh metadata
        for _, row in data.iterrows():
            ColumnMetadata.objects.create(
                table=table,
                column_name=row['column_name'],
                column_type=row['data_type'],
                comments=row.get('description', '') or ''
            )
        
        # Return updated table with columns
        serializer = TableMetadataSerializer(table)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    except Exception as e:
        print(f"Error refreshing metadata: {str(e)}")
        return Response(
            {"detail": f"Error refreshing metadata: {str(e)}"},
            status=status.HTTP_400_BAD_REQUEST
        )



@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_get_columns_by_table_id(request, table_id):
    try:
        table = TableMetadata.objects.get(id=table_id)
    except TableMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

    columns = table.columns.all()
    search = request.query_params.get("search", "").strip()
    if search:
        if search.isdigit():
            columns = columns.filter(id=int(search))
        else:
            columns = columns.filter(
                column_name__icontains=search
            ) | columns.filter(
                comments__icontains=search
            )
        columns = columns.distinct()

    serializer = ColumnMetadataSerializer(columns, many=True)
    return Response(
        {
            "table": TableMetadataSerializer(table).data,
            "columns": serializer.data,
        }
    )


@api_view(["POST"])
@permission_classes([IsAdminUser])
def api_create_column_metadata(request):
    serializer = ColumnMetadataSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_get_all_column_metadata(request):
    columns = ColumnMetadata.objects.select_related("table").all()
    table_id = request.query_params.get("table_id")
    search = request.query_params.get("search", "").strip()

    if table_id:
        columns = columns.filter(table_id=table_id)

    if search:
        if search.isdigit():
            columns = columns.filter(id=int(search))
        else:
            columns = columns.filter(
                column_name__icontains=search
            ) | columns.filter(
                comments__icontains=search
            ) | columns.filter(
                table__table_name__icontains=search
            )
        columns = columns.distinct()

    serializer = ColumnMetadataSerializer(columns, many=True)
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_get_column_metadata_by_id(request, column_id):
    try:
        column = ColumnMetadata.objects.select_related("table").get(id=column_id)
    except ColumnMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    serializer = ColumnMetadataSerializer(column)
    return Response(serializer.data)


@api_view(["PUT", "PATCH"])
@permission_classes([IsAdminUser])
def api_update_column_metadata(request, column_id):
    try:
        column = ColumnMetadata.objects.get(id=column_id)
    except ColumnMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    
    # For PATCH requests, filter out empty string values to allow partial updates
    data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
    if request.method == 'PATCH':
        # Remove keys with empty string values for cleaner partial updates
        data = {k: v for k, v in data.items() if v != ""}
    
    serializer = ColumnMetadataSerializer(column, data=data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(["DELETE"])
@permission_classes([IsAdminUser])
def api_delete_column_metadata(request, column_id):
    try:
        column = ColumnMetadata.objects.get(id=column_id)
    except ColumnMetadata.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    column.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
