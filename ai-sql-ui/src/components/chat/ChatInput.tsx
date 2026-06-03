import { Box, IconButton, Typography, Select, MenuItem, FormControl } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SendIcon from "@mui/icons-material/Send";
import type { KeyboardEvent } from "react";
import { useState, useEffect, useRef } from "react";
import { getSubjectAreaEntries } from "../../api/subjectAreaApi";

interface ChatInputProps {
  onSend: (message: string, subjectArea: string | null) => Promise<void>;
  isSending?: boolean;
  isConversationStarted?: boolean;
}

export default function ChatInput({
  onSend,
  isSending = false,
  isConversationStarted = false,
}: ChatInputProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [value, setValue] = useState("");
  const [subjectArea, setSubjectArea] = useState<string | null>(null);
  const [subjectAreas, setSubjectAreas] = useState<string[]>([]);
  const [loadingSubjectAreas, setLoadingSubjectAreas] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-expand textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "42px";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [value]);

  useEffect(() => {
    const fetchSubjectAreas = async () => {
      try {
        const entries = await getSubjectAreaEntries();
        const areas = entries.map((entry) => entry.subject_area);
        setSubjectAreas(areas);
      } catch (error) {
        console.error("Failed to fetch subject areas:", error);
      } finally {
        setLoadingSubjectAreas(false);
      }
    };

    fetchSubjectAreas();
  }, []);

  const handleSend = async () => {
    if (!value.trim()) return;

    const message = value.trim();
    setValue("");
    setSubjectArea(null);

    try {
      await onSend(message, subjectArea);
    } catch {
      // Parent handles request errors.
    }
  };

  const handleKeyDown = async (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      await handleSend();
    }
  };

  return (
    <Box
      sx={{
        width: "100%",
        display: "flex",
        justifyContent: "center",
        flexDirection: "column",
        alignItems: "center",
        mt: 0,
        mb: isConversationStarted ? 0 : 2,
      }}
    >
      <Box
        sx={{
          width: "100%",
          display: "flex",
          gap: 1,
          px: 1,
          alignItems: "flex-end",
        }}
      >
        {/* Main input container */}
        <Box
          sx={{
            flex: 1,
            px: 1,
            pt: 0.2,
            pb: 0.2,
            borderRadius: "18px",
            background: isDark ? "#343434" : "#fffdfa",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "#e6dfd4"}`,
            boxShadow: isDark
              ? "0 10px 24px rgba(0, 0, 0, 0.18)"
              : "0 10px 24px rgba(18, 53, 98, 0.06)",
            transition: "all 0.3s ease",
            "&:focus-within": {
              border: `1px solid ${isDark ? "rgba(255,255,255,0.12)" : "#d6cbbb"}`,
            },
          }}
        >
          <Box
            component="textarea"
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about your data..."
            sx={{
              width: "100%",
              minHeight: 42,
              maxHeight: 200,
              resize: "none",
              background: "transparent",
              border: "none",
              outline: "none",
              color: isDark ? "#f5f7fa" : "#16385d",
              fontSize: 15,
              lineHeight: 1.5,
              padding: "10px 12px 6px",
              boxSizing: "border-box",
              fontFamily: "inherit",
              overflow: "hidden",
              overflowWrap: "break-word",
              wordWrap: "break-word",
              "&::placeholder": {
                color: isDark ? "#8b93a0" : "#6f83a0",
                opacity: 1,
              },
            }}
          />

          <Box
            sx={{
              mt: 0.05,
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <IconButton
              onClick={handleSend}
              disabled={isSending || !value.trim()}
              sx={{
                width: 28,
                height: 28,
                background: value.trim()
                  ? isDark
                    ? "#5a5a5a"
                    : "#d9dce2"
                  : isDark
                    ? "rgba(255,255,255,0.14)"
                    : "#ece9e4",
                "&:hover": {
                  background: value.trim()
                    ? isDark
                      ? "#6a6a6a"
                      : "#cfd4dd"
                    : isDark
                      ? "rgba(255,255,255,0.18)"
                      : "#e2ddd6",
                },
                "&.Mui-disabled": {
                  background: isDark ? "rgba(255,255,255,0.14)" : "#ece9e4",
                },
              }}
            >
              <SendIcon
                sx={{
                  color: value.trim()
                    ? isDark
                      ? "#d8d8d8"
                      : "#77808c"
                    : isDark
                      ? "#9da3aa"
                      : "#adb4be",
                  fontSize: 14,
                }}
              />
            </IconButton>
          </Box>
        </Box>

        {/* Subject Area Dropdown - Right side */}
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <Select
            value={subjectArea || ""}
            onChange={(e) => setSubjectArea(e.target.value || null)}
            disabled={loadingSubjectAreas}
            displayEmpty
            sx={{
              background: isDark ? "#343434" : "#fffdfa",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "#e6dfd4"}`,
              borderRadius: "8px",
              color: isDark ? "#f5f7fa" : "#16385d",
              height: "42px",
              fontSize: "13px",
              "& .MuiOutlinedInput-notchedOutline": {
                border: "none",
              },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                border: "none",
              },
              "& .MuiSvgIcon-root": {
                color: isDark ? "#f5f7fa" : "#16385d",
              },
            }}
          >
            <MenuItem value="">
              <em>None</em>
            </MenuItem>
            {subjectAreas.map((area) => (
              <MenuItem key={area} value={area}>
                {area}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <Typography
        sx={{
          width: "100%",
          mt: 0.25,
          pl: 2,
          color: isDark ? "#8fb0dd" : "#55749d",
          fontSize: 11,
        }}
      >
        Enter to send, Shift+Enter for a new line
      </Typography>
    </Box>
  );
}
