import { createTheme, type PaletteMode } from "@mui/material/styles";

export const getAppTheme = (mode: PaletteMode) => {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? "#e8ecef" : "#123562",
      },
      secondary: {
        main: isDark ? "#9aa8ba" : "#55749d",
      },
      background: {
        default: isDark ? "#212121" : "#fffdfa",
        paper: isDark ? "#2f2f2f" : "#fffdfa",
      },
      text: {
        primary: isDark ? "#ececec" : "#123562",
        secondary: isDark ? "#9da7b3" : "#55749d",
      },
    },
    shape: {
      borderRadius: 16,
    },
    typography: {
      fontFamily:
        '"General Sans", "Sohne", "Segoe UI", ui-sans-serif, system-ui, sans-serif',
      h4: {
        fontWeight: 700,
      },
      h3: {
        fontWeight: 700,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            colorScheme: mode,
            backgroundColor: isDark ? "#212121" : "#f8f6f2",
          },
          body: {
            colorScheme: mode,
            background: isDark ? "#212121" : "#f8f6f2",
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            background: isDark ? "#2f2f2f" : "#fffdfa",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4"}`,
            backdropFilter: "blur(10px)",
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            borderRadius: 999,
            fontWeight: 600,
          },
        },
      },
    },
  });
};
