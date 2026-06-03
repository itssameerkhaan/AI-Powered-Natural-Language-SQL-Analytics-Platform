import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  Typography,
} from "@mui/material";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { useSession } from "../context/SessionContext";
import { addFavourite } from "../api/chatApi";

export default function ChatHistory() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const navigate = useNavigate();
  const {
    sessions,
    loadingSessions,
    refreshSessions,
    setActiveSessionId,
    deleteExistingSession,
  } = useSession();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const open = Boolean(anchorEl);

  useEffect(() => {
    void refreshSessions();
  }, []);

  const handleClick = (event: React.MouseEvent<HTMLElement>, id: number) => {
    setAnchorEl(event.currentTarget);
    setSelectedId(id);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSelectedId(null);
  };

  const handleOpenSession = () => {
    if (!selectedId) return;
    setActiveSessionId(selectedId);
    handleClose();
    navigate("/dashboard");
  };

  const handleDeleteSession = async () => {
    if (!selectedId) return;
    await deleteExistingSession(selectedId);
    handleClose();
  };

  const handleAddFavourite = async () => {
    if (!selectedId) return;

    try {
      await addFavourite(selectedId);
      window.dispatchEvent(new Event("favourites-updated"));
      setSnackbarOpen(true);
      handleClose();
    } catch {
      alert("Unable to add this chat to favourites.");
    }
  };

  return (
    <Box p={4}>
      {/* Header */}
      <Box display="flex" alignItems="center" mb={4}>
        <IconButton onClick={() => navigate("/dashboard")}>
          <ArrowBackIcon sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
        </IconButton>

        <Typography
          variant="h4"
          fontWeight="bold"
          sx={{
            ml: 1,
            color: theme.palette.text.primary,
          }}
        >
          Chat History
        </Typography>
      </Box>

      <List sx={{ p: 0 }}>
        {loadingSessions ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress
              size={22}
              sx={{ color: isDark ? "#8fd3ff" : theme.palette.secondary.main }}
            />
          </Box>
        ) : (
          sessions.map((session) => (
            <ListItemButton
              key={session.session_id}
              onClick={() => {
                setActiveSessionId(session.session_id);
                navigate("/dashboard");
              }}
              sx={{
                mb: 1,
                borderRadius: 4,
                color: theme.palette.text.primary,
                background: isDark ? "rgba(12, 23, 38, 0.68)" : "#ffffff",
                border: `1px solid ${
                  isDark ? "rgba(143,211,255,0.08)" : "#e6dfd4"
                }`,
                display: "flex",
                justifyContent: "space-between",
                "&:hover": {
                  background: isDark ? "rgba(255,255,255,0.05)" : "#f7f2ea",
                },
              }}
            >
              <ListItemText
                primary={session.title}
                secondary={new Date(session.created_at).toLocaleString()}
                primaryTypographyProps={{
                  noWrap: true,
                  fontSize: 18,
                  fontWeight: 600,
                }}
                secondaryTypographyProps={{
                  noWrap: true,
                  sx: { color: theme.palette.text.secondary, mt: 0.5 },
                }}
              />
              <IconButton
                onClick={(event) => handleClick(event, session.session_id)}
                sx={{ color: theme.palette.text.secondary }}
              >
                <MoreVertIcon />
              </IconButton>
            </ListItemButton>
          ))
        )}
      </List>

      {/* Dropdown Menu */}
      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem onClick={handleOpenSession}>Open chat</MenuItem>
        <MenuItem onClick={handleAddFavourite}>Add to Favourite</MenuItem>
        <MenuItem onClick={handleDeleteSession} sx={{ color: "#9fd2ff" }}>
          Delete
        </MenuItem>
      </Menu>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={2200}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity="success"
          sx={{ width: "100%", borderRadius: 3 }}
        >
          Chat added to favourites.
        </Alert>
      </Snackbar>
    </Box>
  );
}
