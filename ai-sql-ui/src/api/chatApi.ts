import axios from "axios";
import { API_BASE_URL as API_URL } from "./config";

export interface SessionItem {
  session_id: number;
  created_at: string;
  is_active: boolean;
  title: string;
  user: number | null;
}

export interface QueryHistoryItem {
  id: number;
  natural_query: string;
  final_question?: string;
  Subject_area?: string;
  subject_area?: string;
  generated_sql: string;
  explanation?: string;
  execution_time_second: string | null;
  timestamp: string;
  result_status: "SUCCESS" | "FAILED";
  session: number;
  graph?: GraphPayload;
  table?: QueryTablePayload;
}

export interface GraphPayload {
  showChart?: boolean;
  chartType: string;
  xKey?: string | null;
  yKey?: string | null;
  title?: string;
  labels: string[];
  values: number[];
  data?: Array<Record<string, string | number>>;
}

export type QueryTablePayload =
  | Array<Record<string, unknown>>
  | {
      preview?: Array<Record<string, unknown>>;
      total_rows?: number;
      summary_text?: string;
      totals?: Record<string, unknown>;
    };

export interface AskQueryStreamEvent {
  type: "partial" | "final" | "error";
  sql?: string;
  explanation?: string;
  graph?: GraphPayload;
  show_chart?: boolean;
  table?: QueryTablePayload;
  error?: string;
  natural_query?: string;
  final_question?: string;
  subject_area?: string;
  execution_time_second?: number;
}

const getAuthHeaders = () => {
  const token = localStorage.getItem("access");

  return {
    Authorization: `Bearer ${token}`,
  };
};

export const getFavourites = async () => {
  const response = await axios.get(`${API_URL}/favourite/`, {
    headers: getAuthHeaders(),
  });

  return response.data;
};


export const addFavourite = async (sessionId: number) => {
  const response = await axios.post(
    `${API_URL}/favourite/add/`,
    { session: sessionId },
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const createSession = async () => {
  const response = await axios.post(
    `${API_URL}/session/create/`,
    {},
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const askQuery = async (sessionId: number, naturalQuery: string, subjectArea: string | null = null) => {
  const response = await axios.post(
    `${API_URL}/chatHistory/ask/`,
    {
      session_id: sessionId,
      natural_query: naturalQuery,
      subject_area: subjectArea,
    },
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const askQueryStream = async (
  sessionId: number,
  naturalQuery: string,
  subjectArea: string | null,
  onEvent: (event: AskQueryStreamEvent) => void
) => {
  const response = await askQuery(sessionId, naturalQuery, subjectArea);
  onEvent({
    type: "final",
    sql: response.generated_sql,
    explanation: response.explanation,
    graph: response.graph,
    show_chart: response.show_chart,
    table: response.table,
    final_question: response.final_question,
    subject_area: response.subject_area,
    execution_time_second: response.execution_time_second,
  });
};

export const getSessions = async (): Promise<SessionItem[]> => {
  const response = await axios.get(`${API_URL}/sessions/`, {
    headers: getAuthHeaders(),
  });

  return response.data;
};

export const getChatHistory = async (
  sessionId: number
): Promise<QueryHistoryItem[]> => {
  const response = await axios.get(`${API_URL}/chatHistory/${sessionId}/`, {
    headers: getAuthHeaders(),
  });

  return response.data;
};

export const deleteSession = async (sessionId: number) => {
  await axios.delete(`${API_URL}/sessions/delete/${sessionId}/`, {
    headers: getAuthHeaders(),
  });
};
