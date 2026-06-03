import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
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
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import {
  createColumn,
  createTable,
  deleteColumn,
  deleteTable,
  getAllColumns,
  getAllTables,
  getColumnsByTableId,
  updateColumn,
  updateTable,
  refreshTableMetadata,
  type ColumnMetadataItem,
  type TableMetadataItem,
} from "../api/metadataApi";

type TableFormState = {
  table_name: string;
  table_description: string;
};

type ColumnFormState = {
  table_id: number;
  column_name: string;
  column_type: string;
  comments: string;
};

const EMPTY_TABLE_FORM: TableFormState = {
  table_name: "",
  table_description: "",
};

const EMPTY_COLUMN_FORM: ColumnFormState = {
  table_id: 0,
  column_name: "",
  column_type: "",
  comments: "",
};

export default function ManageAIMetadata() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [tables, setTables] = useState<TableMetadataItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [columnEditorOpen, setColumnEditorOpen] = useState(false);
  const [commentEditorOpen, setCommentEditorOpen] = useState(false);
  const [editingComment, setEditingComment] = useState("");
  const [editingCommentColumnId, setEditingCommentColumnId] = useState<number | null>(null);
  const [tableMode, setTableMode] = useState<"create" | "edit">("create");
  const [columnMode, setColumnMode] = useState<"create" | "edit">("create");
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<number | null>(null);
  const [selectedColumnTable, setSelectedColumnTable] = useState<TableMetadataItem | null>(null);
  const [selectedColumns, setSelectedColumns] = useState<ColumnMetadataItem[]>([]);
  const [columnSearch, setColumnSearch] = useState("");
  const [columnActionsAnchor, setColumnActionsAnchor] = useState<null | HTMLElement>(null);
  const [tableSaving, setTableSaving] = useState(false);
  const [columnSaving, setColumnSaving] = useState(false);
  const [tableSuccess, setTableSuccess] = useState("");
  const [columnSuccess, setColumnSuccess] = useState("");
  const [tableForm, setTableForm] = useState<TableFormState>(EMPTY_TABLE_FORM);
  const [columnForm, setColumnForm] = useState<ColumnFormState>(EMPTY_COLUMN_FORM);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [tableData, columnData] = await Promise.all([getAllTables(), getAllColumns()]);
      setTables(
        tableData.map((table) => ({
          ...table,
          columns: columnData.filter((column) => column.table_id === table.id),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load metadata.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const visibleTables = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return tables;
    }

    return tables.filter((item) => [item.table_name, item.table_description].some((value) => value.toLowerCase().includes(term)));
  }, [search, tables]);

  const visibleColumns = useMemo(() => {
    const term = columnSearch.trim().toLowerCase();
    if (!term) {
      return selectedColumns;
    }

    return selectedColumns.filter((column) =>
      [column.column_name, column.comments].some((value) => value.toLowerCase().includes(term))
    );
  }, [columnSearch, selectedColumns]);

  const openTableForm = (mode: "create" | "edit", table?: TableMetadataItem) => {
    setTableMode(mode);
    setSelectedTableId(table?.id ?? null);
    setTableForm(
      table
        ? {
            table_name: table.table_name,
            table_description: table.table_description,
          }
        : EMPTY_TABLE_FORM
    );
    setTableDialogOpen(true);
  };

  const openColumnDialog = async (table: TableMetadataItem) => {
    setSelectedColumnTable(table);
    setColumnMode("create");
    setSelectedColumnId(null);
    setColumnSearch("");
    setColumnForm({
      table_id: table.id,
      column_name: "",
      column_type: "",
      comments: "",
    });
    setColumnDialogOpen(true);

    try {
      const detail = await getColumnsByTableId(table.id);
      setSelectedColumns(detail.columns);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load column metadata.");
      setSelectedColumns([]);
    }
  };

  const openColumnEditor = (mode: "create" | "edit", column?: ColumnMetadataItem) => {
    const tableId = column?.table_id ?? selectedColumnTable?.id ?? 0;
    setColumnMode(mode);
    setSelectedColumnId(column?.id ?? null);
    setColumnForm(
      column
        ? {
            table_id: column.table_id,
            column_name: column.column_name,
            column_type: column.column_type,
            comments: column.comments,
          }
        : {
            table_id: tableId,
            column_name: "",
            column_type: "",
            comments: "",
          }
    );
    setColumnEditorOpen(true);
  };

  const handleSaveTable = async () => {
    if (!tableForm.table_name.trim() || !tableForm.table_description.trim()) {
      setError("Table name and table description are required.");
      return;
    }

    setTableSaving(true);
    setError("");
    try {
      if (tableMode === "create") {
        const created = await createTable({
          ...tableForm,
          column_description: "",
        });
        setTables((current) => [{ ...created, columns: [] }, ...current]);
        setTableSuccess("Table metadata created successfully.");
      } else if (selectedTableId !== null) {
        const updated = await updateTable(selectedTableId, {
          ...tableForm,
          column_description: "",
        });
        setTables((current) =>
          current.map((item) =>
            item.id === updated.id ? { ...updated, columns: item.columns } : item
          )
        );
        setTableSuccess("Table metadata updated successfully.");
      }

      setTableDialogOpen(false);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setTableSaving(false);
    }
  };

  const refreshSelectedTableColumns = async (tableId: number) => {
    const detail = await getColumnsByTableId(tableId);
    setSelectedColumns(detail.columns);
    setTables((current) =>
      current.map((item) => (item.id === tableId ? { ...item, columns: detail.columns } : item))
    );
  };

  const handleSaveColumn = async () => {
    if (!columnForm.table_id || !columnForm.column_name.trim() || !columnForm.comments.trim()) {
      setError("Table, column name, and comments are required.");
      return;
    }

    setColumnSaving(true);
    setError("");
    try {
      if (columnMode === "create") {
        await createColumn(columnForm);
        setColumnSuccess("Column metadata created successfully.");
      } else if (selectedColumnId !== null) {
        await updateColumn(selectedColumnId, columnForm);
        setColumnSuccess("Column metadata updated successfully.");
      }

      await loadData();
      await refreshSelectedTableColumns(columnForm.table_id);
      setColumnEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save column metadata.");
    } finally {
      setColumnSaving(false);
    }
  };

  const handleDeleteTable = async (tableId: number) => {
    const ok = window.confirm("Delete this table metadata and all of its columns?");
    if (!ok) {
      return;
    }

    try {
      await deleteTable(tableId);
      setTables((current) => current.filter((item) => item.id !== tableId));
      setTableSuccess("Table metadata deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete table metadata.");
    }
  };

  const handleDeleteColumn = async (columnId: number, tableId: number) => {
    const ok = window.confirm("Delete this column metadata?");
    if (!ok) {
      return;
    }

    try {
      await deleteColumn(columnId);
      if (selectedColumnTable?.id === tableId) {
        await refreshSelectedTableColumns(tableId);
      }
      setTableSuccess("Column metadata deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete column metadata.");
    }
  };

  const extractErrorMessage = (err: any): string => {
    if (err && typeof err === "object" && "response" in err) {
      const axiosErr = err as any;
      if (axiosErr.response?.data?.detail) {
        return axiosErr.response.data.detail;
      } else if (axiosErr.response?.data?.message) {
        return axiosErr.response.data.message;
      }
    }
    if (err instanceof Error) {
      return err.message;
    }
    return "An error occurred.";
  };

  const handleRefreshTableMetadata = async () => {
    if (!selectedColumnTable?.id) {
      setError("No table selected.");
      return;
    }

    const ok = window.confirm("This will refresh the metadata by re-executing the query. Continue?");
    if (!ok) {
      return;
    }

    setRefreshing(true);
    setError("");
    try {
      const updated = await refreshTableMetadata(selectedColumnTable.id);
      setTables((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      await refreshSelectedTableColumns(selectedColumnTable.id);
      setColumnSuccess("Table metadata refreshed successfully.");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  };

  const openEditColumn = async (column: ColumnMetadataItem) => {
    const table = tables.find((item) => item.id === column.table_id) ?? selectedColumnTable;
    if (!table) {
      return;
    }

    setSelectedColumnTable(table);
    setColumnSearch("");
    openColumnEditor("edit", column);

    try {
      const detail = await getColumnsByTableId(column.table_id);
      setSelectedColumns(detail.columns);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load column metadata.");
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
      // Use the current column's table_id for the update
      const currentColumn = selectedColumns.find(col => col.id === editingCommentColumnId);
      if (!currentColumn) return;
      
      await updateColumn(editingCommentColumnId, {
        table_id: currentColumn.table_id,
        column_name: currentColumn.column_name,
        column_type: currentColumn.column_type,
        comments: editingComment,
      });
      
      // Update local state
      setSelectedColumns((current) =>
        current.map((col) =>
          col.id === editingCommentColumnId ? { ...col, comments: editingComment } : col
        )
      );
      
      setCommentEditorOpen(false);
      setEditingComment("");
      setEditingCommentColumnId(null);
      setColumnSuccess("Comment updated successfully.");
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const surface = isDark ? "#2f2f2f" : "rgba(255,255,255,0.84)";
  const border = isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4";
  const text = isDark ? "#f4f8ff" : "#123562";
  const muted = isDark ? "#8ea0b8" : "#6d7f96";
  const pageBg = isDark ? "#292929" : "#fffdfa";

  return (
    <MainLayout>
      <Box
        sx={{
          height: "100%",
          overflowY: "auto",
          background: pageBg,
          color: text,
          p: { xs: 2, md: 3.5 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            p: { xs: 2, md: 2.5 },
            borderRadius: 4,
            background: surface,
            border: `1px solid ${border}`,
            boxShadow: isDark ? "none" : "0 20px 60px rgba(15,23,42,0.08)",
          }}
        >
          <Box display="flex" alignItems="center" gap={1.25} flexWrap="wrap">
            <IconButton onClick={() => navigate("/dashboard", { state: { openSettings: true } })}>
              <ArrowBackIcon sx={{ color: isDark ? "#9fd2ff" : "#55749d" }} />
            </IconButton>
            <Box>
              <Typography variant="h5" fontWeight={800} sx={{ color: text, lineHeight: 1.2 }}>
                Manage AI Metadata
              </Typography>
              <Typography sx={{ color: muted, fontSize: "0.92rem" }}>
                Add table metadata here and click Define inside the column description cell to manage columns.
              </Typography>
            </Box>
            <Box sx={{ ml: "auto" }}>
              <Button startIcon={<AddCircleOutlineIcon />} variant="contained" onClick={() => openTableForm("create")}>
                Add Table
              </Button>
            </Box>
          </Box>
        </Paper>

        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        {tableSuccess ? (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setTableSuccess("")}>
            {tableSuccess}
          </Alert>
        ) : null}
        {columnSuccess ? (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setColumnSuccess("")}>
            {columnSuccess}
          </Alert>
        ) : null}

        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: 4,
            background: surface,
            border: `1px solid ${border}`,
          }}
        >
          <TextField
            fullWidth
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tables"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: muted }} />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 2 }}
          />

          {loading ? (
            <Box display="flex" justifyContent="center" py={6}>
              <Typography sx={{ color: muted }}>Loading metadata...</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ background: isDark ? "rgba(255,255,255,0.03)" : "#f4f7fb" }}>
                    <TableCell sx={{ color: text, fontWeight: 700, width: "18%" }}>Table Name</TableCell>
                    <TableCell sx={{ color: text, fontWeight: 700, width: "33%" }}>Table Description</TableCell>
                    <TableCell sx={{ color: text, fontWeight: 700 }}>Column Description</TableCell>
                    <TableCell sx={{ color: text, fontWeight: 700, width: "14%" }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleTables.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ color: muted, py: 4 }}>
                        No tables found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleTables.map((row) => (
                      <TableRow key={row.id} hover sx={{ "& td": { borderColor: border } }}>
                        <TableCell sx={{ color: text, fontWeight: 700, whiteSpace: "nowrap" }}>
                          {row.table_name}
                        </TableCell>
                        <TableCell sx={{ color: muted, whiteSpace: "pre-wrap" }}>{row.table_description}</TableCell>
                        <TableCell sx={{ color: muted }}>
                          <Button size="small" variant="contained" onClick={() => void openColumnDialog(row)}>
                            Define
                          </Button>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1}>
                            <IconButton 
                              onClick={() => void (async () => {
                                if (window.confirm("Refresh metadata for this table by re-executing the query?")) {
                                  setRefreshing(true);
                                  setError("");
                                  try {
                                    const updated = await refreshTableMetadata(row.id);
                                    setTables((current) =>
                                      current.map((item) => (item.id === updated.id ? updated : item))
                                    );
                                    setTableSuccess("Table metadata refreshed successfully.");
                                  } catch (err) {
                                    setError(extractErrorMessage(err));
                                  } finally {
                                    setRefreshing(false);
                                  }
                                }
                              })()}
                              disabled={refreshing}
                              title="Refresh Metadata"
                            >
                              <RefreshIcon fontSize="small" />
                            </IconButton>
                            <IconButton onClick={() => openTableForm("edit", row)}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                            <IconButton onClick={() => handleDeleteTable(row.id)}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

        <Dialog open={tableDialogOpen} onClose={() => setTableDialogOpen(false)} fullWidth maxWidth="md">
          <DialogTitle>{tableMode === "create" ? "Create Table Metadata" : "Edit Table Metadata"}</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Table Name"
                value={tableForm.table_name}
                onChange={(event) => setTableForm((current) => ({ ...current, table_name: event.target.value }))}
                fullWidth
              />
              <TextField
                label="Table Description"
                value={tableForm.table_description}
                onChange={(event) =>
                  setTableForm((current) => ({ ...current, table_description: event.target.value }))
                }
                fullWidth
                multiline
                minRows={3}
              />
              <Alert severity="info">
                Column metadata is defined from the Define button in the table list. No input is needed here.
              </Alert>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setTableDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveTable} disabled={tableSaving}>
              {tableSaving ? "Saving..." : "Save"}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog open={columnDialogOpen} onClose={() => setColumnDialogOpen(false)} fullWidth maxWidth="md">
          <DialogTitle sx={{ fontWeight: 800 }}>Column Metadata</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Table Name"
                value={selectedColumnTable?.table_name ?? ""}
                fullWidth
                InputProps={{ readOnly: true }}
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
                  value={columnSearch}
                  onChange={(event) => setColumnSearch(event.target.value)}
                  placeholder="Search"
                  size="small"
                  sx={{ minWidth: 180, flex: 1 }}
                />
                <Button variant="text" onClick={() => setColumnSearch(columnSearch.trim())}>
                  Go
                </Button>
                <Button
                  variant="text"
                  onClick={(event) => setColumnActionsAnchor(event.currentTarget)}
                >
                  Actions
                </Button>
              </Box>

              <TableContainer sx={{ border: `1px solid ${border}`, borderRadius: 3 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ background: isDark ? "rgba(255,255,255,0.03)" : "#f4f7fb" }}>
                      <TableCell sx={{ color: text, fontWeight: 700, width: "20%" }}>Column Name</TableCell>
                      <TableCell sx={{ color: text, fontWeight: 700, width: "15%" }}>Column Type</TableCell>
                      <TableCell sx={{ color: text, fontWeight: 700 }}>Comments</TableCell>
                      <TableCell sx={{ color: text, fontWeight: 700, width: 100, textAlign: "center" }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleColumns.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ color: muted, py: 3 }}>
                          No columns defined yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleColumns.map((column) => (
                        <TableRow key={column.id} hover sx={{ height: "auto" }}>
                          <TableCell sx={{ color: text, fontWeight: 600, py: 1.5 }}>{column.column_name}</TableCell>
                          <TableCell sx={{ color: muted, fontWeight: 500, py: 1.5 }}>
                            <Box
                              sx={{
                                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                                p: 0.75,
                                borderRadius: 1,
                                fontSize: "0.875rem",
                                fontFamily: "monospace",
                              }}
                            >
                              {column.column_type}
                            </Box>
                          </TableCell>
                          <TableCell sx={{ color: muted, py: 1.5 }}>
                            <Box
                              onClick={() => handleOpenCommentEditor(column)}
                              sx={{
                                cursor: "pointer",
                                display: "block",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                maxWidth: "100%",
                                p: 1,
                                borderRadius: 1,
                                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
                                transition: "all 0.2s ease",
                                "&:hover": {
                                  background: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)",
                                  boxShadow: isDark 
                                    ? "0 2px 8px rgba(0,0,0,0.3)" 
                                    : "0 2px 8px rgba(0,0,0,0.1)",
                                },
                              }}
                              title={column.comments}
                            >
                              {column.comments || "(no comments)"}
                            </Box>
                          </TableCell>
                          <TableCell sx={{ py: 1.5, textAlign: "center" }}>
                            <Stack direction="row" spacing={0.5} sx={{ justifyContent: "center" }}>
                              <IconButton 
                                onClick={() => handleDeleteColumn(column.id, column.table_id)}
                                size="small"
                                title="Delete column"
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <Menu
                anchorEl={columnActionsAnchor}
                open={Boolean(columnActionsAnchor)}
                onClose={() => setColumnActionsAnchor(null)}
              >
                <MenuItem
                  onClick={() => {
                    openColumnEditor("create");
                    setColumnActionsAnchor(null);
                  }}
                >
                  Add Column
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    setColumnSearch("");
                    setColumnActionsAnchor(null);
                  }}
                >
                  Clear Search
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    void handleRefreshTableMetadata();
                    setColumnActionsAnchor(null);
                  }}
                  disabled={refreshing}
                >
                  {refreshing ? "Updating Metadata..." : "Update Metadata"}
                </MenuItem>
              </Menu>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setColumnDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={columnEditorOpen} onClose={() => setColumnEditorOpen(false)} fullWidth maxWidth="sm">
          <DialogTitle>{columnMode === "create" ? "Add Column" : "Edit Column"}</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Table Name"
                value={selectedColumnTable?.table_name ?? ""}
                fullWidth
                InputProps={{ readOnly: true }}
              />
              <TextField
                label="Column Name"
                value={columnForm.column_name}
                onChange={(event) => setColumnForm((current) => ({ ...current, column_name: event.target.value }))}
                fullWidth
                InputProps={{ readOnly: columnMode === "create" }}
              />
              <TextField
                label="Column Type"
                value={columnForm.column_type}
                fullWidth
                InputProps={{ readOnly: true }}
              />
              <TextField
                label="Comments"
                value={columnForm.comments}
                onChange={(event) => setColumnForm((current) => ({ ...current, comments: event.target.value }))}
                fullWidth
                multiline
                minRows={4}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setColumnEditorOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveColumn} disabled={columnSaving}>
              {columnSaving ? "Saving..." : "Save"}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog 
          open={commentEditorOpen} 
          onClose={() => setCommentEditorOpen(false)} 
          fullWidth 
          maxWidth="md"
          PaperProps={{
            sx: {
              background: surface,
              backgroundImage: "none",
              borderRadius: 3,
              boxShadow: isDark ? "0 20px 60px rgba(0,0,0,0.3)" : "0 20px 60px rgba(15,23,42,0.08)",
            }
          }}
        >
          <DialogTitle 
            sx={{ 
              fontWeight: 800, 
              fontSize: "1.25rem",
              color: text,
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <EditOutlinedIcon />
            Edit Comment
          </DialogTitle>
          <DialogContent sx={{ pt: 2 }}>
            <TextField
              fullWidth
              multiline
              minRows={10}
              maxRows={15}
              value={editingComment}
              onChange={(event) => setEditingComment(event.target.value)}
              placeholder="Enter detailed comments for this column..."
              variant="outlined"
              sx={{
                "& .MuiOutlinedInput-root": {
                  color: text,
                  backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.02)",
                  borderColor: border,
                  "& fieldset": {
                    borderColor: border,
                  },
                  "&:hover fieldset": {
                    borderColor: isDark ? "#9fd2ff" : "#55749d",
                  },
                },
              }}
            />
            <Typography 
              variant="caption" 
              sx={{ 
                display: "block", 
                mt: 1, 
                color: muted,
                textAlign: "right"
              }}
            >
              {editingComment.length} characters
            </Typography>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button 
              onClick={() => {
                setCommentEditorOpen(false);
                setEditingComment("");
                setEditingCommentColumnId(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="contained" 
              onClick={handleSaveCommentAndClose}
              sx={{
                background: isDark ? "#9fd2ff" : "#55749d",
                color: isDark ? "#123562" : "#f4f8ff",
                "&:hover": {
                  background: isDark ? "#7eb8eb" : "#445a7d",
                }
              }}
            >
              Save Comment
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
