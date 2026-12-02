import * as XLSX from "xlsx";
import { APP_CONFIG } from "../config";
import type {
  CVRPInstance,
  ExcelParseResult,
  OptimizationMode,
} from "../types/cvrp";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const DATASET_COLUMNS = [
  "type",
  "id",
  "lat",
  "lon",
  "capacity",
  "demand",
];
export const REGION = {
  minLat: 12.7,
  maxLat: 13.2,
  minLon: 77.4,
  maxLon: 77.8,
};
export interface Dataset {
  depot: { id: string; lat: number; lon: number };
  riders: { id: string; capacity: number }[];
  orders: { id: string; lat: number; lon: number; demand: number }[];
}
export const TEMPLATE_DATASET: Dataset = {
  depot: { id: "DEPOT", lat: 12.9716, lon: 77.5946 },
  riders: [
    { id: "R001", capacity: 20 },
    { id: "R002", capacity: 20 },
  ],
  orders: [
    { id: "O001", lat: 12.975, lon: 77.595, demand: 2 },
    { id: "O002", lat: 12.982, lon: 77.602, demand: 3 },
  ],
};
function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${label} must be an object.`);
  return value as Record<string, unknown>;
}
function numeric(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  )
    throw new Error(`${label} is required and must be a number.`);
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max)
    throw new Error(`${label} must be between ${min} and ${max}.`);
  return number;
}
function uniqueId(value: unknown, ids: Set<string>, label: string): string {
  if (typeof value !== "string" && typeof value !== "number")
    throw new Error(`${label}: id is required.`);
  const id = String(value).trim();
  if (!id || id.length > 100)
    throw new Error(`${label}: id must contain 1–100 characters.`);
  if (ids.has(id)) throw new Error(`${label}: duplicate id "${id}".`);
  ids.add(id);
  return id;
}
function point(row: Record<string, unknown>, label: string) {
  const lat = numeric(row.lat, `${label} latitude`, -90, 90);
  const lon = numeric(row.lon, `${label} longitude`, -180, 180);
  if (
    lat < REGION.minLat ||
    lat > REGION.maxLat ||
    lon < REGION.minLon ||
    lon > REGION.maxLon
  )
    throw new Error(
      `${label}: coordinates must be inside Bengaluru (latitude 12.7–13.2, longitude 77.4–77.8).`,
    );
  return { lat, lon };
}
export function validateDataset(input: unknown): Dataset {
  const root = record(input, "Dataset");
  if (
    !Array.isArray(root.riders) ||
    root.riders.length < 1 ||
    root.riders.length > APP_CONFIG.MAX_VEHICLES
  )
    throw new Error("Include 1–50 riders.");
  if (
    !Array.isArray(root.orders) ||
    root.orders.length < 1 ||
    root.orders.length > APP_CONFIG.MAX_PICKUPS
  )
    throw new Error("Include 1–500 orders.");
  const depot = record(root.depot, "Depot");
  const riderIds = new Set<string>();
  const orderIds = new Set<string>();
  return {
    depot: {
      id: uniqueId(depot.id, new Set(), "Depot"),
      ...point(depot, "Depot"),
    },
    riders: root.riders.map((value, index) => {
      const label = `Riders row ${index + 2}`;
      const row = record(value, label);
      return {
        id: uniqueId(row.id, riderIds, label),
        capacity: numeric(row.capacity, `${label} capacity (kg)`, 0.001, 1000),
      };
    }),
    orders: root.orders.map((value, index) => {
      const label = `Orders row ${index + 2}`;
      const row = record(value, label);
      return {
        id: uniqueId(row.id, orderIds, label),
        ...point(row, label),
        demand: numeric(row.demand, `${label} demand (kg)`, 0.001, 1000),
      };
    }),
  };
}

// Strict CSV quoting, including commas, escaped quotes and multiline values.
export function parseDatasetCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else cell += char;
    } else if (char === '"') {
      if (cell || closed) throw new Error("Invalid CSV quotation.");
      quoted = true;
    } else if (char === "," || char === "\n" || char === "\r") {
      row.push(cell);
      cell = "";
      closed = false;
      if (char !== ",") {
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
        if (char === "\r" && text[i + 1] === "\n") i++;
      }
    } else {
      if (closed) throw new Error("Unexpected text after a CSV quote.");
      cell += char;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quote.");
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  const headers =
    rows.shift()?.map((value) => value.trim().toLowerCase()) ?? [];
  if (new Set(headers).size !== headers.length)
    throw new Error("CSV: duplicate column names.");
  for (const column of DATASET_COLUMNS)
    if (!headers.includes(column))
      throw new Error(`CSV: missing column "${column}".`);
  if (rows.length > 551)
    throw new Error("Include one depot, 1–50 riders and 1–500 orders.");
  return rows.map((values, index) => {
    if (values.length !== headers.length)
      throw new Error(
        `CSV row ${index + 2}: expected ${headers.length} columns, found ${values.length}.`,
      );
    return Object.fromEntries(headers.map((key, i) => [key, values[i]]));
  });
}
function tableDataset(rows: Record<string, unknown>[]): unknown {
  const depots = [],
    riders = [],
    orders = [];
  for (const [index, row] of rows.entries()) {
    switch (
      String(row.type ?? "")
        .trim()
        .toLowerCase()
    ) {
      case "depot":
        depots.push(row);
        break;
      case "rider":
        riders.push(row);
        break;
      case "order":
        orders.push(row);
        break;
      default:
        throw new Error(
          `CSV row ${index + 2}: type must be depot, rider or order.`,
        );
    }
  }
  if (depots.length !== 1) throw new Error("Include exactly one depot row.");
  return { depot: depots[0], riders, orders };
}
export async function parseDatasetFile(file: File): Promise<Dataset> {
  if (!/\.(xlsx|csv|json)$/i.test(file.name))
    throw new Error("Choose an XLSX, CSV or JSON file.");
  if (file.size === 0) throw new Error("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES)
    throw new Error("Choose a file no larger than 5 MB.");
  if (/\.json$/i.test(file.name)) {
    let input;
    try {
      input = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("Invalid JSON. Check the template and try again.");
    }
    return validateDataset(input);
  }
  if (/\.csv$/i.test(file.name))
    return validateDataset(tableDataset(parseDatasetCsv(await file.text())));
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(await file.arrayBuffer(), {
      type: "array",
      cellFormula: true,
      sheetRows: 502,
    });
  } catch {
    throw new Error(
      "Could not read the Excel workbook. Use an unencrypted .xlsx file.",
    );
  }
  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const [name, limit, columns] of [
    ["Depot", 1, ["id", "lat", "lon"]],
    ["Riders", 50, ["id", "capacity"]],
    ["Orders", 500, ["id", "lat", "lon", "demand"]],
  ] as const) {
    const sheet = workbook.Sheets[name];
    if (!sheet) throw new Error(`Excel needs a sheet named "${name}".`);
    const ref = sheet["!fullref"] ?? sheet["!ref"];
    if (ref && XLSX.utils.decode_range(ref).e.c > 31)
      throw new Error(`${name}: use a compact table with at most 32 columns.`);
    if (ref && XLSX.utils.decode_range(ref).e.r > limit)
      throw new Error(`${name}: maximum ${limit} data rows.`);
    for (const [address, cell] of Object.entries(sheet)) {
      if (address.startsWith("!")) continue;
      if (cell.f || cell.t === "e")
        throw new Error(
          `${name} cell ${address}: use plain values, not formulas or errors.`,
        );
    }
    const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      blankrows: false,
    });
    const headers = (raw.shift() ?? []).map((value) =>
      String(value).trim().toLowerCase(),
    );
    if (new Set(headers).size !== headers.length)
      throw new Error(`${name}: duplicate column names.`);
    for (const column of columns)
      if (!headers.includes(column))
        throw new Error(`${name}: missing column "${column}".`);
    tables[name] = raw.map((values) =>
      Object.fromEntries(headers.map((key, index) => [key, values[index]])),
    );
  }
  if (tables.Depot.length !== 1)
    throw new Error("Depot sheet must contain exactly one depot.");
  return validateDataset({
    depot: tables.Depot[0],
    riders: tables.Riders,
    orders: tables.Orders,
  });
}
export function prepareDataset(
  dataset: Dataset,
  mode: OptimizationMode,
  capacity: number,
  timeSeconds: number,
): ExcelParseResult {
  const vehicles = dataset.riders.map((rider, i) => ({
    id: i + 1,
    name: rider.id,
    capacity: rider.capacity,
  }));
  const customers = dataset.orders.map((order, i) => ({
    ...order,
    name: order.id,
    id: i + 1,
  }));
  const depot = { ...dataset.depot, name: dataset.depot.id, id: 0 };
  const maxCapacity =
    mode === "riders"
      ? capacity
      : Math.max(...vehicles.map((vehicle) => vehicle.capacity));
  const oversized = customers.find((customer) => customer.demand > maxCapacity);
  if (oversized)
    throw new Error(
      `Order ${oversized.name}: demand exceeds ${mode === "riders" ? "the selected rider capacity" : "every uploaded rider's capacity"}.`,
    );
  if (
    mode === "distance" &&
    customers.reduce((sum, order) => sum + order.demand, 0) >
      vehicles.reduce((sum, rider) => sum + rider.capacity, 0)
  )
    throw new Error(
      "Total order demand exceeds the uploaded fleet capacity. Add riders or increase capacity.",
    );
  if (
    mode === "riders" &&
    (!Number.isFinite(capacity) ||
      capacity <= 0 ||
      !Number.isFinite(timeSeconds) ||
      timeSeconds < 3600 ||
      timeSeconds > 43200)
  )
    throw new Error(
      "Choose a positive rider capacity and an available time between 1 and 12 hours.",
    );
  const instance: CVRPInstance = { depot, customers, vehicles };
  return {
    instance,
    errors: [],
    nodes: [
      { id: 0, type: "depot", lat: depot.lat, lng: depot.lon, demand: 0 },
      ...customers.map((order) => ({
        id: order.id,
        type: "pickup" as const,
        lat: order.lat,
        lng: order.lon,
        demand: order.demand,
      })),
    ],
    ...(mode === "riders"
      ? {
          sizingInstance: {
            depot,
            customers,
            vehicleCapacity: capacity,
            maxRouteTimeSeconds: timeSeconds,
          },
        }
      : {}),
  };
}
export function datasetTemplate(format: "xlsx" | "csv" | "json"): Blob {
  if (format === "json")
    return new Blob([JSON.stringify(TEMPLATE_DATASET, null, 2)], {
      type: "application/json",
    });
  if (format === "csv") {
    const rows = [
      { type: "depot", ...TEMPLATE_DATASET.depot },
      ...TEMPLATE_DATASET.riders.map((row) => ({ type: "rider", ...row })),
      ...TEMPLATE_DATASET.orders.map((row) => ({ type: "order", ...row })),
    ] as Record<string, unknown>[];
    return new Blob(
      [
        [
          DATASET_COLUMNS.join(","),
          ...rows.map((row) =>
            DATASET_COLUMNS.map((column) => row[column] ?? "").join(","),
          ),
        ].join("\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    );
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet([TEMPLATE_DATASET.depot]),
    "Depot",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(TEMPLATE_DATASET.riders),
    "Riders",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(TEMPLATE_DATASET.orders),
    "Orders",
  );
  return new Blob([XLSX.write(workbook, { bookType: "xlsx", type: "array" })], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
