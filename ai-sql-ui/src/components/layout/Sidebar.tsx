import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import MenuIcon from "@mui/icons-material/Menu";
import AddIcon from "@mui/icons-material/Add";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import StarBorderRoundedIcon from "@mui/icons-material/StarBorderRounded";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import TableChartIcon from "@mui/icons-material/TableChart";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ViewListIcon from "@mui/icons-material/ViewList";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSession } from "../../context/SessionContext";
import { addFavourite, getFavourites, type QueryHistoryItem } from "../../api/chatApi";
import { useAuth } from "../../context/AuthContext";
import ManageUsers from "./ManageUsers";

export default function Sidebar() {
  const MIN_SIDEBAR_WIDTH = 260;
  const MAX_SIDEBAR_WIDTH = 420;

  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    activeSessionId,
    freshSessionId,
    sessions,
    loadingSessions,
    createAndActivateSession,
    setActiveSessionId,
    deleteExistingSession,
  } = useSession();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(MIN_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [openHistory, setOpenHistory] = useState(true);
  const [openFav, setOpenFav] = useState(false);
  const [openSettings, setOpenSettings] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [menuSessionId, setMenuSessionId] = useState<number | null>(null);
  const [favourites, setFavourites] = useState<QueryHistoryItem[]>([]);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const drawerWidth = sidebarOpen ? sidebarWidth : 72;
  const visibleSessions = useMemo(
    () =>
      sessions.filter((session) => {
        const normalizedTitle = session.title.trim().toLowerCase();
        const hasRealTitle =
          normalizedTitle.length > 0 &&
          normalizedTitle !== "new chat" &&
          normalizedTitle !== "new session" &&
          normalizedTitle !== "untitled";

        return session.session_id !== freshSessionId && hasRealTitle;
      }),
    [freshSessionId, sessions]
  );

  useEffect(() => {
    if (!isResizing) {
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const nextWidth = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, event.clientX));
      setSidebarWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  useEffect(() => {
    const loadFavourites = async () => {
      try {
        const items = await getFavourites();
        setFavourites(items);
      } catch {
        setFavourites([]);
      }
    };

    void loadFavourites();

    const handleFavouritesUpdated = () => {
      void loadFavourites();
    };

    window.addEventListener("favourites-updated", handleFavouritesUpdated);

    return () => {
      window.removeEventListener("favourites-updated", handleFavouritesUpdated);
    };
  }, []);

  useEffect(() => {
    const shouldOpenSettings = Boolean((location.state as { openSettings?: boolean } | null)?.openSettings);
    if (shouldOpenSettings) {
      setSidebarOpen(true);
      setOpenSettings(true);
    }
  }, [location.state]);

  const favouriteSessions = useMemo(
    () =>
      favourites.reduce<QueryHistoryItem[]>((acc, item) => {
        if (!acc.some((existing) => existing.session === item.session)) {
          acc.push(item);
        }
        return acc;
      }, []),
    [favourites]
  );

  const toggleSidebar = () => {
    setSidebarOpen((current) => !current);
  };

  const handleCreateSession = async () => {
    try {
      await createAndActivateSession();
      navigate("/dashboard");
    } catch {
      alert("Unable to create a new session. Please login again.");
    }
  };

  const handleSelectSession = (sessionId: number) => {
    setActiveSessionId(sessionId);
    navigate("/dashboard");
  };

  const handleOpenFavouriteSession = (sessionId: number) => {
    setActiveSessionId(sessionId);
    navigate("/dashboard");
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, sessionId: number) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setMenuSessionId(sessionId);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
    setMenuSessionId(null);
  };

  const handleDeleteSession = async () => {
    if (!menuSessionId) {
      return;
    }

    try {
      await deleteExistingSession(menuSessionId);
      handleMenuClose();
      navigate("/dashboard");
    } catch {
      alert("Unable to delete session right now.");
    }
  };

  const handleAddFavourite = async () => {
    if (!menuSessionId) {
      return;
    }

    try {
      await addFavourite(menuSessionId);
      window.dispatchEvent(new Event("favourites-updated"));
      setSnackbarOpen(true);
      handleMenuClose();
    } catch {
      alert("Unable to add this chat to favourites.");
    }
  };

  return (
    <>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            transition: "width 0.3s ease",
            overflowX: "hidden",
            background: isDark ? "#1d1d1d" : "#f6f3ee",
            borderRight: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4"}`,
            display: "flex",
            flexDirection: "column",
            boxShadow: "none",
          },
        }}
      >
        <Box
          display="flex"
          justifyContent={sidebarOpen ? "space-between" : "center"}
          alignItems="center"
          px={1.5}
          py={1.5}
          sx={{
            borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4"}`,
          }}
        >
          {sidebarOpen ? (
            <Typography sx={{ color: isDark ? "#ffffff" : "#123562", fontWeight: 700, fontSize: 15 }}>
              QueryAI
            </Typography>
          ) : null}
          <IconButton onClick={toggleSidebar}>
            <MenuIcon sx={{ color: isDark ? "#8ea0b8" : "#55749d" }} />
          </IconButton>
        </Box>

        {sidebarOpen ? (
          <Box px={1.5} pt={1.5} pb={1}>
            <Button
              fullWidth
              variant="contained"
              onClick={handleCreateSession}
              startIcon={<AddIcon />}
              sx={{
                justifyContent: "flex-start",
                py: 1.15,
                px: 1.5,
                color: isDark ? "#ffffff" : "#123562",
                background: "transparent",
                border: "none",
                boxShadow: "none",
                "&:hover": {
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.05)",
                  boxShadow: "none",
                },
              }}
            >
              New chat
            </Button>
          </Box>
        ) : null}

        <List sx={{ px: 1, py: 1, overflowY: "auto", flex: 1 }}>
          {sidebarOpen && activeSessionId ? (
            <Box px={0.5} pb={1.25}>
              <Typography
                variant="body2"
                sx={{
                  color: isDark ? "#8ea0b8" : "#6d7f96",
                  fontWeight: 600,
                  px: 1,
                  fontSize: 11,
                }}
              >
                Recents
              </Typography>
            </Box>
          ) : null}

          {sidebarOpen ? (
            <Box px={0.5} pb={1.5}>
              {loadingSessions ? (
                <Box display="flex" justifyContent="center" py={2}>
                  <CircularProgress size={18} sx={{ color: isDark ? "#8ea0b8" : "#55749d" }} />
                </Box>
              ) : (
                visibleSessions
                  .filter((session) => session.session_id === activeSessionId)
                  .map((session) => (
                    <ListItemButton
                      key={session.session_id}
                      onClick={() => handleSelectSession(session.session_id)}
                      sx={{
                        alignItems: "flex-start",
                        mb: 0.75,
                        borderRadius: 6,
                        color: isDark ? "#f3f4f6" : "#123562",
                        background: isDark ? "#243041" : "rgba(18,53,98,0.08)",
                        border: "none",
                        position: "relative",
                        "&:hover": {
                          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.08)",
                        },
                        "&::before": {
                          content: '""',
                          position: "absolute",
                          left: 0,
                          top: 10,
                          bottom: 10,
                          width: 3,
                          borderRadius: 999,
                          background: "#76a7ff",
                        },
                      }}
                    >
                      <ChatBubbleOutlineIcon
                        sx={{ mt: 0.2, mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 18 }}
                      />
                      <ListItemText
                        primary={session.title}
                        primaryTypographyProps={{
                          noWrap: true,
                          fontSize: 13,
                          fontWeight: 700,
                          lineHeight: 1.4,
                        }}
                      />
                      <IconButton
                        size="small"
                        onClick={(event) => handleMenuOpen(event, session.session_id)}
                        sx={{ color: isDark ? "#8ea0b8" : "#55749d" }}
                      >
                        <MoreHorizIcon fontSize="small" />
                      </IconButton>
                    </ListItemButton>
                  ))
              )}
            </Box>
          ) : null}

          <ListItemButton
            onClick={() => setOpenHistory((current) => !current)}
            sx={{
              borderRadius: 3,
              color: isDark ? "#ffffff" : "#123562",
              "&:hover": {
                background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.04)",
              },
            }}
          >
            <ListItemText primary={sidebarOpen ? "Chat History" : ""} />
            {sidebarOpen && (openHistory ? <ExpandLess /> : <ExpandMore />)}
          </ListItemButton>

          <Collapse in={openHistory} timeout={300}>
            <List component="div" disablePadding sx={{ px: 1, pb: 1 }}>
              {loadingSessions ? (
                <Box display="flex" justifyContent="center" py={1.5}>
                  <CircularProgress size={16} sx={{ color: isDark ? "#8ea0b8" : "#55749d" }} />
                </Box>
              ) : (
                visibleSessions.map((session) => (
                  <ListItemButton
                    key={`history-${session.session_id}`}
                    onClick={() => handleSelectSession(session.session_id)}
                    sx={{
                      pl: 2,
                      pr: 1,
                      mb: 0.5,
                      borderRadius: 6,
                      color: isDark ? "#f3f4f6" : "#123562",
                      background:
                        session.session_id === activeSessionId
                          ? (isDark ? "#243041" : "rgba(18,53,98,0.05)")
                          : "transparent",
                      position: "relative",
                      "&:hover": {
                        background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.04)",
                      },
                      "&::before": session.session_id === activeSessionId
                        ? {
                            content: '""',
                            position: "absolute",
                            left: 0,
                            top: 10,
                            bottom: 10,
                            width: 3,
                            borderRadius: 999,
                            background: "#76a7ff",
                          }
                        : {},
                    }}
                  >
                    <ChatBubbleOutlineIcon sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }} />
                    <ListItemText
                      primary={session.title}
                      primaryTypographyProps={{
                        noWrap: true,
                        fontSize: 13,
                        fontWeight: session.session_id === activeSessionId ? 700 : 600,
                        lineHeight: 1.4,
                      }}
                    />
                    <IconButton
                      size="small"
                      onClick={(event) => handleMenuOpen(event, session.session_id)}
                      sx={{ color: isDark ? "#8ea0b8" : "#55749d" }}
                    >
                      <MoreHorizIcon fontSize="small" />
                    </IconButton>
                  </ListItemButton>
                ))
              )}
            </List>
          </Collapse>

          <ListItemButton
            onClick={() => setOpenFav((current) => !current)}
            sx={{
              borderRadius: 3,
              color: isDark ? "#ffffff" : "#123562",
              "&:hover": {
                background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.04)",
              },
            }}
          >
            <ListItemText primary={sidebarOpen ? "Favourites" : ""} />
            {sidebarOpen && (openFav ? <ExpandLess /> : <ExpandMore />)}
          </ListItemButton>

          <Collapse in={openFav} timeout={300}>
            <List component="div" disablePadding>
              <ListItemButton
                sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                onClick={() => navigate("/favourites")}
              >
                <StarBorderRoundedIcon sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }} />
                <ListItemText primary={sidebarOpen ? "Saved Queries" : ""} />
              </ListItemButton>

              {sidebarOpen &&
                favouriteSessions.slice(0, 5).map((item) => (
                  <ListItemButton
                    key={`favourite-session-${item.session}`}
                    sx={{ pl: 5, pr: 2, py: 0.75, borderRadius: 3 }}
                    onClick={() => handleOpenFavouriteSession(item.session)}
                  >
                    <ListItemText
                      primary={item.natural_query}
                      primaryTypographyProps={{
                        noWrap: true,
                        fontSize: 13,
                        color: isDark ? "#8ea0b8" : "#6c7d94",
                      }}
                    />
                  </ListItemButton>
                ))}
            </List>
          </Collapse>

          {user?.role === "ADMIN" ? (
            <>
              <ListItemButton
                onClick={() => setOpenSettings((current) => !current)}
                sx={{
                  borderRadius: 3,
                  color: isDark ? "#ffffff" : "#123562",
                  "&:hover": {
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.04)",
                  },
                }}
              >
                <SettingsOutlinedIcon
                  sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                />
                <ListItemText primary={sidebarOpen ? "Settings" : ""} />
                {sidebarOpen && (openSettings ? <ExpandLess /> : <ExpandMore />)}
              </ListItemButton>

              <Collapse in={openSettings} timeout={300}>
                <List component="div" disablePadding>
                  <ListItemButton
                    sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                    onClick={() => setManageOpen(true)}
                  >
                    <ManageAccountsIcon
                      sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                    />
                    <ListItemText primary={sidebarOpen ? "Manage Users" : ""} />
                  </ListItemButton>

                  <ListItemButton
                    sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                    onClick={() => navigate("/admin/activity")}
                  >
                    <TableChartIcon
                      sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                    />
                    <ListItemText primary={sidebarOpen ? "User Activity Dashboard" : ""} />
                  </ListItemButton>

                  <ListItemButton
                    sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                    onClick={() => navigate("/admin/prompts")}
                  >
                    <EditNoteOutlinedIcon
                      sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                    />
                    <ListItemText primary={sidebarOpen ? "Manage Prompt" : ""} />
                  </ListItemButton>

                  <ListItemButton
                    sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                    onClick={() => navigate("/admin/metadata")}
                  >
                    <TableChartIcon
                      sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                    />
                    <ListItemText primary={sidebarOpen ? "Manage AI Metadata" : ""} />
                  </ListItemButton>

                   <ListItemButton
                    sx={{ pl: 2.5, borderRadius: 3, color: isDark ? "#ffffff" : "#123562" }}
                    onClick={() => navigate("/admin/subject-area")}
                  >
                    <ViewListIcon
                      sx={{ mr: 1.25, color: isDark ? "#8ea0b8" : "#55749d", fontSize: 17 }}
                    />
                    <ListItemText primary={sidebarOpen ? "Manage Subject Area" : ""} />
                  </ListItemButton>

                </List>
              </Collapse>
            </>
          ) : null}
        </List>

        {sidebarOpen ? (
          <Box
            sx={{
              p: 1.5,
              borderTop: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4"}`,
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.25,
                p: 1,
                borderRadius: 999,
                background: isDark ? "#252525" : "#f1efea",
                border: isDark ? "1px solid rgba(255,255,255,0.06)" : "none",
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  background: "linear-gradient(135deg, #a855f7, #7c3aed)",
                  color: "#ffffff",
                  fontWeight: 700,
                }}
              >
                {(user?.username?.[0] ?? "Q").toUpperCase()}
              </Box>
              <Stack spacing={0.1} sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    color: isDark ? "#ffffff" : "#123562",
                    fontSize: 14,
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {user?.username ?? "QueryAI"}
                </Typography>
              </Stack>
            </Box>
          </Box>
        ) : null}

        <Menu
          anchorEl={menuAnchorEl}
          open={Boolean(menuAnchorEl)}
          onClose={handleMenuClose}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          PaperProps={{
            sx: {
              background: isDark ? "#2a2a2a" : "#fffdfa",
              color: isDark ? "#ececec" : "#123562",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4"}`,
            },
          }}
        >
          <MenuItem onClick={handleAddFavourite}>Add to Favourite</MenuItem>
          <MenuItem onClick={handleDeleteSession} sx={{ color: "#a25252", minWidth: 140 }}>
            Delete session
          </MenuItem>
        </Menu>

        {sidebarOpen ? (
          <Box
            onMouseDown={() => setIsResizing(true)}
            sx={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 10,
              height: "100%",
              cursor: "col-resize",
              zIndex: 1300,
              "&::after": {
                content: '""',
                position: "absolute",
                top: 0,
                right: 4,
                width: 2,
                height: "100%",
                background: isResizing
                  ? isDark
                    ? "rgba(255,255,255,0.18)"
                    : "rgba(18,53,98,0.18)"
                  : isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(18,53,98,0.08)",
              },
            }}
          />
        ) : null}
      </Drawer>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={2200}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setSnackbarOpen(false)} severity="success" sx={{ width: "100%" }}>
          Chat added to favourites.
        </Alert>
      </Snackbar>

      <ManageUsers open={manageOpen} onClose={() => setManageOpen(false)} />
    </>
  );
}
