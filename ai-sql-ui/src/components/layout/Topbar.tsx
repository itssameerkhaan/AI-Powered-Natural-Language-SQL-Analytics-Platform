import { AppBar, Toolbar, Typography, Button, Box, IconButton } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useThemeMode } from "../../context/ThemeModeContext";

export default function Topbar() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const { toggleMode } = useThemeMode();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          background: isDark ? "#1f1f1f" : "rgba(251, 249, 245, 0.92)",
          borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4"}`,
          boxShadow: "none",
          backdropFilter: "blur(10px)",
        }}
      >
        <Toolbar sx={{ px: { xs: 2, md: 3 }, minHeight: "64px !important" }}>
          <Box
            sx={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Box display="flex" alignItems="center" gap={1.5}>
              <Box
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: 2,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <AutoAwesomeOutlinedIcon sx={{ color: isDark ? "#ececec" : "#123562", fontSize: 18 }} />
              </Box>
              <Box>
                <Typography
                  sx={{ fontWeight: 700, color: isDark ? "#ececec" : "#123562", lineHeight: 1.1 }}
                >
                  QueryAI
                </Typography>
              </Box>
            </Box>

            <Box display="flex" alignItems="center" gap={1}>
              <IconButton
                onClick={toggleMode}
                sx={{
                  color: isDark ? "#f3f4f6" : "#123562",
                  background: isDark ? "rgba(255,255,255,0.06)" : "transparent",
                  border: `1px solid ${isDark ? "rgba(255,255,255,0.04)" : "#e6dfd4"}`,
                }}
              >
                {isDark ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
              </IconButton>

              <Button
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{
                  color: isDark ? "#b9c3d1" : "#4b6b95",
                  px: 1.2,
                  "&:hover": {
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(18,53,98,0.04)",
                  },
                }}
              >
                Logout
              </Button>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>
    </>
  );
}
