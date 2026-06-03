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
  InputAdornment,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ViewListIcon from "@mui/icons-material/ViewList";
import SearchIcon from "@mui/icons-material/Search";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CloseIcon from "@mui/icons-material/Close";
import MainLayout from "../components/layout/MainLayout";
import {
  getSubjectAreaEntries,
  getSubjectAreaEntry,
  updateSubjectAreaEntry,
  type SubjectAreaEntry,
} from "../api/subjectAreaApi";
import {
  getAllTables,
  getColumnsByTableId,
  updateColumn,
  type ColumnMetadataItem,
  type TableMetadataItem,
} from "../api/metadataApi";
import { useNavigate } from "react-router-dom";

type FormState = Pick<SubjectAreaEntry, "description" | "kpi" | "questions" | "tables">;

const EMPTY_FORM: FormState = {
  description: "",
  kpi: "",
  questions: "",
  tables: "",
};

export default function ManageSubjectArea() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [entries, setEntries] = useState<SubjectAreaEntry[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingDialog, setLoadingDialog] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [actionsAnchorEl, setActionsAnchorEl] = useState<null | HTMLElement>(null);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [availableTables, setAvailableTables] = useState<TableMetadataItem[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [tablePickerSaving, setTablePickerSaving] = useState(false);
  const [tablePickerEntryId, setTablePickerEntryId] = useState<number | null>(null);
  const [tableSelection, setTableSelection] = useState<string[]>([]);
  const [columnMetadataOpen, setColumnMetadataOpen] = useState(false);
  const [columnMetadataLoading, setColumnMetadataLoading] = useState(false);
  const [columnMetadataSearch, setColumnMetadataSearch] = useState("");
  const [selectedMetadataTable, setSelectedMetadataTable] = useState<TableMetadataItem | null>(null);
  const [selectedMetadataColumns, setSelectedMetadataColumns] = useState<ColumnMetadataItem[]>([]);
  const [commentEditorOpen, setCommentEditorOpen] = useState(false);
  const [editingComment, setEditingComment] = useState("");
  const [editingCommentColumnId, setEditingCommentColumnId] = useState<number | null>(null);
  const [commentSaving, setCommentSaving] = useState(false);

  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedId) ?? null,
    [entries, selectedId]
  );

  const visibleEntries = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return entries;
    }

    return entries.filter((entry) =>
      [entry.subject_area, entry.description, entry.kpi, entry.questions, entry.tables]
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [entries, search]);

  const visibleMetadataColumns = useMemo(() => {
    const term = columnMetadataSearch.trim().toLowerCase();
    if (!term) {
      return selectedMetadataColumns;
    }

    return selectedMetadataColumns.filter((column) =>
      [column.column_name, column.comments].some((value) => value.toLowerCase().includes(term))
    );
  }, [columnMetadataSearch, selectedMetadataColumns]);

  const dirty = useMemo(() => {
    if (!selectedEntry) {
      return false;
    }

    return (
      form.description !== selectedEntry.description ||
      form.kpi !== selectedEntry.kpi ||
      form.questions !== selectedEntry.questions ||
      form.tables !== selectedEntry.tables
    );
  }, [form, selectedEntry]);

  const pageBackground = isDark ? "#292929" : "#fffdfa";
  const surface = isDark ? "#2f2f2f" : "rgba(255,255,255,0.86)";
  const border = isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4";
  const text = isDark ? "#f4f8ff" : "#123562";
  const muted = isDark ? "#8ea0c4" : "#6d7f96";
  const accent = isDark ? "#9fd2ff" : "#55749d";

  const textFieldSx = {
    "& .MuiOutlinedInput-root": {
      color: text,
      borderRadius: 2,
      background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
      "& fieldset": {
        borderColor: border,
      },
      "&:hover fieldset": {
        borderColor: accent,
      },
      "&.Mui-focused fieldset": {
        borderColor: accent,
      },
    },
  } as const;

  const truncate = (value: string, max = 64) => {
    const compact = value.replace(/\s+/g, " ").trim();
    if (!compact) {
      return "-";
    }
    return compact.length > max ? `${compact.slice(0, max)}...` : compact;
  };

  const loadEntries = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getSubjectAreaEntries();
      setEntries(data);
      if (!selectedId && data.length > 0) {
        setSelectedId(data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load subject area rows.");
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableTables = async () => {
    setTablesLoading(true);

    try {
      const data = await getAllTables();
      setAvailableTables(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load metadata tables.");
    } finally {
      setTablesLoading(false);
    }
  };

  useEffect(() => {
    void loadEntries();
    void loadAvailableTables();
  }, []);

  const openEntry = async (entryId: number, nextMode: "view" | "edit") => {
    setLoadingDialog(true);
    setDialogOpen(true);
    setMode(nextMode);
    setSelectedId(entryId);
    setError("");
    setSuccess("");

    try {
      const item = await getSubjectAreaEntry(entryId);
      setForm({
        description: item.description,
        kpi: item.kpi,
        questions: item.questions,
        tables: item.tables,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open subject area row.");
    } finally {
      setLoadingDialog(false);
    }
  };

  const handleSave = async () => {
    if (!selectedId) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updated = await updateSubjectAreaEntry(selectedId, form);
      setEntries((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
      setSuccess(`${updated.subject_area} updated successfully.`);
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save subject area row.");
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

  const openTablePicker = async (entryId: number) => {
    setTablePickerOpen(true);
    setTablePickerEntryId(entryId);
    setTableSelection([]);
    setError("");

    try {
      const item = await getSubjectAreaEntry(entryId);
      const names = item.tables
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);

      setSelectedId(entryId);
      setTableSelection(names);
      setForm((current) => ({ ...current, tables: item.tables }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load subject area tables.");
    }
  };

  const toggleTableSelection = (tableName: string) => {
    setTableSelection((current) =>
      current.includes(tableName) ? current.filter((value) => value !== tableName) : [...current, tableName]
    );
  };

  const handleSaveTableSelection = async () => {
    if (!tablePickerEntryId) {
      return;
    }

    setTablePickerSaving(true);
    setError("");
    setSuccess("");

    try {
      const tablesValue = tableSelection.join(", ");
      const updated = await updateSubjectAreaEntry(tablePickerEntryId, {
        tables: tablesValue,
      });

      setEntries((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
      setForm((current) => ({ ...current, tables: updated.tables }));
      setSuccess(`${updated.subject_area} tables updated successfully.`);
      setTablePickerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save selected tables.");
    } finally {
      setTablePickerSaving(false);
    }
  };

  const openColumnMetadata = async (table: TableMetadataItem) => {
    setSelectedMetadataTable(table);
    setColumnMetadataSearch("");
    setSelectedMetadataColumns([]);
    setColumnMetadataOpen(true);
    setColumnMetadataLoading(true);

    try {
      const detail = await getColumnsByTableId(table.id);
      setSelectedMetadataColumns(detail.columns);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load column metadata.");
    } finally {
      setColumnMetadataLoading(false);
    }
  };

  const handleOpenCommentEditor = (column: ColumnMetadataItem) => {
    setEditingComment(column.comments);
    setEditingCommentColumnId(column.id);
    setCommentEditorOpen(true);
  };

  const handleSaveCommentAndClose = async () => {
    if (editingCommentColumnId === null) return;

    try {
      const currentColumn = selectedMetadataColumns.find(col => col.id === editingCommentColumnId);
      if (!currentColumn) return;

      await updateColumn(editingCommentColumnId, {
        table_id: currentColumn.table_id,
        column_name: currentColumn.column_name,
        column_type: currentColumn.column_type,
        comments: editingComment,
      });

      setSelectedMetadataColumns((current) =>
        current.map((col) =>
          col.id === editingCommentColumnId ? { ...col, comments: editingComment } : col
        )
      );

      setCommentEditorOpen(false);
      setEditingComment("");
      setEditingCommentColumnId(null);
      setSuccess("Comment updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save comment.");
    } finally {
      setCommentSaving(false);
    }
  };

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
              <ArrowBackIcon sx={{ color: accent }} />
            </IconButton>
            <SettingsOutlinedIcon sx={{ color: accent }} />
            <Box>
              <Typography variant="h5" fontWeight={800} sx={{ color: text, lineHeight: 1.15 }}>
                Manage Subject Area
              </Typography>
              <Typography sx={{ color: muted, fontSize: "0.92rem" }}>
                Subject area rows are now stored in the database with description, KPI, questions, and tables.
              </Typography>
            </Box>
          </Box>

          <Box display="flex" gap={1.25} flexWrap="wrap" mt={2} alignItems="center" sx={{ overflowX: "auto" }}>
            <TextField
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search: All Text Columns"
              size="small"
              sx={{
                minWidth: 260,
                width: { xs: "100%", md: 320 },
                ...textFieldSx,
              }}
              InputProps={{
                startAdornment: <SearchIcon sx={{ color: muted, mr: 1 }} />,
              }}
            />
            <Button onClick={() => void loadEntries()} variant="text" sx={{ color: text, fontWeight: 700, minWidth: 54 }}>
              Go
            </Button>
            <Button onClick={handleActionsOpen} variant="text" sx={{ color: text, fontWeight: 700 }}>
              Actions
            </Button>
            <Button
              onClick={() => selectedId && void openEntry(selectedId, "edit")}
              variant="text"
              disabled={!selectedId}
              sx={{ color: text, fontWeight: 700 }}
            >
              Edit
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => selectedId && void openEntry(selectedId, "edit")}
              disabled={!selectedId}
              sx={{ borderRadius: 1.5, minWidth: 74 }}
            >
              Save
            </Button>
            <Button variant="text" disabled sx={{ color: text, fontWeight: 700 }}>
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
              gridTemplateColumns: "40px 40px 1fr 1.4fr 1.2fr 1.2fr 1fr 110px",
              px: 1.5,
              py: 1,
              alignItems: "center",
              borderBottom: `1px solid ${border}`,
              color: muted,
              fontSize: "0.78rem",
              fontWeight: 800,
              textTransform: "uppercase",
            }}
          >
            <Box />
            <Box />
            <Box>Subject Area</Box>
            <Box>Description</Box>
            <Box>KPI</Box>
            <Box>Questions</Box>
            <Box>Tables</Box>
            <Box>Actions</Box>
          </Box>

          {loading ? (
            <Box display="flex" justifyContent="center" py={5}>
              <CircularProgress sx={{ color: accent }} />
            </Box>
          ) : visibleEntries.length > 0 ? (
            visibleEntries.map((entry, index) => {
              const selected = selectedId === entry.id;

              return (
                <Box
                  key={entry.id}
                  onClick={() => setSelectedId(entry.id)}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "40px 40px 1fr 1.4fr 1.2fr 1.2fr 1fr 110px",
                    px: 1.5,
                    py: 1.1,
                    alignItems: "center",
                    borderBottom: `1px solid ${border}`,
                    background: selected
                      ? isDark
                        ? "rgba(159,210,255,0.12)"
                        : "rgba(18,53,98,0.08)"
                      : index % 2 === 0
                        ? "transparent"
                        : isDark
                          ? "rgba(255,255,255,0.015)"
                          : "rgba(18,53,98,0.015)",
                    cursor: "pointer",
                    "&:hover": {
                      background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)",
                    },
                  }}
                >
                  <Box sx={{ display: "flex", justifyContent: "center", color: muted }}>
                    <Checkbox
                      checked={selected}
                      onChange={() => setSelectedId(selected ? null : entry.id)}
                      size="small"
                      sx={{
                        color: muted,
                        p: 0,
                        "&.Mui-checked": {
                          color: accent,
                        },
                      }}
                    />
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "center", color: muted }}>
                    <DragIndicatorIcon fontSize="small" />
                  </Box>
                  <Typography sx={{ color: text, fontWeight: 700, fontSize: "0.92rem" }}>
                    {entry.subject_area}
                  </Typography>
                  <Typography sx={{ color: text, fontSize: "0.9rem" }}>
                    {truncate(entry.description)}
                  </Typography>
                  <Typography sx={{ color: text, fontSize: "0.9rem" }}>
                    {truncate(entry.kpi)}
                  </Typography>
                  <Typography sx={{ color: text, fontSize: "0.9rem" }}>
                    {truncate(entry.questions)}
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<VisibilityOutlinedIcon />}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedId(entry.id);
                      void openTablePicker(entry.id);
                    }}
                    sx={{ justifyContent: "flex-start", color: accent }}
                  >
                    View
                  </Button>
                  <Button
                    size="small"
                    startIcon={<VisibilityOutlinedIcon />}
                    onClick={(event) => {
                      event.stopPropagation();
                      void openEntry(entry.id, "view");
                    }}
                    sx={{ justifyContent: "flex-start", color: accent }}
                  >
                    Define
                  </Button>
                </Box>
              );
            })
          ) : (
            <Box sx={{ py: 5, textAlign: "center", color: muted }}>
              No subject area rows found.
            </Box>
          )}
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
              void loadEntries();
            }}
          >
            Refresh List
          </MenuItem>
          <MenuItem
            onClick={() => {
              handleActionsClose();
              if (selectedId) {
                void openEntry(selectedId, "view");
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
                void openEntry(selectedId, "edit");
              }
            }}
            disabled={!selectedId}
          >
            Edit Selected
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
              <ViewListIcon sx={{ color: accent }} />
              <Box>
                <Typography fontWeight={800}>
                  {mode === "view" ? "View Subject Area" : "Edit Subject Area"}
                </Typography>
                <Typography sx={{ color: muted, fontSize: "0.85rem" }}>
                  {selectedEntry?.subject_area ?? "Subject Area"}
                </Typography>
              </Box>
              <IconButton onClick={() => setDialogOpen(false)} sx={{ ml: "auto", color: muted }}>
                <CloseIcon />
              </IconButton>
            </Box>
          </DialogTitle>

          <DialogContent sx={{ pt: 1 }}>
            {loadingDialog ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress sx={{ color: accent }} />
              </Box>
            ) : (
              <Stack spacing={2} mt={0.5}>
                <TextField
                  label="Subject Area"
                  value={selectedEntry?.subject_area ?? ""}
                  InputProps={{ readOnly: true }}
                  sx={textFieldSx}
                />
                <TextField
                  label="Description"
                  multiline
                  minRows={4}
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={textFieldSx}
                />
                <TextField
                  label="KPI"
                  multiline
                  minRows={4}
                  value={form.kpi}
                  onChange={(event) => setForm((current) => ({ ...current, kpi: event.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={textFieldSx}
                />
                <TextField
                  label="Questions"
                  multiline
                  minRows={4}
                  value={form.questions}
                  onChange={(event) => setForm((current) => ({ ...current, questions: event.target.value }))}
                  InputProps={{ readOnly: mode === "view" }}
                  sx={textFieldSx}
                />
                <TextField
                  label="Tables"
                  multiline
                  minRows={4}
                  value={form.tables}
                  InputProps={{ readOnly: true }}
                  sx={textFieldSx}
                />
                <Typography sx={{ color: muted, fontSize: "0.88rem" }}>
                  Use the `View` button in the `Tables` column to select table names and save them to the database.
                </Typography>
              </Stack>
            )}
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
            <Button
              variant="outlined"
              onClick={() => setMode("edit")}
              disabled={mode === "edit" || loadingDialog}
              sx={{ borderRadius: 2 }}
            >
              Edit
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => void handleSave()}
              disabled={mode === "view" || !dirty || saving || loadingDialog}
              sx={{ borderRadius: 2 }}
            >
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={tablePickerOpen}
          onClose={() => setTablePickerOpen(false)}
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
          <DialogTitle sx={{ pb: 1 }}>
            <Box display="flex" alignItems="center" gap={1}>
              <VisibilityOutlinedIcon sx={{ color: accent }} />
              <Box>
                <Typography fontWeight={800}>Select Tables</Typography>
                <Typography sx={{ color: muted, fontSize: "0.85rem" }}>
                  Select table names from Manage AI Metadata and save them for this subject area.
                </Typography>
              </Box>
              <IconButton onClick={() => setTablePickerOpen(false)} sx={{ ml: "auto", color: muted }}>
                <CloseIcon />
              </IconButton>
            </Box>
          </DialogTitle>
          <DialogContent dividers sx={{ borderColor: border }}>
            {tablesLoading ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress sx={{ color: accent }} />
              </Box>
            ) : availableTables.length > 0 ? (
              <TableContainer sx={{ border: `1px solid ${border}`, borderRadius: 3 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ background: isDark ? "rgba(255,255,255,0.03)" : "#f4f7fb" }}>
                      <TableCell sx={{ width: 70 }} />
                      <TableCell sx={{ color: text, fontWeight: 700 }}>Table Name</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {availableTables.map((table) => {
                      const checked = tableSelection.includes(table.table_name);

                      return (
                        <TableRow key={table.id} hover sx={{ "& td": { borderColor: border } }}>
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={checked}
                              onChange={() => toggleTableSelection(table.table_name)}
                              sx={{
                                color: muted,
                                "&.Mui-checked": {
                                  color: accent,
                                },
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="text"
                              onClick={() => void openColumnMetadata(table)}
                              sx={{ color: text, fontWeight: 700, textTransform: "none" }}
                            >
                              {table.table_name}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography sx={{ color: muted }}>No table metadata found.</Typography>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
            <Button variant="outlined" onClick={() => setTablePickerOpen(false)} sx={{ borderRadius: 2 }}>
              Close
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => void handleSaveTableSelection()}
              disabled={tablePickerSaving}
              sx={{ borderRadius: 2 }}
            >
              {tablePickerSaving ? "Saving..." : "Save"}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={columnMetadataOpen}
          onClose={() => setColumnMetadataOpen(false)}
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
          <DialogTitle sx={{ fontWeight: 800 }}>Column Metadata</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Table Name"
                value={selectedMetadataTable?.table_name ?? ""}
                fullWidth
                InputProps={{ readOnly: true }}
                sx={textFieldSx}
              />
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  flexWrap: "wrap",
                  p: 1,
                  border: `1px solid ${border}`,
                  borderRadius: 2,
                  background: isDark ? "rgba(255,255,255,0.02)" : "#f7f6f2",
                }}
              >
                <InputAdornment position="start" sx={{ ml: 0.5, color: muted }}>
                  <SearchIcon />
                </InputAdornment>
                <TextField
                  value={columnMetadataSearch}
                  onChange={(event) => setColumnMetadataSearch(event.target.value)}
                  placeholder="Search"
                  size="small"
                  sx={{ minWidth: 180, flex: 1, ...textFieldSx }}
                />
                <Button variant="text" onClick={() => setColumnMetadataSearch(columnMetadataSearch.trim())}>
                  Go
                </Button>
              </Box>

              <TableContainer sx={{ border: `1px solid ${border}`, borderRadius: 3 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ background: isDark ? "rgba(255,255,255,0.03)" : "#f4f7fb" }}>
                      <TableCell sx={{ color: text, fontWeight: 700 }}>Column Name</TableCell>
                      <TableCell sx={{ color: text, fontWeight: 700 }}>Column Type</TableCell>
                      <TableCell sx={{ color: text, fontWeight: 700 }}>Comments</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {columnMetadataLoading ? (
                      <TableRow>
                        <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                          <CircularProgress size={26} sx={{ color: accent }} />
                        </TableCell>
                      </TableRow>
                    ) : visibleMetadataColumns.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} align="center" sx={{ color: muted, py: 3 }}>
                          No columns defined yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleMetadataColumns.map((column) => (
                        <TableRow 
                          key={column.id} 
                          hover 
                          onClick={() => handleOpenCommentEditor(column)}
                          sx={{ 
                            "& td": { borderColor: border },
                            cursor: "pointer",
                          }}
                        >
                          <TableCell sx={{ color: text, fontWeight: 600 }}>{column.column_name}</TableCell>
                          <TableCell sx={{ color: muted, fontSize: "0.9rem" }}>{column.column_type}</TableCell>
                          <TableCell sx={{ color: muted, whiteSpace: "pre-wrap", maxWidth: 300 }}>{column.comments}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setColumnMetadataOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={commentEditorOpen}
          onClose={() => setCommentEditorOpen(false)}
          fullWidth
          maxWidth="sm"
          PaperProps={{
            sx: {
              background: isDark ? "#222222" : "#fffdfa",
              color: text,
              borderRadius: 3,
              border: `1px solid ${border}`,
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>Edit Column Comment</DialogTitle>
          <DialogContent sx={{ pt: 2 }}>
            <TextField
              label="Column Name"
              value={selectedMetadataColumns.find(c => c.id === editingCommentColumnId)?.column_name ?? ""}
              fullWidth
              InputProps={{ readOnly: true }}
              sx={{ ...textFieldSx, mb: 2 }}
            />
            <TextField
              label="Comment"
              multiline
              minRows={6}
              maxRows={12}
              value={editingComment}
              onChange={(e) => setEditingComment(e.target.value)}
              fullWidth
              sx={textFieldSx}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
            <Button
              variant="outlined"
              onClick={() => setCommentEditorOpen(false)}
              sx={{ borderRadius: 2 }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => void handleSaveCommentAndClose()}
              disabled={commentSaving}
              sx={{ borderRadius: 2 }}
            >
              {commentSaving ? "Saving..." : "Save"}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
