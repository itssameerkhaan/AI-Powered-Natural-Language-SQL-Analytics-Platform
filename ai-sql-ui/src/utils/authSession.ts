import axios from "axios";

const LOGIN_PATH = "/";
export const SESSION_EXPIRED_EVENT = "auth:session-expired";
let sessionExpiredNoticeActive = false;

export const clearAuthStorage = () => {
  localStorage.removeItem("user");
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
};

export const getJwtExpiryMs = (token: string | null): number | null => {
  if (!token) {
    return null;
  }

  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return null;
    }

    const normalizedPayload = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(window.atob(normalizedPayload));

    if (typeof payload.exp !== "number") {
      return null;
    }

    return payload.exp * 1000;
  } catch {
    return null;
  }
};

export const isAccessTokenExpired = () => {
  const expiryMs = getJwtExpiryMs(localStorage.getItem("access"));
  return expiryMs !== null && expiryMs <= Date.now();
};

export const redirectToLogin = () => {
  if (window.location.pathname !== LOGIN_PATH) {
    window.location.replace(LOGIN_PATH);
  }
};

export const resetSessionExpiredNotice = () => {
  sessionExpiredNoticeActive = false;
};

export const logoutExpiredSession = () => {
  if (sessionExpiredNoticeActive) {
    return;
  }

  sessionExpiredNoticeActive = true;
  clearAuthStorage();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
};

export const setupAuthInterceptors = () => {
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const hadSession = Boolean(localStorage.getItem("access"));

      if (hadSession && error.response?.status === 401) {
        logoutExpiredSession();
      }

      return Promise.reject(error);
    }
  );
};
