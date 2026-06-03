import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import LockResetOutlinedIcon from "@mui/icons-material/LockResetOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { AUTH_API_BASE_URL } from "../../api/config";

interface User {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
  date_joined?: string;
}

interface ManageUsersProps {
  open: boolean;
  onClose: () => void;
}

const getAuthHeader = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("access")}`,
});

export default function ManageUsers({ open, onClose }: ManageUsersProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);

  const [editForm, setEditForm] = useState({ username: "", email: "" });
  const [passwordForm, setPasswordForm] = useState({ password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);

  const palette = useMemo(
    () => ({
      text: isDark ? "#ececec" : "#123562",
      secondary: isDark ? "#9da7b3" : "#5f7695",
      border: isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4",
      panel: isDark ? "#2f2f2f" : "#fffdfa",
      muted: isDark ? "#232323" : "#f7f4ee",
      hover: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)",
    }),
    [isDark]
  );

  useEffect(() => {
    if (open) {
      void fetchUsers();
    }
  }, [open]);

    // ── Reset password form jab bhi passwordTarget change ho ─────────────────────
    useEffect(() => {
    if (!passwordTarget) {
      setPasswordForm({ password: "", confirm: "" });
      setShowPassword(false);
    } else {
      // Naya user select hone par bhi reset karo
      setPasswordForm({ password: "", confirm: "" });
      setShowPassword(false);
    }
  }, [passwordTarget]);


  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${AUTH_API_BASE_URL}/admin/users/`, {
        headers: getAuthHeader(),
      });
      if (!res.ok) {
        throw new Error("Only admin can access this endpoint.");
      }
      const data = (await res.json()) as User[];
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load users.");
    } finally {
      setLoading(false);
    }
  };

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  const startEdit = (user: User) => {
    resetMessages();
    setDeleteTarget(null);
    setPasswordTarget(null);
    setEditTarget(user);
    setEditForm({ username: user.username, email: user.email });
  };

  const startPasswordReset = (user: User) => {
    resetMessages();
    setDeleteTarget(null);
    setEditTarget(null);
    setPasswordTarget(user);
    setPasswordForm({ password: "", confirm: "" });
    setShowPassword(false);
  };

  const startDelete = (user: User) => {
    resetMessages();
    setEditTarget(null);
    setPasswordTarget(null);
    setDeleteTarget(user);
  };

  const closePopups = () => {
    setEditTarget(null);
    setDeleteTarget(null);
    setPasswordTarget(null);
  };

  const saveEdit = async () => {
    if (!editTarget) {
      return;
    }

    if (!editForm.username.trim() || !editForm.email.trim()) {
      setError("Username and email are required.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `${AUTH_API_BASE_URL}/admin/users/update/${editTarget.id}/`,
        {
          method: "PUT",
          headers: getAuthHeader(),
          body: JSON.stringify(editForm),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.username?.[0] || data?.email?.[0] || "Update failed.");
      }

      setSuccess("User updated successfully.");
      setEditTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update user.");
    } finally {
      setLoading(false);
    }
  };

  const savePassword = async () => {
    if (!passwordTarget) {
      return;
    }

    if (!passwordForm.password.trim()) {
      setError("Password is required.");
      return;
    }

    if (passwordForm.password !== passwordForm.confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `${AUTH_API_BASE_URL}/admin/users/reset-password/${passwordTarget.id}/`,
        {
          method: "POST",
          headers: getAuthHeader(),
          body: JSON.stringify({ password: passwordForm.password }),
        }
      );

      const data = await res.json();
      if (data?.error || !res.ok) {
        throw new Error(data?.error || "Unable to update password.");
      }

      setSuccess("Password updated successfully.");
      setPasswordTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `${AUTH_API_BASE_URL}/admin/users/delete/${deleteTarget.id}/`,
        {
          method: "DELETE",
          headers: getAuthHeader(),
        }
      );

      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        const message =
          typeof data === "object" && data && "error" in data
            ? String((data as { error?: unknown }).error ?? "Unable to delete user.")
            : "Unable to delete user.";
        throw new Error(message);
      }

      setSuccess("User deleted successfully.");
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete user.");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (value?: string) =>
    value
      ? new Date(value).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "No date";

  const textFieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: "18px",
      background: palette.muted,
      color: palette.text,
      "& fieldset": {
        borderColor: palette.border,
      },
      "&:hover fieldset": {
        borderColor: palette.border,
      },
      "&.Mui-focused fieldset": {
        borderColor: isDark ? "#8fa2b8" : "#9fb5d7",
      },
    },
    "& .MuiInputAdornment-root svg": {
      color: palette.secondary,
    },
  } as const;

  const popupPaperSx = {
    background: palette.panel,
    color: palette.text,
    border: `1px solid ${palette.border}`,
    borderRadius: "28px",
    boxShadow: isDark
      ? "0 28px 80px rgba(0,0,0,0.45)"
      : "0 24px 70px rgba(70, 92, 122, 0.18)",
  } as const;

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { ...popupPaperSx, maxHeight: "88vh" } }}
      >
        <DialogTitle
          sx={{
            px: 3,
            py: 2.5,
            borderBottom: `1px solid ${palette.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box display="flex" alignItems="center" gap={1.25}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2.5,
                display: "grid",
                placeItems: "center",
                background: palette.muted,
                border: `1px solid ${palette.border}`,
              }}
            >
              <AdminPanelSettingsOutlinedIcon sx={{ color: palette.text, fontSize: 20 }} />
            </Box>
            <Box>
              <Typography sx={{ color: palette.text, fontWeight: 800, fontSize: "1.15rem" }}>
                Manage Users
              </Typography>
              <Typography sx={{ color: palette.secondary, fontSize: "0.88rem" }}>
                Review and manage workspace members
              </Typography>
            </Box>
          </Box>

          <IconButton
            onClick={onClose}
            sx={{
              color: palette.secondary,
              border: `1px solid ${palette.border}`,
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 3, py: 2.5 }}>
          {error ? (
            <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2.5, borderRadius: 3 }}>
              {error}
            </Alert>
          ) : null}

          {success ? (
            <Alert
              severity="success"
              onClose={() => setSuccess("")}
              sx={{ mb: 2.5, borderRadius: 3 }}
            >
              {success}
            </Alert>
          ) : null}

          {loading && users.length === 0 ? (
            <Box display="flex" justifyContent="center" py={7}>
              <CircularProgress />
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {users.map((user) => (
                <Box
                  key={user.id}
                  sx={{
                    p: 2,
                    borderRadius: "24px",
                    background: palette.muted,
                    border: `1px solid ${palette.border}`,
                    transition: "background 0.2s ease, transform 0.2s ease",
                    "&:hover": {
                      background: palette.hover,
                      transform: "translateY(-1px)",
                    },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                    }}
                  >
                    <Box display="flex" alignItems="center" gap={1.5} minWidth={0}>
                      <Avatar
                        sx={{
                          width: 46,
                          height: 46,
                          background: user.is_staff
                            ? "linear-gradient(135deg, #a855f7, #7c3aed)"
                            : isDark
                              ? "linear-gradient(135deg, #4b5563, #374151)"
                              : "linear-gradient(135deg, #dbe7fb, #cddcf4)",
                          color: user.is_staff ? "#ffffff" : palette.text,
                          fontWeight: 800,
                        }}
                      >
                        {user.username.charAt(0).toUpperCase()}
                      </Avatar>

                      <Box minWidth={0}>
                        <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                          <Typography sx={{ color: palette.text, fontWeight: 700 }}>
                            {user.username}
                          </Typography>
                          {user.is_staff ? (
                            <Box
                              sx={{
                                px: 1,
                                py: 0.35,
                                borderRadius: 999,
                                background: isDark ? "rgba(168,85,247,0.16)" : "#efe8ff",
                                color: isDark ? "#d8b4fe" : "#7c3aed",
                                fontSize: "0.74rem",
                                fontWeight: 700,
                              }}
                            >
                              Admin
                            </Box>
                          ) : null}
                        </Box>
                        <Typography
                          sx={{
                            color: palette.secondary,
                            fontSize: "0.92rem",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            maxWidth: { xs: "220px", sm: "320px", md: "420px" },
                          }}
                        >
                          {user.email}
                        </Typography>
                        <Typography sx={{ color: palette.secondary, fontSize: "0.8rem", mt: 0.35 }}>
                          Joined {formatDate(user.date_joined)}
                        </Typography>
                      </Box>
                    </Box>

                    {!user.is_staff ? (
                      <Box display="flex" alignItems="center" gap={0.5}>
                        <Tooltip title="Edit user">
                          <IconButton
                            onClick={() => startEdit(user)}
                            sx={{ color: palette.secondary }}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Reset password">
                          <IconButton
                            onClick={() => startPasswordReset(user)}
                            sx={{ color: palette.secondary }}
                          >
                            <LockResetOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete user">
                          <IconButton onClick={() => startDelete(user)} sx={{ color: "#d46a6a" }}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editTarget)}
        onClose={closePopups}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: popupPaperSx }}
      >
        <DialogTitle
          sx={{
            px: 3,
            py: 2.25,
            borderBottom: `1px solid ${palette.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography sx={{ color: palette.text, fontWeight: 800 }}>Edit user</Typography>
          <IconButton onClick={closePopups} sx={{ color: palette.secondary }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 3, py: 3 }}>
          <Stack spacing={2}>
            <TextField
              label="Username"
              value={editForm.username}
              onChange={(e) => setEditForm((current) => ({ ...current, username: e.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonOutlineIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={textFieldSx}
            />
            <TextField
              label="Email"
              value={editForm.email}
              onChange={(e) => setEditForm((current) => ({ ...current, email: e.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <MailOutlineIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={textFieldSx}
            />
            <Box display="flex" gap={1.25} justifyContent="flex-end">
              <Button onClick={closePopups} sx={{ color: palette.secondary }}>
                Cancel
              </Button>
              <Button variant="contained" onClick={saveEdit} disabled={loading}>
                Save changes
              </Button>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>

      <Dialog
        // open={Boolean(passwordTarget)}
         open={!!passwordTarget}
        // onClose={closePopups}
           onClose={() => {
          setPasswordTarget(null);
          // onClose par bhi explicitly reset — guaranteed empty
          setPasswordForm({ password: "", confirm: "" });
          setShowPassword(false);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: popupPaperSx }}
      >
        <DialogTitle
          sx={{
            px: 3,
            py: 2.25,
            borderBottom: `1px solid ${palette.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography sx={{ color: palette.text, fontWeight: 800 }}>Reset password</Typography>
          <IconButton onClick={closePopups} sx={{ color: palette.secondary }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 3, py: 3 }}>
          <Stack spacing={2}>
            <TextField
              label="New password"
              type={showPassword ? "text" : "password"}
              value={passwordForm.password}
              onChange={(e) =>
                setPasswordForm((current) => ({ ...current, password: e.target.value }))
              }
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      edge="end"
                      onClick={() => setShowPassword((current) => !current)}
                      sx={{ color: palette.secondary }}
                    >
                      {showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              sx={textFieldSx}
            />
            <TextField
              label="Confirm password"
              type={showPassword ? "text" : "password"}
              value={passwordForm.confirm}
              onChange={(e) =>
                setPasswordForm((current) => ({ ...current, confirm: e.target.value }))
              }
              sx={textFieldSx}
            />
            <Box display="flex" gap={1.25} justifyContent="flex-end">
              <Button onClick={closePopups} sx={{ color: palette.secondary }}>
                Cancel
              </Button>
              <Button variant="contained" onClick={savePassword} disabled={loading}>
                Update password
              </Button>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={closePopups}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: popupPaperSx }}
      >
        <DialogContent sx={{ px: 3, py: 3 }}>
          <Box display="flex" alignItems="flex-start" gap={1.5}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                background: isDark ? "rgba(239,68,68,0.16)" : "#fff0f0",
                color: "#d46a6a",
                flexShrink: 0,
              }}
            >
              <WarningAmberRoundedIcon />
            </Box>

            <Box>
              <Typography sx={{ color: palette.text, fontWeight: 800, mb: 0.75 }}>
                Delete user?
              </Typography>
              <Typography sx={{ color: palette.secondary, lineHeight: 1.65 }}>
                This will permanently remove{" "}
                <strong>{deleteTarget?.username}</strong> from the workspace.
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ my: 2.5, borderColor: palette.border }} />

          <Box display="flex" gap={1.25} justifyContent="flex-end">
            <Button onClick={closePopups} sx={{ color: palette.secondary }}>
              Cancel
            </Button>
            <Button
              onClick={confirmDelete}
              disabled={loading}
              sx={{
                background: "#d46a6a",
                color: "#ffffff",
                "&:hover": {
                  background: "#c25757",
                },
              }}
            >
              Delete user
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
}
