import axios from "axios";
import { API_BASE_URL } from "./config";

const API_URL = `${API_BASE_URL}/auth/admin/subject-area/entries`;

export interface SubjectAreaEntry {
  id: number;
  subject_area: string;
  description: string;
  kpi: string;
  questions: string;
  tables: string;
  created_at: string;
  updated_at: string;
}

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("access")}`,
});

export const getSubjectAreaEntries = async () => {
  const response = await axios.get(`${API_URL}/`, {
    headers: getAuthHeaders(),
  });

  return response.data as SubjectAreaEntry[];
};

export const getSubjectAreaEntry = async (entryId: number) => {
  const response = await axios.get(`${API_URL}/${entryId}/`, {
    headers: getAuthHeaders(),
  });

  return response.data as SubjectAreaEntry;
};

export const updateSubjectAreaEntry = async (
  entryId: number,
  payload: Partial<Pick<SubjectAreaEntry, "description" | "kpi" | "questions" | "tables">>
) => {
  const response = await axios.patch(`${API_URL}/${entryId}/`, payload, {
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
  });

  return response.data as SubjectAreaEntry;
};
