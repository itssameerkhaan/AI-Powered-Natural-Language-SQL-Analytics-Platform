const browserProtocol = typeof window !== "undefined" ? window.location.protocol : "http:";
const browserHost = typeof window !== "undefined" ? window.location.hostname : "127.0.0.1";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL =
  configuredApiBaseUrl && configuredApiBaseUrl.length > 0
    ? configuredApiBaseUrl.replace(/\/$/, "")
    : `${browserProtocol}//${browserHost}:8000/api`;

export const AUTH_API_BASE_URL = `${API_BASE_URL}/auth`;
