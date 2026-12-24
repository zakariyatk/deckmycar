import { CATEGORIES } from "@/data/categories";
import type {
  CategorySlug,
  FitmentKind,
  Product,
  ProductSpec,
  StockStatus,
} from "../types";
import { normaliseHeader, parseProductDocument, type RawRow } from "./parse";

/* =========================================================================
   Product import: validation
   -------------------------------------------------------------------------
   Turns raw rows into real Product records, or into errors explaining
   exactly what is wrong with a row and where.

   Three rules shape what this will and will not accept:

   1. Compatibility is never inferred. A row that claims to fit specific
      vehicles must list them; a row that says nothing about fitment is
      stored as "unspecified" and the product page says so. The importer
      never guesses from a product's name or category.
   2. Sales figures are never imported. `unitsSold` is derived from real
      orders, so an imported value would be a fabricated sales claim. The
      column is rejected rather than ignored quietly.
   3. A was-price must be a price the product genuinely sold at. It has to
      be higher than the selling price or the row is rejected, so no row can
      manufacture a discount badge.
   ========================================================================= */

export const IMPORT_COLUMNS = [
  { key: "name", required: true, note: "Product name shown to customers." },
  { key: "category", required: true, note: "Category slug or its English name." },
  { key: "price", required: true, note: "Selling price in QAR." },
  { key: "slug", required: false, note: "URL segment. Generated from the name if blank." },
  { key: "id", required: false, note: "Your own id. Generated if blank; reuse it to update a row later." },
  { key: "name_ar", required: false, note: "Arabic name. The English name is used if blank." },
  { key: "brand", required: false, note: "Brand name. Defaults to the store name." },
  { key: "compare_at_price", required: false, note: "Was-price in QAR. Must exceed the selling price." },
  { key: "short_description", required: false, note: "One line, used on cards." },
  { key: "short_description_ar", required: false, note: "Arabic one-liner." },
  { key: "description", required: false, note: "Full description." },
  { key: "features", required: false, note: "Bullet points, separated by |" },
  { key: "specs", required: false, note: "Label: Value pairs, separated by |" },
  { key: "fitment_kind", required: false, note: "universal, vehicle_specific or unspecified." },
  { key: "fitment_note", required: false, note: "Compatibility note from the supplier's own sheet." },
  { key: "fitment_vehicles", required: false, note: "Make Model YYYY-YYYY, separated by |" },
  { key: "images", required: false, note: "Image URLs or /products/... paths, separated by |" },
  { key: "video", required: false, note: "One .mp4 or .webm file. Not a YouTube link." },
  { key: "stock", required: false, note: "in_stock, low_stock, out_of_stock or preorder." },
  { key: "listed_at", required: false, note: "ISO date. Drives New Arrivals. Defaults to today." },
  { key: "featured", required: false, note: "yes / no" },
  { key: "best_seller", required: false, note: "yes / no" },
  { key: "supplier_name", required: false, note: "Private. Never shown to customers." },
  { key: "supplier_sku", required: false, note: "Private." },
  { key: "supplier_url", required: false, note: "Private." },
  { key: "supplier_cost_qar", required: false, note: "Private. Landed cost per unit." },
  { key: "supplier_lead_time_days", required: false, note: "Private. Supplier's stated dispatch window." },
] as const;

const KNOWN_KEYS = new Set<string>(IMPORT_COLUMNS.map((c) => c.key));

/**
 * Columns that are refused rather than ignored, because accepting them
 * would mean publishing a figure the store cannot stand behind.
 */
const REFUSED_KEYS: Record<string, string> = {
  units_sold:
    "Units sold is counted from real orders and cannot be imported.",
  sales: "Sales figures are counted from real orders and cannot be imported.",
  rating: "Ratings come from real customer reviews and cannot be imported.",
  reviews: "Reviews must be left by real customers and cannot be imported.",
  review_count:
    "Review counts come from real customer reviews and cannot be imported.",
  is_demo:
    "Imported products are treated as real inventory; the demo flag is not importable.",
};

/** Hosts next.config.ts allows next/image to load from. */
/**
 * Must mirror images.remotePatterns in next.config.ts. When the two drift,
 * the importer warns about images that load perfectly well, or stays quiet
 * about ones that cannot — and a warning nobody can trust is worse than
 * none, because people learn to scroll past it.
 */
export const ALLOWED_IMAGE_HOSTS = [
  "images.unsplash.com",
  "*.supabase.co",
  "*.cjdropshipping.com",
];

const CATEGORY_LOOKUP = new Map<string, CategorySlug>();
for (const category of CATEGORIES) {
  CATEGORY_LOOKUP.set(category.slug, category.slug);
  CATEGORY_LOOKUP.set(normaliseHeader(category.name).replace(/_/g, "-"), category.slug);
}

const STOCK_VALUES: StockStatus[] = [
  "in_stock",
  "low_stock",
  "out_of_stock",
  "preorder",
];
const FITMENT_VALUES: FitmentKind[] = ["universal", "vehicle_specific", "unspecified"];

export interface RowIssue {
  /** 1-based row number as the author sees it, header row excluded. */
  row: number;
  column: string | null;
  message: string;
}

export interface PreparedRow {
  row: number;
  product: Product;
  /** "create" for a new product, "update" when it replaces an imported one. */
  action: "create" | "update";
  warnings: RowIssue[];
}

export interface ImportPlan {
  prepared: PreparedRow[];
  errors: RowIssue[];
  warnings: RowIssue[];
  /** Columns in the document that the importer does not use. */
  ignoredColumns: string[];
  totalRows: number;
  format: "csv" | "json";
  /** Set when the document could not be read at all. */
  fatal: string | null;
}

export interface ExistingCatalogue {
  /** Slug -> whether that product came from the seeded sample data. */
  slugs: Map<string, { id: string; isDemo: boolean }>;
  /** Ids already in use, same shape. */
  ids: Map<string, { slug: string; isDemo: boolean }>;
}

/* --- Field readers -------------------------------------------------------- */

function text(row: RawRow, key: string): string {
  return (row[key] ?? "").trim();
}

function splitList(value: string): string[] {
  return value
    .split(/\s*\|\s*|\s*\n\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseBoolean(value: string): boolean | null {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (["yes", "y", "true", "1"].includes(v)) return true;
  if (["no", "n", "false", "0"].includes(v)) return false;
  return null;
}

function parseMoney(value: string): number | null {
  const cleaned = value.replace(/[^\d.-]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function parseSpecs(value: string): ProductSpec[] {
  return splitList(value)
    .map((part) => {
      const at = part.indexOf(":");
      if (at === -1) return null;
      const label = part.slice(0, at).trim();
      const specValue = part.slice(at + 1).trim();
      if (!label || !specValue) return null;
      return { label, value: specValue };
    })
    .filter((s): s is ProductSpec => s !== null);
}

/**
 * Reads "Toyota Land Cruiser 2015-2022". The make is the first word, the
 * years are the trailing range, and everything between is the model. A part
 * that does not carry a year range is rejected by the caller rather than
 * guessed at.
 */
function parseVehicle(
  part: string,
): { make: string; model: string; yearFrom: number; yearTo: number } | null {
  const match = part.match(/^(.*?)[\s,]+((?:19|20)\d{2})\s*(?:-|–|to)\s*((?:19|20)\d{2})$/i);
  if (!match) return null;
  const words = match[1].trim().split(/\s+/);
  if (words.length < 2) return null;
  const yearFrom = Number(match[2]);
  const yearTo = Number(match[3]);
  if (yearTo < yearFrom) return null;
  return {
    make: words[0],
    model: words.slice(1).join(" "),
    yearFrom,
    yearTo,
  };
}

/* --- Row validation ------------------------------------------------------- */

function prepareRow(
  raw: RawRow,
  rowNumber: number,
  existing: ExistingCatalogue,
  seenSlugs: Map<string, number>,
  seenIds: Map<string, number>,
  defaults: { brand: string; today: string },
): { prepared?: PreparedRow; errors: RowIssue[] } {
  const errors: RowIssue[] = [];
  const warnings: RowIssue[] = [];
  const fail = (column: string | null, message: string) =>
    errors.push({ row: rowNumber, column, message });
  const warn = (column: string | null, message: string) =>
    warnings.push({ row: rowNumber, column, message });

  for (const [key, message] of Object.entries(REFUSED_KEYS)) {
    if (text(raw, key)) fail(key, message);
  }

  const name = text(raw, "name");
  if (name.length < 2) fail("name", "A product name is required.");

  const categoryRaw = text(raw, "category");
  const category = CATEGORY_LOOKUP.get(
    normaliseHeader(categoryRaw).replace(/_/g, "-"),
  );
  if (!categoryRaw) fail("category", "A category is required.");
  else if (!category) {
    fail(
      "category",
      `"${categoryRaw}" is not one of the store's categories. Use one of: ${CATEGORIES.map((c) => c.slug).join(", ")}.`,
    );
  }

  const price = parseMoney(text(raw, "price"));
  if (price === null) fail("price", "A selling price in QAR is required.");
  else if (price <= 0) fail("price", "The selling price must be above zero.");

  const compareRaw = text(raw, "compare_at_price");
  let compareAtPrice: number | null = null;
  if (compareRaw) {
    const parsed = parseMoney(compareRaw);
    if (parsed === null) fail("compare_at_price", "The was-price is not a number.");
    else if (price !== null && parsed <= price) {
      fail(
        "compare_at_price",
        "The was-price must be higher than the selling price. Leave it blank if the product never sold for more.",
      );
    } else compareAtPrice = parsed;
  }

  const slug = slugify(text(raw, "slug") || name);
  if (!slug) fail("slug", "Could not build a URL slug from this name. Set one explicitly.");

  const id = text(raw, "id") || (slug ? `imp-${slug}`.slice(0, 90) : "");

  // Within-document duplicates.
  const slugTwin = seenSlugs.get(slug);
  if (slugTwin) fail("slug", `Duplicate slug "${slug}" — row ${slugTwin} already uses it.`);
  const idTwin = seenIds.get(id);
  if (idTwin) fail("id", `Duplicate id "${id}" — row ${idTwin} already uses it.`);

  // Conflicts with what is already in the catalogue.
  let action: "create" | "update" = "create";
  const existingBySlug = existing.slugs.get(slug);
  const existingById = existing.ids.get(id);
  if (existingBySlug?.isDemo || existingById?.isDemo) {
    fail(
      "slug",
      `"${slug}" is used by a sample product. Choose another slug, or tick "remove the sample products" below.`,
    );
  } else if (existingBySlug || existingById) {
    action = "update";
    if (existingBySlug && existingById && existingBySlug.id !== id) {
      fail(
        "id",
        `This slug and this id belong to two different products already in the catalogue.`,
      );
    }
  }

  const stockRaw = normaliseHeader(text(raw, "stock")) as StockStatus;
  let stock: StockStatus = "in_stock";
  if (text(raw, "stock")) {
    if (!STOCK_VALUES.includes(stockRaw)) {
      fail("stock", `Stock must be one of: ${STOCK_VALUES.join(", ")}.`);
    } else stock = stockRaw;
  }

  // Fitment. Never inferred — see the rules at the top of this file.
  const fitmentKindRaw = normaliseHeader(text(raw, "fitment_kind")) as FitmentKind;
  let fitmentKind: FitmentKind = "unspecified";
  if (text(raw, "fitment_kind")) {
    if (!FITMENT_VALUES.includes(fitmentKindRaw)) {
      fail("fitment_kind", `Fitment must be one of: ${FITMENT_VALUES.join(", ")}.`);
    } else fitmentKind = fitmentKindRaw;
  }

  const vehicleParts = splitList(text(raw, "fitment_vehicles"));
  const vehicles: Array<{ make: string; model: string; yearFrom: number; yearTo: number }> = [];
  for (const part of vehicleParts) {
    const vehicle = parseVehicle(part);
    if (!vehicle) {
      fail(
        "fitment_vehicles",
        `Could not read "${part}". Use "Make Model YYYY-YYYY", for example "Toyota Land Cruiser 2016-2021".`,
      );
      continue;
    }
    vehicles.push(vehicle);
  }

  if (fitmentKind === "vehicle_specific" && vehicles.length === 0) {
    fail(
      "fitment_vehicles",
      "A vehicle-specific product must list the vehicles it fits. Compatibility is never guessed.",
    );
  }
  if (fitmentKind !== "vehicle_specific" && vehicles.length > 0) {
    fail(
      "fitment_kind",
      'Vehicles were listed, so fitment_kind must be "vehicle_specific".',
    );
  }
  if (fitmentKind === "unspecified" && !text(raw, "fitment_note")) {
    warn(
      "fitment_kind",
      "No fitment data: the product page will say compatibility is not specified.",
    );
  }

  const images = splitList(text(raw, "images"));
  for (const image of images) {
    if (image.startsWith("/")) continue;
    let host: string;
    try {
      const url = new URL(image);
      if (url.protocol !== "https:") {
        fail("images", `"${image}" must be an https URL.`);
        continue;
      }
      host = url.hostname;
    } catch {
      fail("images", `"${image}" is not a valid URL.`);
      continue;
    }
    const allowed = ALLOWED_IMAGE_HOSTS.some((pattern) =>
      pattern.startsWith("*.")
        ? host.endsWith(pattern.slice(1))
        : host === pattern,
    );
    if (!allowed) {
      warn(
        "images",
        `${host} is not in next.config.ts images.remotePatterns, so this image will not load until it is added.`,
      );
    }
  }
  if (images.length === 0) {
    warn("images", "No image: the product will show branded placeholder artwork.");
  }

  // A video is a file the page plays, not an embed. An embed would pull a
  // third-party player, and its tracking, onto every product page.
  const videoRaw = text(raw, "video");
  let video: string | null = null;
  if (videoRaw) {
    const looksEmbedded = /youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|dailymotion/i.test(
      videoRaw,
    );
    if (looksEmbedded) {
      fail(
        "video",
        `"${videoRaw}" is a video page, not a video file. Download the clip and host it yourself, then give the .mp4 or .webm URL.`,
      );
    } else if (!/\.(mp4|webm)(\?|$)/i.test(videoRaw)) {
      fail("video", `"${videoRaw}" must end in .mp4 or .webm.`);
    } else if (videoRaw.startsWith("/")) {
      video = videoRaw;
    } else {
      try {
        const url = new URL(videoRaw);
        if (url.protocol !== "https:") {
          fail("video", `"${videoRaw}" must be an https URL.`);
        } else {
          video = url.toString();
          warn(
            "video",
            "Video is loaded from another host. A file under /products/ in this project is faster and cannot disappear.",
          );
        }
      } catch {
        fail("video", `"${videoRaw}" is not a valid URL or path.`);
      }
    }
  }

  const listedRaw = text(raw, "listed_at");
  let listedAt = defaults.today;
  if (listedRaw) {
    const parsed = new Date(listedRaw);
    if (Number.isNaN(parsed.getTime())) {
      fail("listed_at", `"${listedRaw}" is not a date. Use YYYY-MM-DD.`);
    } else listedAt = parsed.toISOString();
  }

  const featured = parseBoolean(text(raw, "featured"));
  if (text(raw, "featured") && featured === null) {
    fail("featured", 'Use "yes" or "no".');
  }
  const bestSeller = parseBoolean(text(raw, "best_seller"));
  if (text(raw, "best_seller") && bestSeller === null) {
    fail("best_seller", 'Use "yes" or "no".');
  }

  const supplierCostRaw = text(raw, "supplier_cost_qar");
  let costQar = 0;
  if (supplierCostRaw) {
    const parsed = parseMoney(supplierCostRaw);
    if (parsed === null || parsed < 0) {
      fail("supplier_cost_qar", "The supplier cost is not a number.");
    } else {
      costQar = parsed;
      if (price !== null && parsed >= price) {
        warn(
          "supplier_cost_qar",
          `Cost ${parsed} QAR is not below the selling price ${price} QAR, so this product loses money on every sale.`,
        );
      }
    }
  }

  const leadRaw = text(raw, "supplier_lead_time_days");
  let leadTimeDays: number | null = null;
  if (leadRaw) {
    const parsed = Number(leadRaw.replace(/[^\d]/g, ""));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      fail("supplier_lead_time_days", "Lead time must be a whole number of days.");
    } else leadTimeDays = parsed;
  }

  const supplierUrlRaw = text(raw, "supplier_url");
  let supplierUrl: string | null = null;
  if (supplierUrlRaw) {
    try {
      const url = new URL(supplierUrlRaw);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("scheme");
      supplierUrl = url.toString();
    } catch {
      fail("supplier_url", "The supplier URL is not a valid http(s) address.");
    }
  }

  if (errors.length > 0) return { errors };

  const shortDescription = text(raw, "short_description");
  const description = text(raw, "description");

  const product: Product = {
    // Filled in from the supplier's API afterwards, not from the file: an
    // operator typing a spreadsheet does not have these to hand.
    supplierReviews: [],
    id,
    slug,
    name,
    nameAr: text(raw, "name_ar") || name,
    category: category as CategorySlug,
    brand: text(raw, "brand") || defaults.brand,
    price: price as number,
    compareAtPrice,
    shortDescription,
    shortDescriptionAr: text(raw, "short_description_ar") || shortDescription,
    description: description || shortDescription,
    features: splitList(text(raw, "features")),
    specs: parseSpecs(text(raw, "specs")),
    fitment: {
      kind: fitmentKind,
      note: text(raw, "fitment_note") || null,
      vehicles,
    },
    images,
    video,
    stock,
    listedAt,
    featured: featured ?? false,
    bestSeller: bestSeller ?? false,
    // Never imported: this is counted from real orders.
    unitsSold: 0,
    // Imported rows are real inventory, not sample data.
    isDemo: false,
    supplier: {
      name: text(raw, "supplier_name"),
      sku: text(raw, "supplier_sku"),
      url: supplierUrl,
      costQar,
      leadTimeDays,
    },
  };

  return { prepared: { row: rowNumber, product, action, warnings }, errors: [] };
}

/* --- Document validation -------------------------------------------------- */

export function buildImportPlan(
  document: string,
  existing: ExistingCatalogue,
  defaults: { brand: string; today?: string },
): ImportPlan {
  const parsed = parseProductDocument(document);
  const base: ImportPlan = {
    prepared: [],
    errors: [],
    warnings: [],
    ignoredColumns: [],
    totalRows: parsed.rows.length,
    format: parsed.format,
    fatal: parsed.error,
  };
  if (parsed.error) return base;
  if (parsed.rows.length === 0) {
    return { ...base, fatal: "No product rows were found below the header row." };
  }

  const ignored = new Set<string>();
  for (const row of parsed.rows) {
    for (const key of Object.keys(row)) {
      if (!KNOWN_KEYS.has(key) && !(key in REFUSED_KEYS)) ignored.add(key);
    }
  }

  const today = defaults.today ?? new Date().toISOString();
  const seenSlugs = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const prepared: PreparedRow[] = [];
  const errors: RowIssue[] = [];
  const warnings: RowIssue[] = [];

  parsed.rows.forEach((row, index) => {
    const rowNumber = index + 1;
    const result = prepareRow(row, rowNumber, existing, seenSlugs, seenIds, {
      brand: defaults.brand,
      today,
    });
    if (result.prepared) {
      prepared.push(result.prepared);
      warnings.push(...result.prepared.warnings);
      seenSlugs.set(result.prepared.product.slug, rowNumber);
      seenIds.set(result.prepared.product.id, rowNumber);
    }
    errors.push(...result.errors);
  });

  return {
    prepared,
    errors,
    warnings,
    ignoredColumns: [...ignored].sort(),
    totalRows: parsed.rows.length,
    format: parsed.format,
    fatal: null,
  };
}

/** The example file offered for download, kept in step with IMPORT_COLUMNS. */
export function templateCsv(): string {
  const example: Record<string, string> = {
    name: "Aurora Wireless CarPlay Screen",
    category: "car-electronics",
    price: "749",
    name_ar: "شاشة أورورا اللاسلكية",
    brand: "Aurora",
    compare_at_price: "899",
    short_description: "9-inch wireless CarPlay and Android Auto display.",
    short_description_ar: "شاشة لاسلكية مقاس 9 بوصات للسيارة",
    description:
      "A 9-inch IPS touchscreen that adds wireless CarPlay and Android Auto to any car with a 12V socket.",
    features:
      "Wireless CarPlay | Wireless Android Auto | 1280x720 IPS panel | Bluetooth 5.2",
    specs: "Screen size: 9 inches | Resolution: 1280x720 | Power: 12V",
    fitment_kind: "universal",
    fitment_note: "Any 12V vehicle with a windscreen or dashboard mount",
    images: "/products/aurora-carplay-1.jpg | /products/aurora-carplay-2.jpg",
    video: "/products/aurora-carplay.mp4",
    stock: "in_stock",
    listed_at: "2026-01-15",
    featured: "yes",
    best_seller: "no",
    supplier_name: "Example Trading Co.",
    supplier_sku: "AUR-CP9-01",
    supplier_url: "https://example-supplier.com/item/123",
    supplier_cost_qar: "310",
    supplier_lead_time_days: "7",
    // id and slug are deliberately blank: both are generated from the name.
  };

  const escape = (value: string) =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

  const header = IMPORT_COLUMNS.map((c) => c.key).join(",");
  const row = IMPORT_COLUMNS.map((c) => escape(example[c.key] ?? "")).join(",");
  return `${header}\n${row}\n`;
}
