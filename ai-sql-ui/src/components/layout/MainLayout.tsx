import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function MainLayout({ children }: any) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  return (
    <Box
      display="flex"
      sx={{
        height: "100vh",
        overflow: "hidden",
        background: isDark ? "#212121" : "#f8f6f2",
      }}
    >
      <Sidebar />

      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Topbar />

        <Box
          sx={{
            flex: 1,
            overflow: "hidden",
            p: 0,
            position: "relative",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
