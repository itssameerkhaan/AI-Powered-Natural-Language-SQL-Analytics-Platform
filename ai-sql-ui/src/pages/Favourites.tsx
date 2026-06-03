import {
  Box,
  CircularProgress,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";

import MoreVertIcon from "@mui/icons-material/MoreVert";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useTheme } from "@mui/material/styles";
import { useSession } from "../context/SessionContext";
import { getFavourites } from "../api/chatApi";

interface FavouriteSession {
  id: number;
  sessionId: number;
  question: string;
  timestamp: string;
}

export default function Favourites() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const navigate = useNavigate();
  const { setActiveSessionId } = useSession();

  const [favourites, setFavourites] = useState<FavouriteSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const open = Boolean(anchorEl);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await getFavourites();

        const grouped = data.reduce((acc: FavouriteSession[], item: any) => {
          if (!acc.some((entry) => entry.sessionId === item.session)) {
            acc.push({
              id: item.id,
              sessionId: item.session,
              question: item.natural_query,
              timestamp: item.timestamp,
            });
          }
          return acc;
        }, []);

        setFavourites(grouped);
      } catch (error) {
        console.error("Error fetching favourites:", error);
        setFavourites([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleClick = (
    event: React.MouseEvent<HTMLElement>,
    id: number
  ) => {
    setAnchorEl(event.currentTarget);
    setSelectedId(id);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSelectedId(null);
  };

  const handleOpenFavourite = () => {
    const selected = favourites.find((item) => item.id === selectedId);
    if (!selected) return;

    setActiveSessionId(selected.sessionId);
    handleClose();
    navigate("/dashboard");
  };

  return (
    <Box p={4}>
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
          Favourite Queries
        </Typography>
      </Box>

      <List sx={{ p: 0 }}>
        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress
              size={22}
              sx={{ color: isDark ? "#8fd3ff" : theme.palette.secondary.main }}
            />
          </Box>
        ) : (
          favourites.map((item) => (
            <ListItemButton
              key={item.id}
              onClick={() => {
                setActiveSessionId(item.sessionId);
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
                primary={item.question}
                secondary={new Date(item.timestamp).toLocaleString()}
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
                onClick={(event) => handleClick(event, item.id)}
                sx={{ color: theme.palette.text.secondary }}
              >
                <MoreVertIcon />
              </IconButton>
            </ListItemButton>
          ))
        )}
      </List>

      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem onClick={handleOpenFavourite}>Open chat</MenuItem>
      </Menu>
    </Box>
  );
}
