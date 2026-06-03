import {
  Alert,
  Box,
  Button,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import PersonAddAltRoundedIcon from "@mui/icons-material/PersonAddAltRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { registerUser } from "../api/authApi";

const fieldInputSx = {
  height: 58,
  borderRadius: "18px",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: "0.98rem",
  fontWeight: 500,
  "& fieldset": {
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  "&:hover fieldset": {
    borderColor: "rgba(96, 165, 250, 0.6)",
  },
  "&.Mui-focused fieldset": {
    borderColor: "#60a5fa",
    boxShadow: "0 0 0 4px rgba(96,165,250,0.14)",
  },
};

export default function Register() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleRegister = async () => {
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setSuccess("");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      await registerUser(username, email, password);
      setSuccess("Account created successfully. You can sign in now.");
      setTimeout(() => navigate("/"), 1200);
    } catch (err: any) {
      const data = err?.response?.data;

      if (typeof data === "object" && data !== null) {
        const firstMessage = Object.values(data)
          .flat()
          .find((value) => typeof value === "string");

        setError(
          typeof firstMessage === "string"
            ? firstMessage
            : "Unable to create account."
        );
      } else {
        setError("Unable to create account.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        px: { xs: 2, md: 3 },
        py: { xs: 2.5, md: 3.5 },
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `
          radial-gradient(circle at top left, rgba(112, 159, 255, 0.18), transparent 24%),
          radial-gradient(circle at bottom right, rgba(101, 134, 196, 0.14), transparent 28%),
          linear-gradient(180deg, #f7f7f8 0%, #eef2f6 100%)
        `,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 1020,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.02fr 0.98fr" },
          overflow: "hidden",
          borderRadius: "32px",
          background: "rgba(255,255,255,0.92)",
          border: "1px solid rgba(15, 23, 42, 0.08)",
          boxShadow:
            "0 24px 80px rgba(15,23,42,0.12), 0 2px 10px rgba(15,23,42,0.04)",
          backdropFilter: "blur(18px)",
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: { xs: "auto", md: 680 },
            px: { xs: 3, md: 5 },
            py: { xs: 4, md: 5 },
            background: `
              radial-gradient(circle at top left, rgba(96, 165, 250, 0.18), transparent 24%),
              linear-gradient(180deg, #111827 0%, #172033 100%)
            `,
            color: "#f8fbff",
          }}
        >
          <Box>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 3,
                display: "grid",
                placeItems: "center",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.08)",
                mb: 4,
              }}
            >
              <PersonAddAltRoundedIcon sx={{ color: "#cfe1ff" }} />
            </Box>

            <Typography
              sx={{
                color: "rgba(207,225,255,0.82)",
                fontSize: "0.82rem",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                mb: 2,
              }}
            >
              QueryAI Workspace
            </Typography>

            <Typography
              variant="h3"
              sx={{
                color: "#f8fbff",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                lineHeight: 1.04,
                fontSize: { xs: "2.25rem", md: "3rem" },
                maxWidth: 420,
              }}
            >
              Create your workspace account.
            </Typography>

            <Typography
              sx={{
                mt: 2,
                color: "rgba(226,232,240,0.76)",
                fontSize: "1rem",
                lineHeight: 1.8,
                maxWidth: 430,
              }}
            >
              Sign up to generate SQL, save helpful query threads, and explore
              explanations in the same cleaner workspace.
            </Typography>
          </Box>

          <Box
            sx={{
              mt: { xs: 4, md: 0 },
              display: "grid",
              gap: 1.35,
            }}
          >
            {[
              "Create your own SQL workspace in a few seconds",
              "Keep saved sessions and favourites easy to revisit",
              "Ask questions naturally and review charts beside the answers",
            ].map((item) => (
              <Box
                key={item}
                sx={{
                  px: 1.8,
                  py: 1.4,
                  borderRadius: 3,
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  color: "rgba(241,245,249,0.9)",
                  fontSize: "0.95rem",
                  lineHeight: 1.6,
                }}
              >
                {item}
              </Box>
            ))}
          </Box>
        </Box>

        <Box
          sx={{
            px: { xs: 3, md: 5.5 },
            py: { xs: 4, md: 5 },
            display: "flex",
            alignItems: "center",
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.88), rgba(248,250,252,0.96))",
          }}
        >
          <Box sx={{ width: "100%", maxWidth: 420, mx: "auto" }}>
            <Typography
              sx={{
                color: "#111827",
                fontWeight: 700,
                fontSize: { xs: "1.7rem", md: "1.95rem" },
                letterSpacing: "-0.03em",
              }}
            >
              Create account
            </Typography>

            <Typography
              sx={{
                mt: 1.1,
                color: "#64748b",
                fontSize: "0.98rem",
                lineHeight: 1.7,
              }}
            >
              Fill in your details to start using QueryAI.
            </Typography>

            {error ? (
              <Alert severity="error" sx={{ mt: 3, borderRadius: 3 }}>
                {error}
              </Alert>
            ) : null}

            {success ? (
              <Alert severity="success" sx={{ mt: 3, borderRadius: 3 }}>
                {success}
              </Alert>
            ) : null}

            <Box sx={{ mt: 4, display: "grid", gap: 2.1 }}>
              <Box>
                <Typography
                  sx={{
                    mb: 0.9,
                    color: "#334155",
                    fontSize: "0.93rem",
                    fontWeight: 600,
                    textAlign: "left",
                  }}
                >
                  Username
                </Typography>
                <TextField
                  fullWidth
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Choose a username"
                  variant="outlined"
                  InputProps={{ sx: fieldInputSx }}
                />
              </Box>

              <Box>
                <Typography
                  sx={{
                    mb: 0.9,
                    color: "#334155",
                    fontSize: "0.93rem",
                    fontWeight: 600,
                    textAlign: "left",
                  }}
                >
                  Email
                </Typography>
                <TextField
                  fullWidth
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  variant="outlined"
                  InputProps={{ sx: fieldInputSx }}
                />
              </Box>

              <Box>
                <Typography
                  sx={{
                    mb: 0.9,
                    color: "#334155",
                    fontSize: "0.93rem",
                    fontWeight: 600,
                    textAlign: "left",
                  }}
                >
                  Password
                </Typography>
                <TextField
                  fullWidth
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  variant="outlined"
                  InputProps={{ sx: fieldInputSx }}
                />
              </Box>

              <Box>
                <Typography
                  sx={{
                    mb: 0.9,
                    color: "#334155",
                    fontSize: "0.93rem",
                    fontWeight: 600,
                    textAlign: "left",
                  }}
                >
                  Confirm password
                </Typography>
                <TextField
                  fullWidth
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  variant="outlined"
                  InputProps={{ sx: fieldInputSx }}
                />
              </Box>
            </Box>

            <Button
              fullWidth
              variant="contained"
              onClick={handleRegister}
              disabled={
                loading || !username || !email || !password || !confirmPassword
              }
              endIcon={!loading ? <ArrowForwardRoundedIcon /> : null}
              sx={{
                mt: 3.2,
                height: 58,
                borderRadius: "18px",
                fontWeight: 700,
                fontSize: "0.98rem",
                color: "#f8fbff",
                background: "linear-gradient(135deg, #2563eb, #3b82f6)",
                boxShadow: "0 16px 34px rgba(37,99,235,0.24)",
                textTransform: "none",
                "&:hover": {
                  background: "linear-gradient(135deg, #1d4ed8, #2563eb)",
                },
              }}
            >
              {loading ? "Creating account..." : "Create account"}
            </Button>

            <Button
              fullWidth
              variant="text"
              onClick={() => navigate("/")}
              sx={{
                mt: 2,
                color: "#475569",
                fontWeight: 600,
                fontSize: "0.95rem",
                textTransform: "none",
                "&:hover": {
                  background: "transparent",
                  color: "#0f172a",
                },
              }}
            >
              Back to login
            </Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
