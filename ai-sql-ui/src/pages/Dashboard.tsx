import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import MainLayout from "../components/layout/MainLayout";
import ChatWindow from "../components/chat/ChatWindow";
import type { ChatMessage } from "../components/chat/ChatWindow";
import ChatInput from "../components/chat/ChatInput";
import { askQueryStream, getChatHistory } from "../api/chatApi";
import { useSession } from "../context/SessionContext";
import { ensureGraphPayload } from "../utils/chartUtils";

type TablePayload =
  | Array<Record<string, unknown>>
  | { preview?: Array<Record<string, unknown>> }
  | undefined;

function normalizeTableRows(table: TablePayload): Array<Record<string, unknown>> {
  if (Array.isArray(table)) {
    return table;
  }

  if (Array.isArray(table?.preview)) {
    return table.preview;
  }

  return [];
}

export default function Dashboard() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const {
    activeSessionId,
    freshSessionId,
    sessionResetKey,
    createAndActivateSession,
    refreshSessions,
    clearFreshSession,
  } = useSession();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const hasConversation = messages.length > 0;
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const skipNextSessionResetRef = useRef(false);

  useEffect(() => {
    if (skipNextSessionResetRef.current) {
      skipNextSessionResetRef.current = false;
      return;
    }
    setMessages([]);
  }, [sessionResetKey]);

  useEffect(() => {
    const scrollContainer = chatScrollRef.current;
    if (!scrollContainer) return;
    scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

  // ── FIX 1: History load — table field add kiya ──────────────────────────────
  useEffect(() => {
    const loadSessionHistory = async () => {
      if (!activeSessionId) return;
      if (freshSessionId === activeSessionId) return;

      try {
        const history = await getChatHistory(activeSessionId);
        const mappedMessages: ChatMessage[] = history.flatMap((entry) => [
          {
            id: `user-${entry.id}`,
            role: "user",
            content: entry.natural_query,
            timestamp: entry.timestamp,
          },
          {
            id: `assistant-${entry.id}`,
            role: "assistant",
            naturalQuery: entry.natural_query,
            finalQuestion: entry.final_question,
            subjectArea: entry.subject_area || entry.Subject_area,
            content: entry.generated_sql || "No SQL returned from backend.",
            explanation: entry.explanation,
            timestamp: entry.timestamp,
            // ✅ FIX: table pass kar rahe hain taaki purane chats mein bhi bar chart dikhe
            table: normalizeTableRows(entry.table),
            graph: ensureGraphPayload({
              natural_query: entry.natural_query,
              generated_sql: entry.generated_sql,
              explanation: entry.explanation,
              graph: entry.graph,
              table: normalizeTableRows(entry.table),
            }),
          },
        ]);
        setMessages(mappedMessages);
      } catch {
        setMessages([]);
      }
    };

    void loadSessionHistory();
  }, [activeSessionId, freshSessionId]);

  // ── FIX 2: New message send — table field streaming event se update hogi ────
  const handleSend = async (message: string, subjectArea: string | null) => {
    const assistantMessageId = `${Date.now()}-assistant`;

    try {
      setIsSending(true);
      setMessages((current) => [
        ...current,
        {
          id: `${Date.now()}-user`,
          role: "user",
          content: message,
          timestamp: new Date().toISOString(),
        },
        {
          id: assistantMessageId,
          role: "assistant",
          naturalQuery: message,
          content: "Preparing results...",
          timestamp: new Date().toISOString(),
          // ✅ FIX: empty array se shuru — final event pe real data aayega
          table: [],
        },
      ]);

      let sessionId = activeSessionId;
      if (!sessionId) {
        skipNextSessionResetRef.current = true;
        sessionId = await createAndActivateSession();
      }

      await askQueryStream(sessionId, message, subjectArea, (event) => {
        const graph = ensureGraphPayload({
          natural_query: message,
          generated_sql: event.sql,
          explanation: event.explanation,
          graph: event.graph,
          table: normalizeTableRows(event.table),
        });
        const eventRows = normalizeTableRows(event.table);

        setMessages((current) =>
          current.map((entry) =>
            entry.id === assistantMessageId
              ? {
                ...entry,
                naturalQuery: message,
                finalQuestion: event.final_question || entry.finalQuestion,
                subjectArea: event.subject_area || entry.subjectArea,
                timestamp: entry.timestamp ?? new Date().toISOString(),
                content:
                  event.sql?.trim() ||
                  (event.type === "error"
                    ? `Error: ${event.error || "Request failed."}`
                    : "Preparing results..."),
                explanation:
                  event.type === "final"
                    ? event.explanation || entry.explanation
                    : entry.explanation,
                // ✅ FIX: final event pe table update hoti hai — yahi bar chart ka data source hai
                table:
                  event.type === "final" && eventRows.length > 0
                    ? eventRows
                    : entry.table,
                graph: graph || entry.graph,
              }
              : entry
          )
        );
      });

      clearFreshSession();
      await refreshSessions();
    } catch (error) {
      const errorMessage = axios.isAxiosError(error)
        ? error.response?.data?.error || "Request failed."
        : error instanceof Error
          ? error.message
          : "Unexpected error occurred.";

      setMessages((current) =>
        current.map((entry) =>
          entry.id === assistantMessageId
            ? { ...entry, content: `Error: ${errorMessage}` }
            : entry
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <MainLayout>
      <Box
        sx={{
          height: "calc(100vh - 64px)",
          display: "flex",
          flexDirection: "column",
          background: isDark ? "#292929" : "#fffdfa",
          overflow: "visible",
        }}
      >
        <Box
          ref={chatScrollRef}
          sx={{
            flex: 1,
            overflowY: "auto",
            px: { xs: 2, md: 4 },
            pt: hasConversation ? 3 : 0,
            pb: 2,
          }}
        >
          <ChatWindow
            messages={messages}
            isLoading={isSending}
            scrollContainerRef={chatScrollRef}
          />
        </Box>

        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            px: { xs: 2, md: 3 },
            pt: 1.5,
            pb: hasConversation ? 3 : 5,
            borderTop: hasConversation
              ? `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#ece5db"}`
              : "none",
            position: "sticky",
            bottom: 0,
            background: isDark
              ? "linear-gradient(180deg, rgba(41,41,41,0) 0%, rgba(41,41,41,0.94) 18%, #292929 100%)"
              : "linear-gradient(180deg, rgba(255,253,250,0) 0%, rgba(255,253,250,0.88) 18%, #fffdfa 100%)",
            backdropFilter: "blur(8px)",
            zIndex: 2,
            overflow: "visible",
          }}
        >
          <Box sx={{ width: "100%", maxWidth: "860px" }}>
            <ChatInput
              onSend={handleSend}
              isSending={isSending}
              isConversationStarted={hasConversation}
            />
          </Box>
        </Box>
      </Box>
    </MainLayout>
  );
}
