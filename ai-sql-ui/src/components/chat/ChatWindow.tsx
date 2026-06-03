import { Box, IconButton, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  naturalQuery?: string;
  finalQuestion?: string;
  subjectArea?: string;
  explanation?: string;
  graph?: {
    showChart?: boolean;
    chartType: string;
    xKey?: string | null;
    yKey?: string | null;
    title?: string;
    labels: string[];
    values: number[];
    data?: Array<Record<string, string | number>>;
  };
  table?: Array<Record<string, unknown>>;
}

function getChartRows(message: ChatMessage): Array<Record<string, unknown>> {
  if (Array.isArray(message.table) && message.table.length > 0) {
    return message.table;
  }

  if (Array.isArray(message.graph?.data) && message.graph.data.length > 0) {
    return message.graph.data;
  }

  return [];
}

interface ChatWindowProps {
  messages: ChatMessage[];
  isLoading?: boolean;
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
}

// ─────────────────────────────────────────────────────────────────────────────
// BAR CHART CONFIG
// ─────────────────────────────────────────────────────────────────────────────

interface BarChartConfig {
  xKey: string;
  yKey: string;
  title: string;
  data: Array<Record<string, string | number>>;
  barCount: number;
  isSingleValue: boolean;
}

/**
 * generateBarChartConfig
 * - table     : raw DB rows from backend
 * - title     : chart title (from graph.title or naturalQuery)
 * - hintXKey  : backend-suggested xKey (from graph.xKey)
 * - hintYKey  : backend-suggested yKey (from graph.yKey)
 *
 * Backend ke xKey/yKey ko priority deta hai.
 * Agar woh nahi aaye to auto-detect karta hai.
 */
function generateBarChartConfig(
  table: Array<Record<string, unknown>>,
  title: string,
  hintXKey?: string | null,
  hintYKey?: string | null,
): BarChartConfig | null {
  if (!Array.isArray(table) || table.length === 0) return null;

  const firstRow = table[0];
  const allKeys = Object.keys(firstRow);
  if (allKeys.length === 0) return null;

  // ── Numeric columns ────────────────────────────────────────────────────────
  const numericKeys = allKeys.filter((k) => {
    const val = firstRow[k];
    return val !== null && val !== undefined && !Number.isNaN(Number(val));
  });

  // ── Use backend hints if valid ─────────────────────────────────────────────
  const backendXKey = hintXKey && allKeys.includes(hintXKey) ? hintXKey : null;
  const backendYKey = hintYKey && allKeys.includes(hintYKey) ? hintYKey : null;

  // ── Single column ──────────────────────────────────────────────────────────
  if (allKeys.length === 1) {
    const colKey = allKeys[0];
    const isNumeric = numericKeys.length === 1;

    if (isNumeric) {
      // e.g. SELECT COUNT(*) → single numeric value
      const data = table.map((row, i) => ({
        label: `Row ${i + 1}`,
        [colKey]: Number(row[colKey] ?? 0),
      }));
      return { xKey: "label", yKey: colKey, title, data, barCount: data.length, isSingleValue: false };
    } else {
      // e.g. SELECT SILO_NUMBER_L3 → text values, show as colored info bars
      const data = table.map((row, i) => ({
        name: String(row[colKey] ?? `Row ${i + 1}`),
        count: 1,
        _display: String(row[colKey] ?? ""),
      }));
      return { xKey: "name", yKey: "count", title, data, barCount: data.length, isSingleValue: true };
    }
  }

  // ── Multi-column: backend xKey/yKey > auto-detect ─────────────────────────
  const xKey = backendXKey ?? allKeys[0];
  const yKey =
    backendYKey ??
    allKeys.slice(1).find((k) => numericKeys.includes(k)) ??
    allKeys[1];

  const data = table.map((row) => ({
    [xKey]: String(row[xKey] ?? ""),
    [yKey]: Number(row[yKey] ?? 0),
  }));

  return { xKey, yKey, title, data, barCount: data.length, isSingleValue: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BAR_COLORS = [
  "#10a37f", "#19c37d", "#7dd3fc", "#fbbf24", "#fb7185",
  "#a78bfa", "#34d399", "#f97316", "#60a5fa", "#e879f9",
  "#4ade80", "#f43f5e", "#38bdf8", "#facc15", "#c084fc",
];

function getBarRadius(barCount: number): [number, number, number, number] {
  if (barCount <= 5) return [10, 10, 0, 0];
  if (barCount <= 12) return [6, 6, 0, 0];
  return [3, 3, 0, 0];
}

function getMaxBarSize(barCount: number): number {
  if (barCount === 1) return 80;
  if (barCount <= 3) return 64;
  if (barCount <= 6) return 48;
  if (barCount <= 12) return 32;
  return 22;
}

// ─────────────────────────────────────────────────────────────────────────────
// FRONTEND BAR CHART
// ─────────────────────────────────────────────────────────────────────────────

interface FrontendBarChartProps {
  config: BarChartConfig;
  isDark: boolean;
}

function FrontendBarChart({ config, isDark }: FrontendBarChartProps) {
  const panelBackground = isDark ? "#171717" : "#ffffff";
  const panelBorder = isDark ? "rgba(255,255,255,0.10)" : "#d8e3f0";
  const axisColor = isDark ? "#b8c0cc" : "#5f7695";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e2eaf4";
  const tooltipBg = isDark ? "#2a2a2a" : "#fffdfa";
  const tooltipText = isDark ? "#ececec" : "#123562";
  const titleColor = isDark ? "#8fb0dd" : "#3b6fa0";
  const cursorFill = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)";
  const axisLineColor = isDark ? "rgba(255,255,255,0.18)" : "#b0c4de";

  const barRadius = getBarRadius(config.barCount);
  const maxBarSize = getMaxBarSize(config.barCount);
  const maxValue = Math.max(
    ...config.data.map((row) => Number(row[config.yKey] ?? 0)),
    0
  );

  // Custom tooltip — shows real value for single-value mode
  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: Array<{ value: number; payload: Record<string, unknown> }>;
    label?: string;
  }) => {
    if (!active || !payload?.length) return null;

    // For single-value (text) mode, show the bar's name (xKey value) as label
    const displayVal = config.isSingleValue
      ? String(payload[0].payload["_display"] ?? payload[0].payload[config.xKey] ?? label)
      : Number(payload[0].value).toLocaleString();

    return (
      <Box
        sx={{
          background: tooltipBg,
          border: `1px solid ${panelBorder}`,
          borderRadius: 2,
          px: 1.75,
          py: 1.1,
          boxShadow: "0 4px 20px rgba(0,0,0,0.18)",
        }}
      >
        <Typography sx={{ color: titleColor, fontSize: "0.76rem", mb: 0.3, fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography sx={{ color: tooltipText, fontSize: "0.94rem", fontWeight: 700 }}>
          {displayVal}
        </Typography>
      </Box>
    );
  };

  return (
    <Box
      sx={{
        mt: 2,
        width: "100%",
        minWidth: 0,
        borderRadius: 3,
        border: `1px solid ${panelBorder}`,
        background: panelBackground,
        p: 2,
        boxShadow: isDark
          ? "0 2px 16px rgba(0,0,0,0.35)"
          : "0 2px 12px rgba(60,90,140,0.08)",
      }}
    >
      {/* Chart title */}
      {config.title ? (
        <Typography
          sx={{
            color: titleColor,
            fontSize: "0.76rem",
            fontWeight: 700,
            mb: 1.75,
            letterSpacing: "0.07em",
            textTransform: "uppercase",
          }}
        >
          {config.title}
        </Typography>
      ) : null}

      <Box sx={{ width: "100%", height: config.barCount === 1 ? 240 : 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={config.data}
            margin={{ top: 8, right: 20, left: 4, bottom: 8 }}
            barCategoryGap={config.barCount === 1 ? "60%" : "28%"}
          >
            {/* ── Grid: both horizontal AND vertical lines ── */}
            <CartesianGrid
              stroke={gridColor}
              vertical={true}
              horizontal={true}
              strokeDasharray="3 3"
            />

            {/* ── X axis with visible axis line ── */}
            <XAxis
              dataKey={config.xKey}
              stroke={axisLineColor}
              tick={{ fill: axisColor, fontSize: 11, fontWeight: 500 }}
              axisLine={{ stroke: axisLineColor, strokeWidth: 1.5 }}
              tickLine={{ stroke: axisLineColor }}
              interval={0}
              // Wrap long labels
              tickFormatter={(v: string) =>
                v.length > 14 ? `${v.slice(0, 13)}…` : v
              }
            />

            {/* ── Y axis with visible axis line ── */}
            {config.isSingleValue ? (
              <YAxis
                stroke={axisLineColor}
                axisLine={{ stroke: axisLineColor, strokeWidth: 1.5 }}
                tickLine={false}
                tick={false}
                domain={[0, 2]}
                hide={true}
              />
            ) : (
              <YAxis
                stroke={axisLineColor}
                tick={{ fill: axisColor, fontSize: 11, fontWeight: 500 }}
                axisLine={{ stroke: axisLineColor, strokeWidth: 1.5 }}
                tickLine={{ stroke: axisLineColor }}
                domain={maxValue <= 0 ? [0, 1] : [0, "auto"]}
                tickFormatter={(v: number) =>
                  v >= 1_000_000
                    ? `${(v / 1_000_000).toFixed(1)}M`
                    : v >= 1_000
                      ? `${(v / 1_000).toFixed(1)}k`
                      : String(v)
                }
              />
            )}

            {/* Zero reference line */}
            <ReferenceLine y={0} stroke={axisLineColor} strokeWidth={1} />

            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: cursorFill }}
            />

            <Legend
              wrapperStyle={{
                fontSize: "0.79rem",
                color: axisColor,
                paddingTop: 10,
              }}
            />

            <Bar
              dataKey={config.yKey}
              name={config.isSingleValue ? "Value" : config.yKey}
              radius={barRadius}
              maxBarSize={maxBarSize}
              isAnimationActive
              animationDuration={600}
              animationEasing="ease-out"
            >
              {config.data.map((_entry, index) => (
                <Cell
                  key={`bar-cell-${index}`}
                  fill={BAR_COLORS[index % BAR_COLORS.length]}
                  fillOpacity={0.92}
                />
              ))}

              {/* Single-value mode: show text label (e.g. "SL32156E") above bar */}
              {config.isSingleValue && (
                <LabelList
                  dataKey="_display"
                  position="top"
                  style={{ fill: axisColor, fontSize: 12, fontWeight: 700 }}
                />
              )}

              {/* Numeric mode: show formatted number above bar (≤8 bars only) */}
              {!config.isSingleValue && config.barCount <= 8 && (
                <LabelList
                  dataKey={config.yKey}
                  position="top"
                  formatter={(v: unknown) => {
                    const n = Number(v);
                    if (Number.isNaN(n)) return String(v ?? "");
                    return n >= 1_000_000
                      ? `${(n / 1_000_000).toFixed(1)}M`
                      : n >= 1_000
                        ? `${(n / 1_000).toFixed(0)}k`
                        : String(n);
                  }}
                  style={{ fill: axisColor, fontSize: 11, fontWeight: 600 }}
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Box>

      {/* ── Colour legend chips for single-value mode ── */}
      {config.isSingleValue && config.data.length > 0 && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 0.75,
            mt: 1.5,
            justifyContent: "center",
          }}
        >
          {config.data.map((row, i) => (
            <Box
              key={i}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.6,
                px: 1.1,
                py: 0.4,
                borderRadius: 999,
                background: isDark ? "#232323" : "#f0f5fc",
                border: `1px solid ${panelBorder}`,
              }}
            >
              <Box
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="caption"
                sx={{ color: axisColor, fontSize: "0.79rem", fontWeight: 500 }}
              >
                {String(row["_display"] ?? row[config.xKey] ?? "")}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LINE / PIE CHART (unchanged)
// ─────────────────────────────────────────────────────────────────────────────

function Graph({
  graph,
  isDark,
}: {
  graph?: ChatMessage["graph"];
  isDark: boolean;
}) {
  const chartColors = ["#10a37f", "#19c37d", "#7dd3fc", "#fbbf24", "#fb7185", "#a78bfa"];

  if (!graph || graph.chartType === "bar") return null;

  const xKey = graph.xKey ?? "name";
  const yKey = graph.yKey ?? "value";
  const data = graph.data?.length
    ? graph.data.map((row) => ({ ...row, [yKey]: Number(row[yKey] ?? 0) }))
    : graph.labels.map((label, index) => ({
      [xKey]: String(label),
      [yKey]: Number(graph.values[index] ?? 0),
    }));

  if (!data.length) return null;

  const pieLegendItems =
    graph.chartType === "pie"
      ? data.map((entry, index) => ({
        label: String(entry[xKey] ?? `Item ${index + 1}`),
        color: chartColors[index % chartColors.length],
        value: Number(entry[yKey] ?? 0),
      }))
      : [];

  const renderPieLabel = ({
    cx, cy, midAngle, innerRadius, outerRadius, percent,
  }: {
    cx?: number; cy?: number; midAngle?: number;
    innerRadius?: number; outerRadius?: number; percent?: number;
  }) => {
    if (
      cx === undefined || cy === undefined || midAngle === undefined ||
      innerRadius === undefined || outerRadius === undefined || percent === undefined
    ) return null;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.62;
    const x = cx + radius * Math.cos((-midAngle * Math.PI) / 180);
    const y = cy + radius * Math.sin((-midAngle * Math.PI) / 180);
    return (
      <text
        x={x} y={y}
        fill={isDark ? "#ececec" : "#123562"}
        textAnchor={x > cx ? "start" : "end"}
        dominantBaseline="central"
        style={{ fontSize: 12, fontWeight: 700 }}
      >
        {`${(percent * 100).toFixed(1)}%`}
      </text>
    );
  };

  const axisColor = isDark ? "#b8c0cc" : "#5f7695";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#ece5db";
  const panelBackground = isDark ? "#171717" : "#ffffff";
  const panelBorder = isDark ? "rgba(255,255,255,0.08)" : "#e6dfd4";
  const tooltipBg = isDark ? "#2f2f2f" : "#fffdfa";
  const tooltipText = isDark ? "#ececec" : "#123562";
  const axisLineColor = isDark ? "rgba(255,255,255,0.18)" : "#b0c4de";

  return (
    <Box
      sx={{
        mt: 2, width: "100%", minWidth: 0, height: 320, borderRadius: 3,
        border: `1px solid ${panelBorder}`, background: panelBackground, p: 1.5,
      }}
    >
      {graph.chartType === "line" ? (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke={gridColor} vertical={true} strokeDasharray="3 3" />
            <XAxis
              dataKey={xKey}
              stroke={axisLineColor}
              tick={{ fill: axisColor, fontSize: 12 }}
              axisLine={{ stroke: axisLineColor }}
              tickLine={{ stroke: axisLineColor }}
            />
            <YAxis
              stroke={axisLineColor}
              tick={{ fill: axisColor, fontSize: 12 }}
              axisLine={{ stroke: axisLineColor }}
              tickLine={{ stroke: axisLineColor }}
            />
            <Legend />
            <Tooltip
              contentStyle={{ background: tooltipBg, border: `1px solid ${panelBorder}` }}
              labelStyle={{ color: tooltipText }}
            />
            <Line type="monotone" dataKey={yKey} stroke="#10a37f" strokeWidth={3} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      ) : graph.chartType === "pie" ? (
        <Box
          sx={{
            width: "100%", height: "100%", display: "flex",
            flexDirection: "column", justifyContent: "space-between", gap: 1.5,
          }}
        >
          <Box sx={{ flex: 1, minHeight: 0, width: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  contentStyle={{ background: tooltipBg, border: `1px solid ${panelBorder}` }}
                  labelStyle={{ color: tooltipText }}
                />
                <Pie
                  data={data} dataKey={yKey} nameKey={xKey}
                  cx="50%" cy="50%" outerRadius={100}
                  labelLine={false} label={renderPieLabel}
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={`${String(entry[xKey] ?? index)}-${index}`}
                      fill={chartColors[index % chartColors.length]}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "center", pt: 0.5 }}>
            {pieLegendItems.map((item) => (
              <Box
                key={item.label}
                sx={{
                  display: "flex", alignItems: "center", gap: 0.75,
                  px: 1, py: 0.5, borderRadius: 999,
                  background: isDark ? "#232323" : "#f7f4ee",
                  border: `1px solid ${panelBorder}`,
                }}
              >
                <Box
                  sx={{
                    width: 10, height: 10, borderRadius: "50%",
                    backgroundColor: item.color, flexShrink: 0,
                  }}
                />
                <Typography
                  variant="caption"
                  sx={{ color: isDark ? "#b8c0cc" : "#5f7695", fontSize: "0.8rem" }}
                >
                  {`${item.label} - ${item.value.toFixed(2)}%`}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CHAT WINDOW
// ─────────────────────────────────────────────────────────────────────────────

export default function ChatWindow({
  messages,
  isLoading = false,
  scrollContainerRef,
}: ChatWindowProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const chatFontFamily =
    '"Sohne", "General Sans", "Segoe UI", ui-sans-serif, system-ui, sans-serif';
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = scrollContainerRef?.current;
    if (!container) return;
    const updateScrollButton = () => {
      const dist =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      setShowScrollToBottom(dist > 120);
    };
    updateScrollButton();
    container.addEventListener("scroll", updateScrollButton);
    return () => container.removeEventListener("scroll", updateScrollButton);
  }, [scrollContainerRef, messages.length, isLoading]);

  const scrollToBottom = () =>
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });

  const pageText = isDark ? "#ececec" : "#123562";
  const secondaryText = isDark ? "#8fb0dd" : "#55749d";
  const borderColor = isDark ? "rgba(255,255,255,0.06)" : "#e6dfd4";

  const formatMessageTime = (value?: string) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  };

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (messages.length === 0) {
    return (
      <Box
        sx={{
          minHeight: "100%", display: "flex", flexDirection: "column",
          justifyContent: "center", alignItems: "center", textAlign: "center",
          px: 2, maxWidth: 760, mx: "auto",
        }}
      >
        <Box
          sx={{
            width: 58, height: 58, borderRadius: "50%", display: "grid",
            placeItems: "center", mb: 2,
            background: isDark ? "#2f2f2f" : "#f7f4ee",
            border: `1px solid ${borderColor}`,
          }}
        >
          <SmartToyOutlinedIcon sx={{ color: pageText, fontSize: 28 }} />
        </Box>
        <Typography
          variant="h3"
          fontWeight="bold"
          sx={{
            mb: 1.5, color: pageText, fontFamily: chatFontFamily,
            fontSize: { xs: "2rem", md: "2.6rem" },
          }}
        >
          How can I help with your SQL today?
        </Typography>
        <Typography
          variant="body1"
          sx={{
            opacity: 0.82, color: secondaryText,
            fontFamily: chatFontFamily, maxWidth: 620,
          }}
        >
          Ask for reports, filters, joins, trend breakdowns, or chart-ready
          summaries in plain language.
        </Typography>
      </Box>
    );
  }

  // ── Message list ────────────────────────────────────────────────────────────
  return (
    <Box
      sx={{
        minHeight: "100%", display: "flex", flexDirection: "column",
        gap: 3, position: "relative",
      }}
    >
      <Box
        sx={{
          width: "100%", maxWidth: "900px", mx: "auto",
          display: "flex", flexDirection: "column", gap: 1, pb: 2,
        }}
      >
        {messages.map((message) => {
          // ── Smart Chart Routing ────────────────────────────────────────────
          // Backend JSON se chartType aata hai:
          //   "bar"  → FrontendBarChart (table data se)
          //   "line" → Graph line component
          //   "pie"  → Graph pie component
          // showChart: false → koi chart nahi

          const shouldShowChart = message.graph?.showChart === true;
          const chartType = message.graph?.chartType ?? "bar";
          const chartRows = getChartRows(message);
          const hasTableData =
            message.role === "assistant" &&
            shouldShowChart &&
            chartRows.length > 0;

          // Bar chart config — sirf bar type ke liye
          const barChartConfig =
            hasTableData && chartType === "bar"
              ? (() => {
	                const cfg = generateBarChartConfig(
	                  chartRows,
	                  message.graph?.title ?? message.naturalQuery ?? "Query Result",
	                  message.graph?.xKey,
                  message.graph?.yKey,
                );
                if (!cfg) return null;
                return cfg;
              })()
              : null;

          // Line/Pie graph — table data ko graph format mein convert karo
          const lineOrPieGraph: ChatMessage["graph"] | undefined =
            hasTableData && (chartType === "line" || chartType === "pie")
              ? (() => {
	                const rows = chartRows;
                const xk = message.graph?.xKey ?? Object.keys(rows[0])[0] ?? "";
                const yk = message.graph?.yKey ?? Object.keys(rows[0])[1] ?? Object.keys(rows[0])[0] ?? "";
                return {
                  showChart: true,
                  chartType,
                  xKey: xk || null,
                  yKey: yk || null,
                  title: message.graph?.title ?? message.naturalQuery ?? "",
                  labels: rows.map((row) => String(row[xk] ?? "")),
                  values: rows.map((row) => Number(row[yk] ?? 0)),
                  data: rows.map((row) => {
                    const mapped: Record<string, string | number> = {};
                    Object.keys(row).forEach((k) => {
                      const v = row[k];
                      mapped[k] = typeof v === "number" ? v : String(v ?? "");
                    });
                    return mapped;
                  }),
                };
              })()
              : undefined;

          // ── User bubble ────────────────────────────────────────────────────
          if (message.role === "user") {
            return (
              <Box
                key={message.id}
                sx={{ display: "flex", justifyContent: "flex-end", py: 1.25 }}
              >
                <Box
                  sx={{
                    maxWidth: { xs: "92%", md: "70%" }, display: "flex",
                    flexDirection: "column", alignItems: "flex-end",
                  }}
                >
                  {message.timestamp ? (
                    <Typography
                      sx={{ mb: 0.5, mr: 1.25, color: secondaryText, fontSize: "0.88rem" }}
                    >
                      {formatMessageTime(message.timestamp)}
                    </Typography>
                  ) : null}
                  <Paper
                    elevation={0}
                    sx={{
                      maxWidth: "100%", px: 2.25, py: 1.35, borderRadius: "38px",
                      background: isDark ? "#343434" : "#edf1f6",
                      border: `1px solid ${borderColor}`,
                    }}
                  >
                    <Typography
                      sx={{
                        fontFamily: chatFontFamily, lineHeight: 1.7,
                        color: isDark ? "#f5f7fa" : pageText,
                        whiteSpace: "pre-wrap", wordBreak: "break-word",
                        fontSize: "0.98rem",
                      }}
                    >
                      {message.content}
                    </Typography>
                  </Paper>
                </Box>
              </Box>
            );
          }

          // ── Assistant bubble ───────────────────────────────────────────────
          return (
            <Box key={message.id} sx={{ py: 2.25 }}>
              <Box
                sx={{
                  maxWidth: "980px", mx: "auto", px: { xs: 2, md: 3 },
                  display: "flex", alignItems: "flex-start", gap: 1.5,
                }}
              >
                {/* Avatar */}
                <Box
                  sx={{
                    width: 40, height: 40, borderRadius: "50%", display: "grid",
                    placeItems: "center", flexShrink: 0,
                    background: isDark ? "#2d2d2d" : "#eef3fb",
                    border: `1px solid ${borderColor}`, color: secondaryText,
                  }}
                >
                  <SmartToyOutlinedIcon sx={{ fontSize: 18 }} />
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {/* Header */}
                  <Box
                    sx={{
                      display: "flex", alignItems: "center",
                      justifyContent: "space-between", gap: 2, mb: 0.8,
                    }}
                  >
                    <Typography
                      sx={{
                        color: secondaryText, fontWeight: 700,
                        fontFamily: chatFontFamily, fontSize: "1.05rem",
                      }}
                    >
                      Query AI
                    </Typography>
                    {message.timestamp ? (
                      <Typography
                        sx={{ color: secondaryText, fontSize: "0.88rem", flexShrink: 0 }}
                      >
                        {formatMessageTime(message.timestamp)}
                      </Typography>
                    ) : null}
                  </Box>

                  {/* Response card */}
                  <Box
                    sx={{
                      fontFamily: chatFontFamily, lineHeight: 1.75,
                      color: isDark ? "#f5f7fa" : "#2f4c72", fontSize: "0.98rem",
                      p: 2, borderRadius: 3,
                      background: isDark ? "#202020" : "#fffdfa",
                      border: `1px solid ${borderColor}`,
                    }}
                  >
                    {/* Explanation */}
	                  {message.explanation ? (
                      <Typography
                        sx={{
                          fontFamily: chatFontFamily, lineHeight: 1.75,
                          color: isDark ? "#d6dae0" : "#2f4c72",
                          whiteSpace: "pre-wrap", wordBreak: "break-word",
                          fontSize: "0.98rem", mb: 2,
                        }}
                      >
                        {message.explanation}
                      </Typography>
	                    ) : null}

	                    {message.subjectArea || message.finalQuestion ? (
	                      <Box
	                        sx={{
	                          mb: 2,
	                          px: 1.5,
	                          py: 1,
	                          borderRadius: 2,
	                          background: isDark ? "rgba(143,176,221,0.10)" : "#f4f8fd",
	                          border: `1px solid ${borderColor}`,
	                        }}
	                      >
	                        {message.subjectArea ? (
	                          <>
	                            <Typography
	                              sx={{
	                                color: secondaryText,
	                                fontSize: "0.72rem",
	                                fontWeight: 700,
	                                textTransform: "uppercase",
	                                mb: 0.35,
	                              }}
	                            >
	                              Subject area
	                            </Typography>
	                            <Typography
	                              sx={{
	                                color: isDark ? "#d6dae0" : "#2f4c72",
	                                fontFamily: chatFontFamily,
	                                fontSize: "0.94rem",
	                                lineHeight: 1.55,
	                                mb: message.finalQuestion ? 1.1 : 0,
	                                whiteSpace: "pre-wrap",
	                                wordBreak: "break-word",
	                              }}
	                            >
	                              {message.subjectArea}
	                            </Typography>
	                          </>
	                        ) : null}
	                        {message.finalQuestion ? (
	                          <>
	                            <Typography
	                              sx={{
	                                color: secondaryText,
	                                fontSize: "0.72rem",
	                                fontWeight: 700,
	                                textTransform: "uppercase",
	                                mb: 0.35,
	                              }}
	                            >
	                              Generated question
	                            </Typography>
	                            <Typography
	                              sx={{
	                                color: isDark ? "#d6dae0" : "#2f4c72",
	                                fontFamily: chatFontFamily,
	                                fontSize: "0.94rem",
	                                lineHeight: 1.55,
	                                whiteSpace: "pre-wrap",
	                                wordBreak: "break-word",
	                              }}
	                            >
	                              {message.finalQuestion}
	                            </Typography>
	                          </>
	                        ) : null}
	                      </Box>
	                    ) : null}
	
	                    {/* Generated SQL */}
                    <Typography
                      component="pre"
                      sx={{
                        m: 0,
                        fontFamily:
                          '"IBM Plex Mono","SFMono-Regular",Consolas,"Liberation Mono",Menlo,monospace',
                        lineHeight: 1.7,
                        color: isDark ? "#f5f7fa" : "#1e293b",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        fontSize: "0.95rem",
                      }}
                    >
                      {message.content}
                    </Typography>

                    {/* ── BAR CHART (chartType: "bar") ── */}
                    {barChartConfig !== null ? (
                      <FrontendBarChart config={barChartConfig} isDark={isDark} />
                    ) : null}

                    {/* ── LINE / PIE CHART (chartType: "line" | "pie") ── */}
                    {lineOrPieGraph ? (
                      <Box sx={{ mt: 2 }}>
                        <Graph graph={lineOrPieGraph} isDark={isDark} />
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            </Box>
          );
        })}

        {/* Loading */}
        {isLoading ? (
          <Box sx={{ py: 2.25 }}>
            <Box
              sx={{
                maxWidth: "980px", mx: "auto", px: { xs: 2, md: 3 },
                display: "flex", alignItems: "flex-start", gap: 1.5,
              }}
            >
              <Box
                sx={{
                  width: 40, height: 40, borderRadius: "50%", display: "grid",
                  placeItems: "center",
                  background: isDark ? "#2d2d2d" : "#eef3fb",
                  border: `1px solid ${borderColor}`, color: secondaryText,
                }}
              >
                <SmartToyOutlinedIcon sx={{ fontSize: 18 }} />
              </Box>
              <Box sx={{ pt: 0.4 }}>
                <Typography
                  sx={{
                    color: secondaryText, fontFamily: chatFontFamily,
                    fontWeight: 700, mb: 0.5,
                  }}
                >
                  Query AI
                </Typography>
                <Typography sx={{ color: secondaryText, fontFamily: chatFontFamily }}>
                  Generating SQL...
                </Typography>
              </Box>
            </Box>
          </Box>
        ) : null}

        <Box ref={chatBottomRef} />
      </Box>

      {/* Scroll-to-bottom */}
      {messages.length > 0 && showScrollToBottom ? (
        <Box
          sx={{
            position: "sticky", bottom: 88, display: "flex",
            justifyContent: "center", width: "100%", alignSelf: "center",
            zIndex: 6, pointerEvents: "none", mt: "-100px",
          }}
        >
          <IconButton
            onClick={scrollToBottom}
            aria-label="Scroll to latest message"
            sx={{
              pointerEvents: "auto", width: 40, height: 40, color: pageText,
              background: isDark
                ? "rgba(47,47,47,0.96)"
                : "rgba(255,253,250,0.96)",
              border: `1px solid ${borderColor}`,
              boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
              "&:hover": { background: isDark ? "#3a3a3a" : "#ffffff" },
            }}
          >
            <KeyboardArrowDownIcon />
          </IconButton>
        </Box>
      ) : null}
    </Box>
  );
}
