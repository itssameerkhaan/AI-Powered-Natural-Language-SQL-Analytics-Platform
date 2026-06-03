import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Paper,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import { alpha, keyframes } from "@mui/material/styles";
import LockResetRoundedIcon from "@mui/icons-material/LockResetRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { resetPassword, sendOtp, verifyOtp } from "../api/authApi";

const steps = ["Send OTP", "Verify OTP", "Reset Password"];

const revealPulse = keyframes`
  0% {
    transform: scale(0.9);
    opacity: 0.45;
  }
  50% {
    transform: scale(1.18);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.34);
    opacity: 0;
  }
`;

const iconOrbit = keyframes`
  0% {
    transform: rotate(0deg) scale(0.92);
  }
  45% {
    transform: rotate(-10deg) scale(1.08);
  }
  100% {
    transform: rotate(0deg) scale(1);
  }
`;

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
  "&.Mui-disabled": {
    background: "#f8fafc",
  },
};

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSendOtp = async () => {
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      await sendOtp(email);
      setSuccess("OTP sent to your email.");
      setActiveStep(1);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Unable to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      await verifyOtp(email, otp);
      setSuccess("OTP verified successfully.");
      setActiveStep(2);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Invalid OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      setSuccess("");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");
      await resetPassword(email, newPassword);
      setSuccess("Password reset successful. You can sign in now.");
      setTimeout(() => navigate("/"), 1200);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  const passwordAdornment = (
    <InputAdornment position="end" sx={{ mr: 0.35 }}>
      <IconButton
        onClick={() => setShowPassword((current) => !current)}
        onMouseDown={(event) => event.preventDefault()}
        edge="end"
        aria-label={showPassword ? "Hide password" : "Show password"}
        sx={{
          position: "relative",
          width: 40,
          height: 40,
          borderRadius: "14px",
          color: showPassword ? "#2563eb" : "#64748b",
          background: showPassword
            ? "linear-gradient(135deg, rgba(37,99,235,0.16), rgba(59,130,246,0.08))"
            : "rgba(148,163,184,0.08)",
          border: `1px solid ${
            showPassword ? "rgba(37,99,235,0.22)" : "rgba(148,163,184,0.14)"
          }`,
          overflow: "hidden",
          transition:
            "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), background 220ms ease, color 220ms ease, border-color 220ms ease, box-shadow 260ms ease",
          boxShadow: showPassword
            ? "0 10px 24px rgba(37,99,235,0.16)"
            : "inset 0 1px 0 rgba(255,255,255,0.55)",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: -6,
            borderRadius: "18px",
            background: "radial-gradient(circle, rgba(96,165,250,0.3) 0%, rgba(96,165,250,0) 68%)",
            opacity: showPassword ? 1 : 0,
            animation: showPassword ? `${revealPulse} 520ms ease-out` : "none",
            pointerEvents: "none",
          },
          "&::after": {
            content: '""',
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(120deg, rgba(255,255,255,0) 18%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 82%)",
            transform: showPassword ? "translateX(135%)" : "translateX(-135%)",
            transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
            pointerEvents: "none",
          },
          "&:hover": {
            transform: "translateY(-1px) scale(1.03)",
            background: showPassword
              ? "linear-gradient(135deg, rgba(37,99,235,0.2), rgba(59,130,246,0.1))"
              : "rgba(148,163,184,0.12)",
          },
        }}
      >
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            animation: `${iconOrbit} 280ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
        >
          {showPassword ? (
            <VisibilityOffRoundedIcon sx={{ fontSize: 20, filter: "drop-shadow(0 4px 10px rgba(37,99,235,0.22))" }} />
          ) : (
            <VisibilityRoundedIcon sx={{ fontSize: 20 }} />
          )}
        </Box>
      </IconButton>
    </InputAdornment>
  );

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
              <LockResetRoundedIcon sx={{ color: "#cfe1ff" }} />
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
              Reset access without losing momentum.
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
              Verify your email with an OTP and set a new password to get back
              into QueryAI quickly.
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
              "Simple three-step recovery flow",
              "OTP verification keeps reset requests secure",
              "Return to your workspace as soon as your password is updated",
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
              Forgot password
            </Typography>

            <Typography
              sx={{
                mt: 1.1,
                color: "#64748b",
                fontSize: "0.98rem",
                lineHeight: 1.7,
              }}
            >
              Complete the steps below to set a new password.
            </Typography>

            <Stepper
              activeStep={activeStep}
              alternativeLabel
              sx={{
                mt: 3.5,
                mb: 3,
                "& .MuiStepLabel-label": {
                  color: "#64748b !important",
                  fontWeight: 600,
                  fontSize: "0.82rem",
                },
                "& .MuiStepIcon-root": {
                  color: "rgba(148, 163, 184, 0.35)",
                },
                "& .MuiStepIcon-root.Mui-active, & .MuiStepIcon-root.Mui-completed": {
                  color: "#60a5fa",
                },
                "& .MuiStepConnector-line": {
                  borderColor: "rgba(148, 163, 184, 0.28)",
                },
              }}
            >
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {error ? (
              <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
                {error}
              </Alert>
            ) : null}

            {success ? (
              <Alert severity="success" sx={{ mb: 2, borderRadius: 3 }}>
                {success}
              </Alert>
            ) : null}

            <Box sx={{ display: "grid", gap: 2.1 }}>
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  variant="outlined"
                  disabled={activeStep > 0}
                  InputProps={{ sx: fieldInputSx }}
                />
              </Box>

              {activeStep >= 1 ? (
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
                    OTP
                  </Typography>
                  <TextField
                    fullWidth
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter the OTP"
                    variant="outlined"
                    InputProps={{ sx: fieldInputSx }}
                  />
                </Box>
              ) : null}

              {activeStep >= 2 ? (
                <>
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
                      New password
                    </Typography>
                    <TextField
                      fullWidth
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Create a new password"
                      variant="outlined"
                      InputProps={{
                        endAdornment: passwordAdornment,
                        sx: {
                          ...fieldInputSx,
                          transition: "transform 220ms ease, box-shadow 260ms ease",
                          ...(showPassword
                            ? {
                                boxShadow: `0 18px 38px ${alpha("#2563eb", 0.12)}`,
                                "& fieldset": {
                                  borderColor: alpha("#3b82f6", 0.72),
                                },
                              }
                            : {}),
                        },
                      }}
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
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      variant="outlined"
                      InputProps={{
                        endAdornment: passwordAdornment,
                        sx: {
                          ...fieldInputSx,
                          transition: "transform 220ms ease, box-shadow 260ms ease",
                          ...(showPassword
                            ? {
                                boxShadow: `0 18px 38px ${alpha("#2563eb", 0.12)}`,
                                "& fieldset": {
                                  borderColor: alpha("#3b82f6", 0.72),
                                },
                              }
                            : {}),
                        },
                      }}
                    />
                  </Box>
                </>
              ) : null}
            </Box>

            <Button
              fullWidth
              variant="contained"
              disabled={
                loading ||
                (activeStep === 0 && !email) ||
                (activeStep === 1 && !otp) ||
                (activeStep === 2 && (!newPassword || !confirmPassword))
              }
              onClick={
                activeStep === 0
                  ? handleSendOtp
                  : activeStep === 1
                    ? handleVerifyOtp
                    : handleResetPassword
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
              {loading
                ? "Please wait..."
                : activeStep === 0
                  ? "Send OTP"
                  : activeStep === 1
                    ? "Verify OTP"
                    : "Reset password"}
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
