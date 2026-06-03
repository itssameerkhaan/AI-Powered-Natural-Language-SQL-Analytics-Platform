import { useEffect, useMemo, useState, type MouseEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SearchIcon from "@mui/icons-material/Search";
import ViewListIcon from "@mui/icons-material/ViewList";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import CloseIcon from "@mui/icons-material/Close";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useNavigate } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import {
  createPrompt,
  deletePrompt,
  getAllPrompts,
  getPromptById,
  updatePrompt,
  type PromptStoreItem,
} from "../api/promptApi";

type FormState = {
  ai_key: string;
  prompt: string;
  description: string;
  is_active: boolean;
  version: number;
};

const EMPTY_FORM: FormState = {
  ai_key: "",
  prompt: "",
  description: "",
  is_active: true,
  version: 1,
};

export default function PromptBuilder() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [prompts, setPrompts] = useState<PromptStoreItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [actionsAnchorEl, setActionsAnchorEl] = useState<null | HTMLElement>(null);
  const [mode, setMode] = useState<"create" | "edit" | "view">("create");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const visiblePrompts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return prompts;
    }

    return prompts.filter((item) =>
      [
        item.ai_key,
        item.prompt,
        item.description ?? "",
        String(item.version),
      ].some((value) => value.toLowerCase().includes(term))
    );
  }, [prompts, search]);

  const selectedPrompt = useMemo(
    () => prompts.find((item) => item.id === selectedId) ?? null,
    [prompts, selectedId]
  );

  const dirty = useMemo(() => {
    if (mode === "create") {
      return Boolean(form.ai_key.trim() || form.prompt.trim() || form.description.trim());
    }

    if (!selectedPrompt) {
      return false;
    }

    return (
      form.ai_key !== selectedPrompt.ai_key ||
      form.prompt !== selectedPrompt.prompt ||
      (form.description || "") !== (selectedPrompt.description || "") ||
      form.is_active !== selectedPrompt.is_active ||
      Number(form.version) !== Number(selectedPrompt.version)
    );
  }, [form, mode, selectedPrompt]);

  const loadPrompts = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getAllPrompts();
      setPrompts(data);
      if (!selectedId && data.length > 0) {
        setSelectedId(data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load prompts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrompts();
  }, []);

  const openPrompt = async (id: number, nextMode: "edit" | "view" = "edit") => {
    setLoadingPrompt(true);
    setError("");
    setSuccess("");
    setMode(nextMode);
    setSelectedId(id);

    try {
      const item = await getPromptById(id);
      setForm({
        ai_key: item.ai_key,
        prompt: item.prompt,
        description: item.description ?? "",
        is_active: item.is_active,
        version: item.version,
      });
      setDialogOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open prompt.");
    } finally {
      setLoadingPrompt(false);
    }
  };

  const switchToEdit = async () => {
    if (!selectedId) {
      return;
    }

    if (mode === "edit") {
      return;
    }

    setLoadingPrompt(true);
    setError("");

    try {
      const item = await getPromptById(selectedId);
      setForm({
        ai_key: item.ai_key,
        prompt: item.prompt,
        description: item.description ?? "",
        is_active: item.is_active,
        version: item.version,
      });
      setMode("edit");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to switch to edit mode.");
    } finally {
      setLoadingPrompt(false);
    }
  };

  const startCreate = () => {
    setMode("create");
    setSelectedId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
    setError("");
    setSuccess("");
  };

  const handleSave = async () => {
    if (!dialogOpen) {
      return;
    }

    if (!form.ai_key.trim() || !form.prompt.trim()) {
      setError("Ai Key and Ai Prompt are required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (mode === "create") {
        const created = await createPrompt({
          ai_key: form.ai_key,
          prompt: form.prompt,
          description: form.description || undefined,
          is_active: form.is_active,
          version: form.version,
        });
        setPrompts((current) => [created, ...current]);
        setSelectedId(created.id);
        setSuccess("Prompt created successfully.");
      } else if (selectedId) {
        const updated = await updatePrompt(selectedId, {
          ai_key: form.ai_key,
          prompt: form.prompt,
          description: form.description,
          is_active: form.is_active,
          version: form.version,
        });
        setPrompts((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        setSuccess("Prompt updated successfully.");
      }

      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save prompt.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (idToDelete = selectedId) => {
    if (!idToDelete) {
      return;
    }

    const deleteLabel = prompts.find((item) => item.id === idToDelete)?.ai_key ?? "this prompt";
    const confirmDelete = window.confirm(`Delete ${deleteLabel}?`);
    if (!confirmDelete) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await deletePrompt(idToDelete);
      setPrompts((current) => current.filter((item) => item.id !== idToDelete));

      if (selectedId === idToDelete) {
        setSelectedId(null);
        setMode("create");
        setForm(EMPTY_FORM);
      }

      setSuccess("Prompt deleted successfully.");
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete prompt.");
    } finally {
      setSaving(false);
    }
  };

  const handleActionsOpen = (event: MouseEvent<HTMLElement>) => {
    setActionsAnchorEl(event.currentTarget);
  };

  const handleActionsClose = () => {
    setActionsAnchorEl(null);
  };

  const toggleSelection = (id: number) => {
    setSelectedId(id);
  };

  const pageBackground = isDark ? "#292929" : "#fffdfa";
  const surface = isDark ? "#2f2f2f" : "rgba(255,255,255,0.86)";
  const border = isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4";
  const text = isDark ? "#f4f8ff" : "#123562";
  const muted = isDark ? "#8ea0c4" : "#6d7f96";

  return (
    <MainLayout>
      <Box
        sx={{
          height: "100%",
          overflowY: "auto",
          background: pageBackground,
          color: text,
          p: { xs: 2, md: 3.5 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            mb: 2,
            p: 2,
            borderRadius: 3,
            background: surface,
            border: `1px solid ${border}`,
            boxShadow: isDark ? "none" : "0 20px 60px rgba(15,23,42,0.08)",
          }}
        >
          <Box display="flex" alignItems="center" gap={1.25} flexWrap="wrap">
            <IconButton onClick={() => navigate("/dashboard", { state: { openSettings: true } })}>
              <ArrowBackIcon sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
            </IconButton>
            <EditOutlinedIcon sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
            <Box>
              <Typography variant="h5" fontWeight={800} sx={{ color: text, lineHeight: 1.15 }}>
                Manage Prompt
              </Typography>
              <Typography sx={{ color: muted, fontSize: "0.92rem" }}>
                Select a row to view or edit its prompt.
              </Typography>
            </Box>
          </Box>

          <Box display="flex" gap={1.25} flexWrap="wrap" mt={2} alignItems="center" sx={{ overflowX: "auto" }}>
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search: All Text Columns"
              size="small"
              sx={{
                minWidth: 260,
                width: { xs: "100%", md: 320 },
                "& .MuiOutlinedInput-root": {
                  color: text,
                  borderRadius: 2,
                  background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                  "& fieldset": { borderColor: border },
                },
              }}
              InputProps={{
                startAdornment: <SearchIcon sx={{ color: muted, mr: 1 }} />,
              }}
            />
            <Button onClick={() => void loadPrompts()} variant="text" sx={{ color: text, fontWeight: 700, minWidth: 54 }}>
              Go
            </Button>
            <Button onClick={startCreate} variant="text" sx={{ color: text, fontWeight: 700 }}>
              Add Row
            </Button>
          </Box>
        </Paper>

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

        <Paper
          elevation={0}
          sx={{
            background: surface,
            border: `1px solid ${border}`,
            borderRadius: 3,
            boxShadow: isDark ? "none" : "0 20px 60px rgba(15,23,42,0.08)",
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "280px 1fr 120px",
              px: 2,
              py: 1.2,
              alignItems: "center",
              borderBottom: `1px solid ${border}`,
              color: muted,
              fontSize: "0.78rem",
              fontWeight: 800,
              textTransform: "uppercase",
              gap: 2,
            }}
          >
            <Box>Ai Key</Box>
            <Box sx={{ textAlign: "center" }}>Ai Prompt</Box>
            <Box sx={{ textAlign: "center" }}>Actions</Box>
          </Box>

          {loading ? (
            <Box display="flex" justifyContent="center" py={5}>
              <CircularProgress sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
            </Box>
          ) : null}

          {!loading &&
            visiblePrompts.map((item, index) => {
              const selected = selectedId === item.id;

              return (
                <Box
                  key={item.id}
                  onClick={() => toggleSelection(item.id)}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "280px 1fr 120px",
                    px: 2,
                    py: 1.2,
                    alignItems: "center",
                    borderBottom: `1px solid ${border}`,
                    background: selected
                      ? isDark
                        ? "rgba(255,255,255,0.05)"
                        : "rgba(18,53,98,0.05)"
                      : index % 2 === 0
                        ? "transparent"
                        : isDark
                          ? "rgba(255,255,255,0.015)"
                          : "rgba(18,53,98,0.015)",
                    cursor: "pointer",
                    gap: 2,
                    "&:hover": {
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)",
                    },
                  }}
                >
                  <Box
                    sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontWeight: 700,
                      color: text,
                      cursor: "pointer",
                      minWidth: 0,
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      void openPrompt(item.id, "view");
                    }}
                  >
                    {item.ai_key}
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      overflow: "hidden",
                      fontWeight: 500,
                      color: text,
                      cursor: "pointer",
                      minWidth: 0,
                      px: 1,
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      void openPrompt(item.id, "view");
                    }}
                  >
                    <Box
                      sx={{
                        display: "-webkit-box",
                        WebkitLineClamp: 1,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.prompt}
                    </Box>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "center" }}>
                    <Button
                      size="small"
                      startIcon={<VisibilityOutlinedIcon />}
                      onClick={(event) => {
                        event.stopPropagation();
                        void openPrompt(item.id, "view");
                      }}
                      sx={{ color: isDark ? "#9fd2ff" : "#55749d" }}
                    >
                      View
                    </Button>
                  </Box>
                </Box>
              );
            })}

          {!loading && visiblePrompts.length === 0 ? (
            <Box sx={{ py: 5, textAlign: "center", color: muted }}>
              No prompts found.
            </Box>
          ) : null}
        </Paper>

        <Menu
          anchorEl={actionsAnchorEl}
          open={Boolean(actionsAnchorEl)}
          onClose={handleActionsClose}
          PaperProps={{
            sx: {
              background: isDark ? "#2a2a2a" : "#fffdfa",
              color: isDark ? "#ececec" : "#123562",
              border: `1px solid ${border}`,
            },
          }}
        >
          <MenuItem
            onClick={() => {
              handleActionsClose();
              void loadPrompts();
            }}
          >
            Refresh List
          </MenuItem>
          <MenuItem
            onClick={() => {
              handleActionsClose();
              startCreate();
            }}
          >
            Add New Row
          </MenuItem>
          <MenuItem
            onClick={() => {
              handleActionsClose();
              if (selectedId) {
                void openPrompt(selectedId, "edit");
              }
            }}
            disabled={!selectedId}
          >
            Edit Selected
          </MenuItem>
          <MenuItem
            onClick={() => {
              handleActionsClose();
              if (selectedId) {
                void openPrompt(selectedId, "view");
              }
            }}
            disabled={!selectedId}
          >
            View Selected
          </MenuItem>
          <MenuItem
            onClick={() => {
              handleActionsClose();
              if (selectedId) {
                void handleDelete(selectedId);
              }
            }}
            disabled={!selectedId}
            sx={{ color: "#d46a6a" }}
          >
            Delete Selected
          </MenuItem>
        </Menu>

        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          fullWidth
          maxWidth="md"
          PaperProps={{
            sx: {
              background: isDark ? "#222222" : "#fffdfa",
              color: text,
              borderRadius: 3,
              border: `1px solid ${border}`,
            },
          }}
        >
          <DialogTitle sx={{ pb: 1.25 }}>
            <Box display="flex" alignItems="center" gap={1}>
              <ViewListIcon sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
              <Box>
                <Typography fontWeight={800}>
                  {mode === "create" ? "Add Row" : mode === "view" ? `View Prompt` : `Edit Prompt`}
                </Typography>
                <Typography sx={{ color: muted, fontSize: "0.85rem" }}>
                  {mode === "create"
                    ? "Create a new prompt entry."
                    : mode === "view"
                      ? "Read the selected prompt entry."
                      : "Update the selected prompt entry."}
                </Typography>
              </Box>
              <IconButton onClick={() => setDialogOpen(false)} sx={{ ml: "auto", color: muted }}>
                <CloseIcon />
              </IconButton>
            </Box>
          </DialogTitle>

          <DialogContent sx={{ pt: 1 }}>
            {loadingPrompt ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
              </Box>
            ) : (
              <Stack spacing={2} mt={0.5}>
                <TextField
                  label="Ai Key"
                  value={form.ai_key}
                  onChange={(e) => setForm((current) => ({ ...current, ai_key: e.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      color: text,
                      borderRadius: 2,
                      background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                    },
                  }}
                />
                <TextField
                  label="Ai Prompt"
                  multiline
                  minRows={8}
                  value={form.prompt}
                  onChange={(e) => setForm((current) => ({ ...current, prompt: e.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      color: text,
                      borderRadius: 2,
                      background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                    },
                  }}
                />
                <TextField
                  label="Description"
                  multiline
                  minRows={8}
                  value={form.description}
                  onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      color: text,
                      borderRadius: 2,
                      background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                    },
                  }}
                />
                <Box display="flex" gap={1.5} flexWrap="wrap">
                  <TextField
                    type="number"
                    label="Version"
                    value={form.version}
                    onChange={(e) =>
                      setForm((current) => ({ ...current, version: Number(e.target.value) || 1 }))
                    }
                    InputProps={{ readOnly: mode === "view" }}
                    sx={{
                      width: 140,
                      "& .MuiOutlinedInput-root": {
                        color: text,
                        borderRadius: 2,
                        background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                      },
                    }}
                  />
                  <Button
                    variant={form.is_active ? "contained" : "outlined"}
                    onClick={() => setForm((current) => ({ ...current, is_active: !current.is_active }))}
                    disabled={mode === "view"}
                    sx={{ borderRadius: 2 }}
                  >
                    {form.is_active ? "Active" : "Inactive"}
                  </Button>
                </Box>
              </Stack>
            )}
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
            <Button
              variant="outlined"
              onClick={() => void switchToEdit()}
              disabled={!selectedId || mode === "edit" || saving || loadingPrompt}
              sx={{ borderRadius: 2 }}
            >
              Edit
            </Button>
            <Button
              variant="outlined"
              startIcon={<DeleteOutlineIcon />}
              onClick={() => void handleDelete()}
              disabled={!selectedId || saving || loadingPrompt}
              sx={{ borderRadius: 2, color: "#d46a6a", borderColor: "rgba(212,106,106,0.35)" }}
            >
              Delete
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => void handleSave()}
              disabled={mode === "view" && !selectedId ? true : ((!dirty && mode !== "create") || saving || loadingPrompt)}
              sx={{ borderRadius: 2 }}
            >
              Save
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
