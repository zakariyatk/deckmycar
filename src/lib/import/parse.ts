/* =========================================================================
   Tabular parsing for the product importer
   -------------------------------------------------------------------------
   Turns a pasted or uploaded CSV / JSON document into plain string-keyed
   rows. Nothing here knows what a product is: validation lives in
   ./products.ts, so the two can be reasoned about separately.

   The CSV reader follows RFC 4180: double quotes around fields that contain
   a comma, a newline or a quote, and "" for a literal quote inside a quoted
   field. Spreadsheet exports from Excel, Numbers and Google Sheets all
   produce this.
   ========================================================================= */

export type RawRow = Record<string, string>;

export interface ParseResult {
  rows: RawRow[];
  /** Column headers in the order they appeared, for echoing back. */
  headers: string[];
  format: "csv" | "json";
  error: string | null;
}

/** Strips a UTF-8 byte-order mark, which Excel writes and JSON.parse rejects. */
function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Splits CSV text into rows of raw cells. */
export function parseCsvCells(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    // A trailing newline produces one empty cell; that is not a row.
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"' && field === "") {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      pushField();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      // CRLF or a lone CR both end the row.
      pushRow();
      i += text[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  if (field !== "" || row.length > 0) pushRow();
  return rows;
}

/**
 * Normalises a header cell to a lookup key: lower case, non-alphanumerics
 * collapsed to underscores. So "Compare at price", "compare_at_price" and
 * "compareAtPrice" all arrive as `compare_at_price`.
 */
export function normaliseHeader(header: string): string {
  return header
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function rowsFromCsv(text: string): ParseResult {
  const cells = parseCsvCells(text);
  if (cells.length === 0) {
    return { rows: [], headers: [], format: "csv", error: "The file is empty." };
  }

  const rawHeaders = cells[0].map((h) => h.trim());
  const headers = rawHeaders.map(normaliseHeader);
  if (headers.every((h) => h === "")) {
    return {
      rows: [],
      headers: [],
      format: "csv",
      error: "The first row must be a header row naming each column.",
    };
  }

  const rows: RawRow[] = [];
  for (const cell of cells.slice(1)) {
    // Skip blank lines rather than reporting them as broken rows.
    if (cell.every((c) => c.trim() === "")) continue;
    const row: RawRow = {};
    headers.forEach((key, index) => {
      if (key) row[key] = (cell[index] ?? "").trim();
    });
    rows.push(row);
  }

  return { rows, headers: rawHeaders, format: "csv", error: null };
}

function rowsFromJson(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return {
      rows: [],
      headers: [],
      format: "json",
      error: `That is not valid JSON: ${(err as Error).message}`,
    };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { products?: unknown }).products)
      ? ((parsed as { products: unknown[] }).products)
      : null;

  if (!list) {
    return {
      rows: [],
      headers: [],
      format: "json",
      error: 'JSON must be an array of products, or an object with a "products" array.',
    };
  }

  const headerSet = new Set<string>();
  const rows: RawRow[] = [];

  for (const entry of list) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return {
        rows: [],
        headers: [],
        format: "json",
        error: "Every item in the array must be an object describing one product.",
      };
    }
    const row: RawRow = {};
    for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
      const normalised = normaliseHeader(key);
      if (!normalised) continue;
      headerSet.add(normalised);
      row[normalised] = stringifyJsonValue(value);
    }
    rows.push(row);
  }

  return { rows, headers: [...headerSet], format: "json", error: null };
}

/**
 * Flattens a JSON value to the same pipe-separated string shape the CSV
 * columns use, so both formats hit identical validation.
 */
function stringifyJsonValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item === null || item === undefined) return "";
        if (typeof item === "object") {
          const obj = item as Record<string, unknown>;
          // { label, value } specs and { make, model, yearFrom, yearTo }
          // vehicles are the two shapes we expect.
          if ("label" in obj && "value" in obj) return `${obj.label}: ${obj.value}`;
          if ("make" in obj && "model" in obj) {
            const years =
              obj.yearFrom && obj.yearTo ? ` ${obj.yearFrom}-${obj.yearTo}` : "";
            return `${obj.make} ${obj.model}${years}`;
          }
          return JSON.stringify(item);
        }
        return String(item);
      })
      .filter(Boolean)
      .join(" | ");
  }
  if (typeof value === "object") {
    // A nested object (fitment, supplier) is flattened by the caller via its
    // own keys; anything else is kept as JSON so nothing is silently lost.
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Flattens one level of nesting in JSON rows, so `{"supplier":{"sku":"X"}}`
 * is read as `supplier_sku`. Applied before validation.
 */
export function flattenJsonRow(row: RawRow): RawRow {
  const out: RawRow = {};
  for (const [key, value] of Object.entries(row)) {
    if (!value.startsWith("{")) {
      out[key] = value;
      continue;
    }
    let nested: unknown;
    try {
      nested = JSON.parse(value);
    } catch {
      out[key] = value;
      continue;
    }
    if (typeof nested !== "object" || nested === null || Array.isArray(nested)) {
      out[key] = value;
      continue;
    }
    for (const [innerKey, innerValue] of Object.entries(nested as Record<string, unknown>)) {
      out[`${key}_${normaliseHeader(innerKey)}`] = stringifyJsonValue(innerValue);
    }
  }
  return out;
}

/** Detects the format from the text itself and parses it. */
export function parseProductDocument(input: string): ParseResult {
  const text = stripBom(input).trim();
  if (!text) {
    return { rows: [], headers: [], format: "csv", error: "There is nothing to import." };
  }

  const looksLikeJson = text.startsWith("[") || text.startsWith("{");
  if (looksLikeJson) {
    const result = rowsFromJson(text);
    if (result.error) return result;
    return { ...result, rows: result.rows.map(flattenJsonRow) };
  }
  return rowsFromCsv(text);
}
