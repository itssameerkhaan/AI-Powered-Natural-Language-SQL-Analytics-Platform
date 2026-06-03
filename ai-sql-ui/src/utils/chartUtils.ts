import type { GraphPayload } from "../api/chatApi";

type TableRow = Record<string, unknown>;

interface GraphSource {
  natural_query?: string;
  generated_sql?: string;
  explanation?: string;
  graph?: GraphPayload;
  table?: TableRow[];
}

function isNumericLike(value: unknown): boolean {
  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (typeof value === "string") {
    const normalized = value.trim().replace(/,/g, "");
    return normalized !== "" && Number.isFinite(Number(normalized));
  }

  return false;
}

function getChartableKeys(table: TableRow[]): { xKey: string; yKey: string } | undefined {
  const firstRow = table[0];
  if (!firstRow) {
    return undefined;
  }

  const keys = Object.keys(firstRow);
  const numericKeys = keys.filter((key) =>
    table.some((row) => row[key] !== null && row[key] !== undefined && row[key] !== "") &&
    table.every((row) => {
      const value = row[key];
      return value === null || value === undefined || value === "" || isNumericLike(value);
    })
  );
  const categoryKeys = keys.filter((key) => !numericKeys.includes(key));

  if (!categoryKeys.length || !numericKeys.length) {
    return undefined;
  }

  return { xKey: categoryKeys[0], yKey: numericKeys[0] };
}

function buildGraphFromTable(title: string, table?: TableRow[]): GraphPayload | undefined {
  if (!Array.isArray(table) || table.length === 0) {
    return undefined;
  }

  const chartKeys = getChartableKeys(table);
  if (chartKeys) {
    const { xKey, yKey } = chartKeys;

    return {
      showChart: true,
      chartType: "bar",
      xKey,
      yKey,
      title,
      labels: table.map((row) => String(row[xKey] ?? "")),
      values: table.map((row) => Number(row[yKey] ?? 0)),
      data: table as Array<Record<string, string | number>>,
    };
  }

  const firstRow = table[0];
  const keys = Object.keys(firstRow);
  if (keys.length === 1 && isNumericLike(firstRow[keys[0]])) {
    const yKey = keys[0];
    const value = Number(String(firstRow[yKey] ?? 0).replace(/,/g, ""));

    return {
      showChart: true,
      chartType: "bar",
      xKey: "label",
      yKey,
      title,
      labels: ["Result"],
      values: [value],
      data: [{ label: "Result", [yKey]: value }],
    };
  }

  return undefined;
}

function buildGraphFromComparisonExplanation(
  title: string,
  naturalQuery?: string,
  explanation?: string,
  generatedSql?: string
): GraphPayload | undefined {
  if (!explanation) {
    return undefined;
  }

  const batchIds = Array.from(
    new Set((naturalQuery ?? generatedSql ?? "").match(/\b\d{6,}\b/g) ?? [])
  );

  if (batchIds.length < 2) {
    return undefined;
  }

  const pairs = batchIds
    .map((batchId) => {
      const exactPattern = new RegExp(
        `batch\\s*${batchId}[^\\d-]{0,40}(-?\\d+(?:\\.\\d+)?)|(-?\\d+(?:\\.\\d+)?)\\s+(?:containers?|records?|rows?|items?)[^.\\n]{0,40}batch\\s*${batchId}`,
        "i"
      );
      const match = explanation.match(exactPattern);
      const value = match?.[1] ?? match?.[2];

      if (!value) {
        return undefined;
      }

      return {
        BATCH: batchId,
        CONTAINER_COUNT: Number(value),
      };
    })
    .filter((row): row is { BATCH: string; CONTAINER_COUNT: number } => Boolean(row));

  if (pairs.length < 2) {
    return undefined;
  }

  return {
    showChart: true,
    chartType: "bar",
    xKey: "BATCH",
    yKey: "CONTAINER_COUNT",
    title,
    labels: pairs.map((row) => row.BATCH),
    values: pairs.map((row) => row.CONTAINER_COUNT),
    data: pairs,
  };
}

export function ensureGraphPayload(source: GraphSource): GraphPayload | undefined {
  if (source.graph?.showChart && (source.graph.data?.length || source.graph.values?.length)) {
    return source.graph;
  }

  if (source.graph?.showChart === false) {
    return source.graph;
  }

  const title = source.natural_query || "Query Result";

  return (
    buildGraphFromComparisonExplanation(
      title,
      source.natural_query,
      source.explanation,
      source.generated_sql
    ) ||
    buildGraphFromTable(title, source.table) ||
    source.graph
  );
}
