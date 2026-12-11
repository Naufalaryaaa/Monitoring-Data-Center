const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export const ENV_STYLES = {
  Production: {
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
    dot: "bg-emerald-500",
    bar: "bg-emerald-600",
    hex: "#059669",
  },
  Staging: {
    badge: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    hex: "#D97706",
  },
  Obsolete: {
    badge: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    hex: "#DC2626",
  },
};

export const STATUS_STYLES = {
  Aktif: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  Inactive: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200",
};

export function formatSizeKB(kb) {
  const num = Number(kb);
  if (!Number.isFinite(num) || num <= 0) return "0 KB";
  if (num >= 1024 * 1024) {
    return `${(num / (1024 * 1024)).toFixed(2)} GB`;
  }
  if (num >= 1024) {
    return `${(num / 1024).toFixed(2)} MB`;
  }
  return `${Math.round(num).toLocaleString("id-ID")} KB`;
}

export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "0 B";
  if (num < 1024) return `${num} B`;
  return formatSizeKB(num / 1024);
}

export function formatDateID(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return "-";
  const clean = isoDate.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  const day = Number(dayStr);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return isoDate;
  return `${day} ${MONTHS_ID[monthIdx]} ${year}`;
}

/**
 * Computes delta compared to immediately preceding chronological snapshot of the same filename.
 * Returns a lookup map keyed by record.id.
 */
export function computeSnapshotDeltas(records) {
  const deltas = {};
  if (!Array.isArray(records) || records.length === 0) return deltas;

  const sorted = [...records].sort((a, b) => {
    if (a.filename !== b.filename) return a.filename.localeCompare(b.filename);
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.id - b.id;
  });

  const lastByFile = {};
  for (const rec of sorted) {
    const prev = lastByFile[rec.filename];
    if (!prev) {
      deltas[rec.id] = { prevSizeKB: null, deltaKB: null, deltaPercent: null };
    } else {
      const prevSize = Number(prev.size_kb);
      const curSize = Number(rec.size_kb);
      const deltaKB = curSize - prevSize;
      const deltaPercent =
        prevSize > 0 ? Math.round((deltaKB / prevSize) * 1000) / 10 : null;
      deltas[rec.id] = { prevSizeKB: prevSize, deltaKB, deltaPercent };
    }
    lastByFile[rec.filename] = rec;
  }

  return deltas;
}

/**
 * Returns one latest record per unique filename based on (date, id).
 */
export function getLatestPerDatabase(records) {
  if (!Array.isArray(records)) return [];
  const latestMap = new Map();
  for (const rec of records) {
    const existing = latestMap.get(rec.filename);
    if (
      !existing ||
      rec.date > existing.date ||
      (rec.date === existing.date && rec.id > existing.id)
    ) {
      latestMap.set(rec.filename, rec);
    }
  }
  return Array.from(latestMap.values());
}

/**
 * Composes all filters conjunctively without mutating the source array.
 */
export function filterRecords(records, opts = {}) {
  if (!Array.isArray(records)) return [];
  const {
    search = "",
    environment = "Semua",
    status = "Semua",
    startDate = "",
    endDate = "",
    latestOnly = false,
  } = opts;

  const needle = search.trim().toLowerCase();

  let list = records.filter((item) => {
    if (startDate && item.date < startDate) return false;
    if (endDate && item.date > endDate) return false;
    return true;
  });

  if (latestOnly) {
    list = getLatestPerDatabase(list);
  }

  return list.filter((item) => {
    if (needle) {
      const hay = `${item.filename || ""} ${item.application || ""} ${item.notes || ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    if (environment && environment !== "Semua" && item.environment !== environment) {
      return false;
    }
    if (status && status !== "Semua") {
      const normalizedStatus = item.status || "Inactive";
      if (normalizedStatus !== status) return false;
    }
    return true;
  });
}

function escapeCSVCell(value) {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCSV(records) {
  const headers = [
    "date",
    "filename",
    "application",
    "environment",
    "status",
    "size_kb",
    "notes",
  ];
  const rows = (records || []).map((r) =>
    [
      r.date,
      r.filename,
      r.application,
      r.environment,
      r.status,
      r.size_kb,
      r.notes,
    ]
      .map(escapeCSVCell)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function downloadCSV(records, filename = "database-monitoring-pindad.csv") {
  const csv = buildCSV(records);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
