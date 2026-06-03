import { useEffect, useState } from "react";
import axios from "axios";
import {
  Box,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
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
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import EmailIcon from "@mui/icons-material/Email";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PersonIcon from "@mui/icons-material/Person";
import QuestionAnswerIcon from "@mui/icons-material/QuestionAnswer";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { AUTH_API_BASE_URL } from "../api/config";
import MainLayout from "../components/layout/MainLayout";

const ROWS_PER_PAGE = 15;

interface ActivityRow {
  user_id: number;
  username: string;
  email: string;
  question: string;
  explanation: string;
  result_status: "SUCCESS" | "FAILED";
  date: string;
  session_id: number;
}

function DetailField({
  icon,
  label,
  value,
  fullWidth = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  fullWidth?: boolean;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  return (
    <Box
      sx={{
        flex: fullWidth ? "1 1 100%" : "1 1 calc(50% - 8px)",
        minWidth: fullWidth ? "100%" : 200,
        background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
        border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4"}`,
        borderRadius: 2,
        p: 2,
      }}
    >
      <Box display="flex" alignItems="center" gap={1} mb={0.8}>
        <Box sx={{ color: isDark ? "#9fd2ff" : "#55749d", display: "flex", fontSize: 16 }}>{icon}</Box>
        <Typography
          sx={{
            color: isDark ? "#8ea0c4" : "#6d7f96",
            fontSize: "0.72rem",
            textTransform: "uppercase",
            letterSpacing: 1,
          }}
        >
          {label}
        </Typography>
      </Box>
      <Typography
        sx={{
          color: isDark ? "#f4f8ff" : "#123562",
          fontSize: "0.88rem",
          wordBreak: "break-word",
          lineHeight: 1.6,
        }}
      >
        {value || "-"}
      </Typography>
    </Box>
  );
}

export default function AdminActivity() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [filtered, setFiltered] = useState<ActivityRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ActivityRow | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);

  const pageBackground = isDark ? "#292929" : "#fffdfa";
  const surface = isDark ? "#2f2f2f" : "rgba(255,255,255,0.86)";
  const border = isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4";
  const text = isDark ? "#f4f8ff" : "#123562";
  const muted = isDark ? "#8ea0c4" : "#6d7f96";
  const accent = isDark ? "#9fd2ff" : "#55749d";

  const totalPages = Math.ceil(filtered.length / ROWS_PER_PAGE);
  const paginatedRows = filtered.slice(
    (currentPage - 1) * ROWS_PER_PAGE,
    currentPage * ROWS_PER_PAGE
  );

  const handleRowClick = (row: ActivityRow) => {
    setSelectedLog(row);
    setPopupOpen(true);
  };

  const handlePopupClose = () => {
    setPopupOpen(false);
    setTimeout(() => setSelectedLog(null), 300);
  };

  useEffect(() => {
    const access = localStorage.getItem("access");

    axios
      .get(`${AUTH_API_BASE_URL}/admin/user-activity/`, {
        headers: { Authorization: `Bearer ${access}` },
      })
      .then((res) => {
        setRows(res.data);
        setFiltered(res.data);
      })
      .catch(() => setError("The data could not be loaded. Check the admin login"))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toLowerCase();
    setSearch(val);
    setCurrentPage(1);
    setFiltered(
      rows.filter(
        (r) =>
          r.username.toLowerCase().includes(val) ||
          r.email.toLowerCase().includes(val) ||
          r.question.toLowerCase().includes(val) ||
          (r.explanation || "").toLowerCase().includes(val)
      )
    );
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | "...")[] = [1];

    if (currentPage > 3) {
      pages.push("...");
    }

    for (
      let i = Math.max(2, currentPage - 1);
      i <= Math.min(totalPages - 1, currentPage + 1);
      i++
    ) {
      pages.push(i);
    }

    if (currentPage < totalPages - 2) {
      pages.push("...");
    }

    pages.push(totalPages);
    return pages;
  };

  return (
    <MainLayout>
      <Box
        sx={{
          height: "100%",
          overflowY: "auto",
          background: pageBackground,
          p: { xs: 2, md: 4 },
        }}
      >
        <Box display="flex" alignItems="center" mb={3}>
          <IconButton onClick={() => navigate("/dashboard", { state: { openSettings: true } })}>
            <ArrowBackIcon sx={{ color: accent }} />
          </IconButton>
          <Typography variant="h5" fontWeight="bold" sx={{ ml: 1, color: text }}>
            User Activity Dashboard
          </Typography>
        </Box>

        <TextField
          value={search}
          onChange={handleSearch}
          placeholder="Search by user, email, question, explanation..."
          size="small"
          sx={{
            mb: 2,
            width: { xs: "100%", md: "30%" },
            "& .MuiOutlinedInput-root": {
              background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
              borderRadius: 2,
              color: text,
              "& fieldset": { borderColor: border },
              "&:hover fieldset": { borderColor: border },
            },
            input: { color: text },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: muted }} />
              </InputAdornment>
            ),
          }}
        />

        {loading ? (
          <Box display="flex" justifyContent="center" mt={6}>
            <CircularProgress sx={{ color: accent }} />
          </Box>
        ) : null}

        {error ? (
          <Typography color="error" mt={2}>
            {error}
          </Typography>
        ) : null}

        {!loading && !error ? (
          <>
            <TableContainer
              component={Paper}
              sx={{
                background: surface,
                borderRadius: 3,
                border: `1px solid ${border}`,
                boxShadow: isDark ? "none" : "0 20px 60px rgba(15,23,42,0.08)",
              }}
            >
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(18,53,98,0.03)" }}>
                    {[
                      "#",
                      "Username",
                      "Email",
                      "Question (Natural Query)",
                      "Explanation / Error",
                      "Status",
                      "Date & Time",
                    ].map((header) => (
                      <TableCell
                        key={header}
                        sx={{
                          color: muted,
                          fontWeight: 700,
                          fontSize: "0.78rem",
                          borderBottom: `1px solid ${border}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {header}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ color: muted, py: 4 }}>
                        No data found
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row, idx) => {
                      const globalIdx = (currentPage - 1) * ROWS_PER_PAGE + idx + 1;

                      return (
                        <TableRow
                          key={`${row.session_id}-${globalIdx}`}
                          onClick={() => handleRowClick(row)}
                          sx={{
                            cursor: "pointer",
                            borderBottom: `1px solid ${border}`,
                            transition: "background 0.15s ease",
                            "&:hover": {
                              background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)",
                            },
                          }}
                        >
                          <TableCell sx={{ color: muted, fontSize: "0.75rem" }}>
                            {globalIdx}
                          </TableCell>
                          <TableCell sx={{ color: text, fontWeight: 600, fontSize: "0.82rem" }}>
                            {row.username}
                          </TableCell>
                          <TableCell sx={{ color: muted, fontSize: "0.8rem" }}>
                            {row.email}
                          </TableCell>
                          <TableCell
                            sx={{
                              color: text,
                              fontSize: "0.8rem",
                              maxWidth: 280,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={row.question}
                          >
                            {row.question}
                          </TableCell>
                          <TableCell
                            sx={{
                              color: muted,
                              fontSize: "0.8rem",
                              maxWidth: 220,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={row.explanation}
                          >
                            {row.explanation || "-"}
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={row.result_status}
                              size="small"
                              sx={{
                                backgroundColor:
                                  row.result_status === "SUCCESS"
                                    ? "rgba(52,211,153,0.15)"
                                    : "rgba(248,113,113,0.15)",
                                color: row.result_status === "SUCCESS" ? "#34d399" : "#f87171",
                                fontWeight: 700,
                                fontSize: "0.7rem",
                                border: `1px solid ${
                                  row.result_status === "SUCCESS"
                                    ? "rgba(52,211,153,0.3)"
                                    : "rgba(248,113,113,0.3)"
                                }`,
                              }}
                            />
                          </TableCell>
                          <TableCell
                            sx={{
                              color: muted,
                              fontSize: "0.75rem",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {row.date}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            <Box display="flex" alignItems="center" justifyContent="space-between" mt={2} flexWrap="wrap" gap={1}>
              <Typography sx={{ color: muted, fontSize: "0.78rem" }}>
                Showing{" "}
                <span style={{ color: accent }}>
                  {Math.min((currentPage - 1) * ROWS_PER_PAGE + 1, filtered.length)}-
                  {Math.min(currentPage * ROWS_PER_PAGE, filtered.length)}
                </span>{" "}
                of <span style={{ color: accent }}>{filtered.length}</span> records
              </Typography>

              {totalPages > 1 ? (
                <Box display="flex" alignItems="center" gap={0.5}>
                  <IconButton
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    size="small"
                    sx={{
                      color: currentPage === 1 ? muted : accent,
                      border: "1px solid",
                      borderColor: border,
                      borderRadius: 1.5,
                      width: 30,
                      height: 30,
                      "&:hover": { background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)" },
                    }}
                  >
                    <ChevronLeftIcon fontSize="small" />
                  </IconButton>

                  {getPageNumbers().map((page, i) =>
                    page === "..." ? (
                      <Typography
                        key={`dots-${i}`}
                        sx={{ color: muted, fontSize: "0.8rem", px: 0.5 }}
                      >
                        ...
                      </Typography>
                    ) : (
                      <Box
                        key={page}
                        onClick={() => setCurrentPage(page as number)}
                        sx={{
                          width: 30,
                          height: 30,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: 1.5,
                          cursor: "pointer",
                          fontSize: "0.8rem",
                          fontWeight: currentPage === page ? 700 : 400,
                          color: currentPage === page ? "#ffffff" : accent,
                          background: currentPage === page ? accent : "transparent",
                          border: "1px solid",
                          borderColor: currentPage === page ? accent : border,
                          transition: "all 0.15s ease",
                          "&:hover": {
                            background: currentPage === page
                              ? accent
                              : isDark
                                ? "rgba(255,255,255,0.05)"
                                : "rgba(18,53,98,0.04)",
                          },
                        }}
                      >
                        {page}
                      </Box>
                    )
                  )}

                  <IconButton
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    size="small"
                    sx={{
                      color: currentPage === totalPages ? muted : accent,
                      border: "1px solid",
                      borderColor: border,
                      borderRadius: 1.5,
                      width: 30,
                      height: 30,
                      "&:hover": { background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)" },
                    }}
                  >
                    <ChevronRightIcon fontSize="small" />
                  </IconButton>
                </Box>
              ) : null}
            </Box>
          </>
        ) : null}

        <Dialog
          open={popupOpen}
          onClose={handlePopupClose}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: {
              background: isDark ? "#222222" : "#fffdfa",
              color: text,
              border: `1px solid ${border}`,
              borderRadius: 3,
              boxShadow: isDark ? "none" : "0 20px 60px rgba(15,23,42,0.08)",
            },
          }}
        >
          <DialogContent sx={{ p: 0 }}>
            {selectedLog ? (
              <Box>
                <Box
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{
                    px: 3,
                    py: 2,
                    borderBottom: `1px solid ${border}`,
                    background: isDark ? "rgba(255,255,255,0.03)" : "rgba(18,53,98,0.03)",
                  }}
                >
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <IconButton
                      onClick={handlePopupClose}
                      size="small"
                      sx={{
                        color: accent,
                        border: `1px solid ${border}`,
                        borderRadius: 1.5,
                        "&:hover": { background: isDark ? "rgba(255,255,255,0.05)" : "rgba(18,53,98,0.04)" },
                      }}
                    >
                      <ArrowBackIcon fontSize="small" />
                    </IconButton>
                    <Typography fontWeight={700} sx={{ color: text, fontSize: "1rem" }}>
                      Log Detail
                    </Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <Chip
                      label={selectedLog.result_status}
                      size="small"
                      sx={{
                        backgroundColor:
                          selectedLog.result_status === "SUCCESS"
                            ? "rgba(52,211,153,0.15)"
                            : "rgba(248,113,113,0.15)",
                        color: selectedLog.result_status === "SUCCESS" ? "#34d399" : "#f87171",
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        border: `1px solid ${
                          selectedLog.result_status === "SUCCESS"
                            ? "rgba(52,211,153,0.35)"
                            : "rgba(248,113,113,0.35)"
                        }`,
                      }}
                    />
                    <IconButton
                      onClick={handlePopupClose}
                      size="small"
                      sx={{ color: muted, "&:hover": { color: "#f87171" } }}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>

                <Box sx={{ p: 3 }}>
                  <Box display="flex" flexWrap="wrap" gap={2} mb={2}>
                    <DetailField icon={<PersonIcon sx={{ fontSize: 16 }} />} label="Username" value={selectedLog.username} />
                    <DetailField icon={<EmailIcon sx={{ fontSize: 16 }} />} label="Email" value={selectedLog.email} />
                  </Box>

                  <Divider sx={{ borderColor: border, mb: 2 }} />

                  <Box mb={2}>
                    <DetailField
                      icon={<QuestionAnswerIcon sx={{ fontSize: 16 }} />}
                      label="Question (Natural Query)"
                      value={selectedLog.question}
                      fullWidth
                    />
                  </Box>

                  <Box mb={2}>
                    <DetailField
                      icon={<InfoOutlinedIcon sx={{ fontSize: 16 }} />}
                      label="Explanation / Error"
                      value={selectedLog.explanation}
                      fullWidth
                    />
                  </Box>

                  <Divider sx={{ borderColor: border, mb: 2 }} />

                  <Box display="flex" flexWrap="wrap" gap={2}>
                    <DetailField
                      icon={<CalendarTodayIcon sx={{ fontSize: 16 }} />}
                      label="Date & Time"
                      value={selectedLog.date}
                    />
                    <Box
                      sx={{
                        flex: "1 1 calc(50% - 8px)",
                        minWidth: 200,
                        background:
                          selectedLog.result_status === "SUCCESS"
                            ? "rgba(52,211,153,0.06)"
                            : "rgba(248,113,113,0.06)",
                        border: `1px solid ${
                          selectedLog.result_status === "SUCCESS"
                            ? "rgba(52,211,153,0.2)"
                            : "rgba(248,113,113,0.2)"
                        }`,
                        borderRadius: 2,
                        p: 2,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                      }}
                    >
                      <Typography
                        sx={{
                          color: muted,
                          fontSize: "0.72rem",
                          textTransform: "uppercase",
                          letterSpacing: 1,
                          mb: 0.8,
                        }}
                      >
                        Result Status
                      </Typography>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: "1.1rem",
                          color: selectedLog.result_status === "SUCCESS" ? "#34d399" : "#f87171",
                        }}
                      >
                        {selectedLog.result_status === "SUCCESS" ? "SUCCESS" : "FAILED"}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            ) : null}
          </DialogContent>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
