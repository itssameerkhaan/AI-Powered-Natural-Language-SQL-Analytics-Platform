import axios from "axios";
import { API_BASE_URL as API_URL } from "./config";

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("access")}`,
});

export interface ColumnMetadataItem {
  id: number;
  table_id: number;
  table_name: string;
  column_name: string;
  column_type: string;
  comments: string;
}

export interface TableMetadataItem {
  id: number;
  table_name: string;
  table_description: string;
  column_description: string;
  columns?: ColumnMetadataItem[];
}

export const getAllTables = async () => {
  const response = await axios.get(`${API_URL}/tables/`, {
    headers: getAuthHeaders(),
  });
  return response.data as TableMetadataItem[];
};

export const getTableById = async (id: number) => {
  const response = await axios.get(`${API_URL}/tables/${id}/`, {
    headers: getAuthHeaders(),
  });
  return response.data as TableMetadataItem;
};

export const createTable = async (payload: {
  table_name: string;
  table_description: string;
  column_description: string;
}) => {
  const response = await axios.post(`${API_URL}/tables/create/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as TableMetadataItem;
};

export const updateTable = async (
  id: number,
  payload: Partial<{
    table_name: string;
    table_description: string;
    column_description: string;
  }>
) => {
  const response = await axios.patch(`${API_URL}/tables/${id}/update/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as TableMetadataItem;
};

export const deleteTable = async (id: number) => {
  await axios.delete(`${API_URL}/tables/${id}/delete/`, {
    headers: getAuthHeaders(),
  });
};

export const refreshTableMetadata = async (id: number) => {
  const response = await axios.post(`${API_URL}/tables/${id}/refresh/`, {}, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as TableMetadataItem;
};

export const getColumnsByTableId = async (tableId: number) => {
  const response = await axios.get(`${API_URL}/tables/${tableId}/columns/`, {
    headers: getAuthHeaders(),
  });
  return response.data as { table: TableMetadataItem; columns: ColumnMetadataItem[] };
};

export const getAllColumns = async () => {
  const response = await axios.get(`${API_URL}/columns/`, {
    headers: getAuthHeaders(),
  });
  return response.data as ColumnMetadataItem[];
};

export const createColumn = async (payload: {
  table_id: number;
  column_name: string;
  comments: string;
}) => {
  const response = await axios.post(`${API_URL}/columns/create/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as ColumnMetadataItem;
};

export const updateColumn = async (
  id: number,
  payload: Partial<{
    table_id: number;
    column_name: string;
    comments: string;
  }>
) => {
  const response = await axios.patch(`${API_URL}/columns/${id}/update/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as ColumnMetadataItem;
};

export const deleteColumn = async (id: number) => {
  await axios.delete(`${API_URL}/columns/${id}/delete/`, {
    headers: getAuthHeaders(),
  });
};
