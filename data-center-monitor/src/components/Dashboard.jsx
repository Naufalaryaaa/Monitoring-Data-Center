import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  FaDatabase,
  FaHdd,
  FaCheckCircle,
  FaExclamationTriangle,
  FaArrowDown,
  FaArrowUp,
  FaRedo,
  FaArrowRight,
} from "react-icons/fa";
import AppLayout from "./AppLayout";
import { fetchDBSizes, fetchAlerts } from "../services/api";
import {
  formatSizeKB,
  formatDateID,
  getLatestPerDatabase,
  filterRecords,
  computeSnapshotDeltas,
  ENV_STYLES,
  STATUS_STYLES,
} from "../utils/format";

const ENV_FILTERS = ["Semua", "Production", "Staging", "Obsolete"];
const ENV_LIST = ["Production", "Staging", "Obsolete"];

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-slate-900 mb-1">
        {formatDateID(label)}
      </div>
      <div className="text-slate-700 tabular-nums">
        Ukuran:{" "}
        <span className="font-semibold text-[#1E3A8A]">
          {formatSizeKB(point.sizeKB)}
        </span>
      </div>
      {point.snapshotCount > 1 && (
        <div className="text-slate-500 mt-0.5 tabular-nums">
          Total dari {point.snapshotCount} snapshot
        </div>
      )}
      {point.filename && (
        <div className="text-slate-500 mt-0.5">
          {point.filename}
          {point.environment ? ` (${point.environment})` : ""}
        </div>
      )}
    </div>
  );
}

function EnvLineTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs space-y-1">
      <div className="font-semibold text-slate-900 mb-1">
        {formatDateID(label)}
      </div>
      {payload.map((entry) => (
        <div
          key={entry.dataKey}
          className="flex items-center justify-between gap-4 tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-slate-900">
            {formatSizeKB(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function TopDBTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-slate-900">{item.filename}</div>
      {item.application && item.application !== "-" && (
        <div className="text-slate-500">{item.application}</div>
      )}
      <div className="mt-1.5 text-slate-700 tabular-nums">
        Ukuran:{" "}
        <span className="font-semibold text-slate-900">
          {formatSizeKB(item.sizeKB)}
        </span>
      </div>
      <div className="text-slate-500 mt-0.5">
        {item.environment || "-"} &middot; {item.status || "Inactive"}
      </div>
    </div>
  );
}

function DonutTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-slate-900">{item.env}</div>
      <div className="mt-1 text-slate-700 tabular-nums">
        Kapasitas:{" "}
        <span className="font-semibold">{formatSizeKB(item.sizeKB)}</span> (
        {item.sharePct}%)
      </div>
      <div className="text-slate-500 tabular-nums">
        Jumlah: {item.count} database
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [records, setRecords] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Composable chart 1 filters
  const [selectedDB, setSelectedDB] = useState("__ALL__");
  const [envFilter, setEnvFilter] = useState("Semua");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadData = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([fetchDBSizes(), fetchAlerts()])
      .then(([sizesData, alertsData]) => {
        setRecords(Array.isArray(sizesData) ? sizesData : []);
        setAlerts(Array.isArray(alertsData) ? alertsData : []);
      })
      .catch((err) => {
        setError(err.message || "Gagal memuat data monitoring.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const latestDBs = useMemo(() => getLatestPerDatabase(records), [records]);
  const deltasById = useMemo(() => computeSnapshotDeltas(records), [records]);

  const uniqueFilenames = useMemo(() => {
    const set = new Set(records.map((r) => r.filename));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  // KPI metrics
  const kpis = useMemo(() => {
    const totalStorageKB = latestDBs.reduce(
      (sum, item) => sum + Number(item.size_kb || 0),
      0
    );
    const prodActiveCount = latestDBs.filter(
      (item) => item.environment === "Production" && item.status === "Aktif"
    ).length;
    return {
      uniqueCount: latestDBs.length,
      totalSnapshots: records.length,
      totalStorageKB,
      prodActiveCount,
      alertCount: alerts.length,
    };
  }, [latestDBs, records.length, alerts.length]);

  // Chart 1: Interactive AreaChart (Total or Specific DB with composable filters)
  const chartSeries = useMemo(() => {
    let filtered = filterRecords(records, {
      environment: envFilter,
      startDate,
      endDate,
    });
    if (selectedDB !== "__ALL__") {
      filtered = filtered.filter((r) => r.filename === selectedDB);
    }

    const chronological = [...filtered].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.id - b.id;
    });

    if (selectedDB === "__ALL__") {
      const byDate = new Map();
      for (const item of chronological) {
        const existing = byDate.get(item.date);
        if (!existing) {
          byDate.set(item.date, {
            date: item.date,
            sizeKB: Number(item.size_kb || 0),
            snapshotCount: 1,
          });
        } else {
          existing.sizeKB += Number(item.size_kb || 0);
          existing.snapshotCount += 1;
        }
      }
      return Array.from(byDate.values());
    }

    return chronological.map((item) => ({
      date: item.date,
      sizeKB: Number(item.size_kb || 0),
      filename: item.filename,
      environment: item.environment,
      snapshotCount: 1,
    }));
  }, [records, selectedDB, envFilter, startDate, endDate]);

  // Chart 2: Multi-series LineChart — cumulative as-of storage per environment across dates
  const envTrendSeries = useMemo(() => {
    if (records.length === 0) return [];
    const chronological = [...records].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.id - b.id;
    });
    const dates = Array.from(new Set(chronological.map((r) => r.date))).sort();
    const latestAsOf = new Map();
    let idx = 0;

    return dates.map((d) => {
      while (idx < chronological.length && chronological[idx].date <= d) {
        latestAsOf.set(chronological[idx].filename, chronological[idx]);
        idx += 1;
      }
      const totals = { date: d, Production: 0, Staging: 0, Obsolete: 0 };
      for (const rec of latestAsOf.values()) {
        if (totals[rec.environment] !== undefined) {
          totals[rec.environment] += Number(rec.size_kb || 0);
        }
      }
      return totals;
    });
  }, [records]);

  // Chart 3: Horizontal BarChart — Top databases ranked by latest size
  const topDBSeries = useMemo(() => {
    return [...latestDBs]
      .sort((a, b) => Number(b.size_kb) - Number(a.size_kb))
      .slice(0, 7)
      .map((item) => ({
        filename: item.filename,
        shortName: item.filename.replace(/\.sql$/i, ""),
        application: item.application,
        environment: item.environment,
        status: item.status,
        sizeKB: Number(item.size_kb || 0),
        color: ENV_STYLES[item.environment]?.hex || "#1E3A8A",
      }));
  }, [latestDBs]);

  // Chart 4: Donut Chart — Storage distribution by Environment
  const envBreakdown = useMemo(() => {
    const groups = {
      Production: { count: 0, sizeKB: 0 },
      Staging: { count: 0, sizeKB: 0 },
      Obsolete: { count: 0, sizeKB: 0 },
    };
    for (const item of latestDBs) {
      if (groups[item.environment]) {
        groups[item.environment].count += 1;
        groups[item.environment].sizeKB += Number(item.size_kb || 0);
      }
    }
    const totalKB = Object.values(groups).reduce((s, g) => s + g.sizeKB, 0);
    return ENV_LIST.map((env) => ({
      env,
      count: groups[env].count,
      sizeKB: groups[env].sizeKB,
      sharePct:
        totalKB > 0 ? Math.round((groups[env].sizeKB / totalKB) * 1000) / 10 : 0,
      color: ENV_STYLES[env].hex,
    }));
  }, [latestDBs]);

  const activeDonutSlices = useMemo(
    () => envBreakdown.filter((e) => e.sizeKB > 0),
    [envBreakdown]
  );

  const hasActiveFilters =
    selectedDB !== "__ALL__" ||
    envFilter !== "Semua" ||
    Boolean(startDate) ||
    Boolean(endDate);

  const resetFilters = () => {
    setSelectedDB("__ALL__");
    setEnvFilter("Semua");
    setStartDate("");
    setEndDate("");
  };

  const recentUploads = useMemo(() => records.slice(0, 5), [records]);

  const scrollToAlerts = () => {
    const el = document.getElementById("alerts-panel");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <AppLayout
      title="Dashboard"
      subtitle="Pemantauan kapasitas backup database Data Center PT Pindad"
      actions={
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          title="Muat ulang data"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors"
        >
          <FaRedo className={`text-xs ${loading ? "animate-spin" : ""}`} />
          <span className="hidden md:inline">Refresh</span>
        </button>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-4 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* KPI Summary Row */}
      <section
        aria-label="Ringkasan metrik utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6"
      >
        {loading ? (
          [0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse"
            >
              <div className="h-3.5 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-28 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))
        ) : (
          <>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Database
                </span>
                <FaDatabase className="text-[#1E3A8A] text-sm" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {kpis.uniqueCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {kpis.totalSnapshots} snapshot tercatat
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Storage (Terbaru)
                </span>
                <FaHdd className="text-[#1E3A8A] text-sm" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatSizeKB(kpis.totalStorageKB)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Akumulasi versi terbaru tiap file
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Production Aktif
                </span>
                <FaCheckCircle className="text-emerald-600 text-sm" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {kpis.prodActiveCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                dari {kpis.uniqueCount} database terpantau
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToAlerts}
              className={`w-full text-left rounded-xl border p-5 shadow-sm transition-colors ${
                kpis.alertCount > 0
                  ? "bg-rose-50/70 border-rose-200 hover:bg-rose-50"
                  : "bg-white border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-medium ${
                    kpis.alertCount > 0 ? "text-rose-700" : "text-slate-500"
                  }`}
                >
                  Peringatan Penurunan
                </span>
                <FaExclamationTriangle
                  className={`text-sm ${
                    kpis.alertCount > 0 ? "text-rose-600" : "text-emerald-600"
                  }`}
                />
              </div>
              <div
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  kpis.alertCount > 0 ? "text-rose-700" : "text-slate-900"
                }`}
              >
                {kpis.alertCount}
              </div>
              <div
                className={`mt-1 text-xs ${
                  kpis.alertCount > 0 ? "text-rose-600" : "text-emerald-700"
                }`}
              >
                {kpis.alertCount > 0
                  ? "Klik untuk lihat detail anomali"
                  : "Tidak ada penurunan ukuran"}
              </div>
            </button>
          </>
        )}
      </section>

      {/* 4-Chart Analytics Grid (2x2 on Desktop) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        {/* Chart 1: Interactive Database Size Trend */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Tren Ukuran Database
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedDB === "__ALL__"
                  ? "Akumulasi ukuran snapshot per tanggal"
                  : `Histori ukuran file ${selectedDB}`}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline shrink-0"
              >
                Reset
              </button>
            )}
          </div>

          <div className="space-y-2 mb-3">
            <select
              aria-label="Pilih database"
              value={selectedDB}
              onChange={(e) => setSelectedDB(e.target.value)}
              className="w-full px-3 py-1.5 text-xs text-slate-800 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
            >
              <option value="__ALL__">Semua Database (Total)</option>
              {uniqueFilenames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="Tanggal mulai"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none tabular-nums"
              />
              <input
                type="date"
                aria-label="Tanggal akhir"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4" role="group" aria-label="Filter environment">
            {ENV_FILTERS.map((env) => (
              <button
                key={env}
                type="button"
                onClick={() => setEnvFilter(env)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  envFilter === env
                    ? "bg-[#0F1D56] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {env}
              </button>
            ))}
          </div>

          <div className="h-[250px] w-full mt-auto">
            {loading ? (
              <div className="h-full w-full rounded-lg bg-slate-100 animate-pulse" />
            ) : chartSeries.length === 0 ? (
              <div className="h-full w-full rounded-lg border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-slate-700">
                  Tidak ada snapshot yang cocok
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1E3A8A] text-white hover:bg-[#172554]"
                  >
                    Tampilkan Semua Data
                  </button>
                )}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartSeries}
                  margin={{ top: 14, right: 12, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="pindadAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                    tickFormatter={(val) => formatDateID(val)}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={false}
                    width={78}
                    tickFormatter={(val) => formatSizeKB(val)}
                  />
                  <Tooltip content={<TrendTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="sizeKB"
                    stroke="#1E3A8A"
                    strokeWidth={2.25}
                    fill="url(#pindadAreaFill)"
                    dot={
                      chartSeries.length <= 1
                        ? { r: 4.5, fill: "#1E3A8A", stroke: "#FFFFFF", strokeWidth: 2 }
                        : false
                    }
                    activeDot={{ r: 5, fill: "#0F1D56", stroke: "#FFFFFF", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 2: Multi-Series Environment Growth Trend */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pertumbuhan Kapasitas per Environment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan akumulasi kapasitas aktif antar environment per periode
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              {ENV_LIST.map((env) => (
                <span key={env} className="inline-flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${ENV_STYLES[env].dot}`} />
                  {env}
                </span>
              ))}
            </div>
          </div>

          <div className="h-[310px] w-full mt-auto">
            {loading ? (
              <div className="h-full w-full rounded-lg bg-slate-100 animate-pulse" />
            ) : envTrendSeries.length === 0 ? (
              <div className="h-full w-full rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-sm text-slate-500">
                Belum ada riwayat environment
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={envTrendSeries}
                  margin={{ top: 14, right: 14, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                    tickFormatter={(val) => formatDateID(val)}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={false}
                    width={78}
                    tickFormatter={(val) => formatSizeKB(val)}
                  />
                  <Tooltip content={<EnvLineTooltip />} />
                  {ENV_LIST.map((env) => (
                    <Line
                      key={env}
                      type="monotone"
                      dataKey={env}
                      name={env}
                      stroke={ENV_STYLES[env].hex}
                      strokeWidth={2.25}
                      dot={{ r: 3, fill: ENV_STYLES[env].hex, strokeWidth: 0 }}
                      activeDot={{ r: 5, stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 3: Top Databases by Latest Size (Horizontal BarChart) */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Perbandingan Ukuran per Database
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Peringkat kapasitas snapshot terbaru (warna mengikuti environment)
              </p>
            </div>
            <Link
              to="/databases"
              className="text-xs font-semibold text-[#1E3A8A] hover:underline shrink-0"
            >
              Detail Tabel
            </Link>
          </div>

          <div className="h-[270px] w-full mt-auto">
            {loading ? (
              <div className="h-full w-full rounded-lg bg-slate-100 animate-pulse" />
            ) : topDBSeries.length === 0 ? (
              <div className="h-full w-full rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-sm text-slate-500">
                Belum ada database tercatat
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topDBSeries}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                    tickFormatter={(val) => formatSizeKB(val)}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={118}
                    tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<TopDBTooltip />} cursor={{ fill: "rgba(15, 29, 86, 0.04)" }} />
                  <Bar dataKey="sizeKB" radius={[0, 6, 6, 0]} barSize={20}>
                    {topDBSeries.map((entry) => (
                      <Cell key={entry.filename} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 4: Storage Distribution by Environment (Donut Chart) */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Distribusi Kapasitas Environment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Proporsi total penyimpanan terbaru pada Production, Staging, dan Obsolete
            </p>
          </div>

          {loading ? (
            <div className="h-[270px] w-full rounded-lg bg-slate-100 animate-pulse" />
          ) : activeDonutSlices.length === 0 ? (
            <div className="h-[270px] w-full rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-sm text-slate-500">
              Belum ada data distribusi environment
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4 my-auto">
              <div className="sm:col-span-6 h-[240px] relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeDonutSlices}
                      dataKey="sizeKB"
                      nameKey="env"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={94}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {activeDonutSlices.map((entry) => (
                        <Cell key={entry.env} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-slate-500">Total</span>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {formatSizeKB(kpis.totalStorageKB)}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-3">
                {envBreakdown.map((item) => {
                  const style = ENV_STYLES[item.env];
                  return (
                    <div
                      key={item.env}
                      className="p-3 rounded-lg bg-slate-50/80 border border-slate-100"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                          <span className={`w-2.5 h-2.5 rounded-full ${style.dot}`} />
                          {item.env}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {item.sharePct}%
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>{item.count} database</span>
                        <span className="font-medium text-slate-700">
                          {formatSizeKB(item.sizeKB)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Operational Bottom Row: Recent Uploads + Size-Drop Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Upload Terbaru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                5 pencatatan snapshot database paling akhir
              </p>
            </div>
            <Link
              to="/databases"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] hover:text-[#172554]"
            >
              <span>Lihat Semua</span>
              <FaArrowRight className="text-xs" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Database</th>
                  <th className="py-3 px-4">Environment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ukuran</th>
                  <th className="py-3 px-5 text-right">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-3.5 px-5"><div className="h-4 w-36 bg-slate-200 rounded" /></td>
                      <td className="py-3.5 px-4"><div className="h-5 w-20 bg-slate-100 rounded-full" /></td>
                      <td className="py-3.5 px-4"><div className="h-5 w-16 bg-slate-100 rounded-full" /></td>
                      <td className="py-3.5 px-4"><div className="h-4 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="py-3.5 px-5"><div className="h-4 w-24 bg-slate-100 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : recentUploads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Belum ada snapshot database.{" "}
                      <Link to="/upload" className="text-[#1E3A8A] font-semibold hover:underline">
                        Unggah file .sql pertama
                      </Link>
                    </td>
                  </tr>
                ) : (
                  recentUploads.map((item) => {
                    const delta = deltasById[item.id];
                    const envClass =
                      ENV_STYLES[item.environment]?.badge ||
                      "bg-slate-100 text-slate-600";
                    const statusLabel = item.status || "Inactive";
                    const statusClass =
                      STATUS_STYLES[statusLabel] || STATUS_STYLES.Inactive;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-slate-900">
                            {item.filename}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.application && item.application !== "-"
                              ? item.application
                              : "Aplikasi belum diisi"}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${envClass}`}
                          >
                            {item.environment || "-"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <div className="font-semibold text-slate-900">
                            {formatSizeKB(item.size_kb)}
                          </div>
                          {delta &&
                            delta.deltaKB !== null &&
                            delta.deltaKB !== 0 &&
                            delta.deltaPercent !== null && (
                              <div
                                className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${
                                  delta.deltaKB < 0 ? "text-rose-600" : "text-emerald-600"
                                }`}
                              >
                                {delta.deltaKB < 0 ? (
                                  <FaArrowDown className="text-[9px]" />
                                ) : (
                                  <FaArrowUp className="text-[9px]" />
                                )}
                                {delta.deltaPercent > 0 ? "+" : ""}
                                {delta.deltaPercent}%
                              </div>
                            )}
                        </td>
                        <td className="py-3 px-5 text-right text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateID(item.date)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section
          id="alerts-panel"
          className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col"
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Anomali Penurunan Size
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Deteksi penurunan antar-snapshot berurutan
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                alerts.length > 0
                  ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                  : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
              }`}
            >
              {alerts.length}
            </span>
          </div>

          {loading ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-3 rounded-lg bg-emerald-50/50 border border-emerald-100">
              <FaCheckCircle className="text-emerald-600 text-xl mb-2" />
              <p className="text-sm font-medium text-slate-800">
                Tidak ada anomali penurunan
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Semua snapshot database stabil atau meningkat dibanding versi sebelumnya.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {alerts.map((a) => (
                <div
                  key={`${a.id}-${a.date}`}
                  className="p-3.5 rounded-lg bg-rose-50/60 border border-rose-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {a.filename}
                      </div>
                      {a.application && a.application !== "-" && (
                        <div className="text-xs text-slate-500 truncate">
                          {a.application}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                      {formatDateID(a.date)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-700 tabular-nums">
                      <FaArrowDown className="text-[10px]" />
                      {formatSizeKB(a.prev)} &rarr; {formatSizeKB(a.cur)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold tabular-nums">
                      -{a.drop_percent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
