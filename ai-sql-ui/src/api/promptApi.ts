import axios from "axios";
import { API_BASE_URL as API_URL } from "./config";

export interface PromptStoreItem {
  id: number;
  ai_key: string;
  prompt: string;
  description: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("access")}`,
});

export const getAllPrompts = async () => {
  const response = await axios.get(`${API_URL}/prompts/`, {
    headers: getAuthHeaders(),
  });
  return response.data as PromptStoreItem[];
};

export const getPromptById = async (id: number) => {
  const response = await axios.get(`${API_URL}/prompts/${id}/`, {
    headers: getAuthHeaders(),
  });
  return response.data as PromptStoreItem;
};

export const createPrompt = async (payload: {
  ai_key: string;
  prompt: string;
  description?: string;
  is_active?: boolean;
  version?: number;
}) => {
  const response = await axios.post(`${API_URL}/prompts/create/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as PromptStoreItem;
};

export const updatePrompt = async (
  id: number,
  payload: Partial<{
    ai_key: string;
    prompt: string;
    description: string;
    is_active: boolean;
    version: number;
  }>
) => {
  const response = await axios.patch(`${API_URL}/prompts/${id}/update/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });
  return response.data as PromptStoreItem;
};

export const deletePrompt = async (id: number) => {
  await axios.delete(`${API_URL}/prompts/${id}/delete/`, {
    headers: getAuthHeaders(),
  });
};
