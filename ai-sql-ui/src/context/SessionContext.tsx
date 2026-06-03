import {
  createContext,
  useEffect,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createSession,
  deleteSession,
  getSessions,
  type SessionItem,
} from "../api/chatApi";

interface SessionContextType {
  activeSessionId: number | null;
  freshSessionId: number | null;
  sessionResetKey: number;
  sessions: SessionItem[];
  loadingSessions: boolean;
  setActiveSessionId: (sessionId: number | null) => void;
  startNewSession: (sessionId: number) => void;
  createAndActivateSession: () => Promise<number>;
  refreshSessions: () => Promise<void>;
  deleteExistingSession: (sessionId: number) => Promise<void>;
  clearFreshSession: () => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [freshSessionId, setFreshSessionId] = useState<number | null>(null);
  const [sessionResetKey, setSessionResetKey] = useState(0);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const refreshSessions = async () => {
    try {
      setLoadingSessions(true);
      const sessionList = await getSessions();
      setSessions(sessionList);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("access");
    if (!token) {
      setLoadingSessions(false);
      return;
    }

    void refreshSessions();
  }, []);

  const startNewSession = (sessionId: number) => {
    setActiveSessionId(sessionId);
    setFreshSessionId(sessionId);
    setSessionResetKey((current) => current + 1);
  };

  const createAndActivateSession = async () => {
    const session = await createSession();
    setSessions((current) => [
      {
        session_id: session.session_id,
        created_at: session.created_at,
        is_active: session.is_active,
        title: session.title ?? "New chat",
        user: session.user ?? null,
      },
      ...current,
    ]);
    startNewSession(session.session_id);
    return session.session_id;
  };

  const deleteExistingSession = async (sessionId: number) => {
    await deleteSession(sessionId);

    setSessions((current) =>
      current.filter((session) => session.session_id !== sessionId)
    );

    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
      setFreshSessionId(null);
      setSessionResetKey((current) => current + 1);
    }
  };

  const clearFreshSession = () => {
    setFreshSessionId(null);
  };

  const value = useMemo(
    () => ({
      activeSessionId,
      freshSessionId,
      sessionResetKey,
      sessions,
      loadingSessions,
      setActiveSessionId,
      startNewSession,
      createAndActivateSession,
      refreshSessions,
      deleteExistingSession,
      clearFreshSession,
    }),
    [activeSessionId, freshSessionId, sessionResetKey, sessions, loadingSessions]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
};

export const useSession = () => {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error("useSession must be used inside SessionProvider");
  }

  return context;
};
