import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  FaSearch,
  FaDownload,
  FaEdit,
  FaTrash,
  FaArrowDown,
  FaArrowUp,
  FaTimes,
  FaUpload,
  FaDatabase,
} from "react-icons/fa";
import AppLayout from "./AppLayout";
import { fetchDBSizes, updateDBSize, deleteDBSize } from "../services/api";
import { useToast } from "../context/ToastContext";
import {
  formatSizeKB,
  formatDateID,
  computeSnapshotDeltas,
  filterRecords,
  downloadCSV,
  ENV_STYLES,
  STATUS_STYLES,
} from "../utils/format";

export default function DatabaseListPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & view state
  const [search, setSearch] = useState("");
  const [environment, setEnvironment] = useState("Semua");
  const [status, setStatus] = useState("Semua");
  const [latestOnly, setLatestOnly] = useState(true);
  const [sortBy, setSortBy] = useState("date_desc");

  // Edit modal state
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    application: "",
    status: "Aktif",
    environment: "Production",
    notes: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deleting, setDeleting] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { showToast } = useToast();

  const loadRecords = useCallback(() => {
    setLoading(true);
    setError("");
    fetchDBSizes()
      .then((data) => {
        setRecords(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        setError(err.message || "Gagal memuat inventaris database.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const deltasById = useMemo(() => computeSnapshotDeltas(records), [records]);

  const visibleRows = useMemo(() => {
    const filtered = filterRecords(records, {
      search,
      environment,
      status,
      latestOnly,
    });
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "size_desc":
          return Number(b.size_kb) - Number(a.size_kb);
        case "size_asc":
          return Number(a.size_kb) - Number(b.size_kb);
        case "name_asc":
          return a.filename.localeCompare(b.filename);
        case "date_desc":
        default:
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.id - a.id;
      }
    });
    return sorted;
  }, [records, search, environment, status, latestOnly, sortBy]);

  const openEdit = (item) => {
    setEditing(item);
    setEditForm({
      application: item.application || "",
      status: item.status === "Inactive" ? "Inactive" : "Aktif",
      environment: ["Production", "Staging", "Obsolete"].includes(item.environment)
        ? item.environment
        : "Production",
      notes: item.notes || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const updated = await updateDBSize(editing.id, editForm);
      setRecords((prev) =>
        prev.map((row) => (row.id === editing.id ? updated : row))
      );
      showToast("success", `Metadata ${editing.filename} berhasil diperbarui.`);
      setEditing(null);
    } catch (err) {
      showToast("error", err.message || "Gagal memperbarui data.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setConfirmingDelete(true);
    try {
      await deleteDBSize(deleting.id);
      setRecords((prev) => prev.filter((row) => row.id !== deleting.id));
      showToast("success", `Snapshot ${deleting.filename} berhasil dihapus.`);
      setDeleting(null);
    } catch (err) {
      showToast("error", err.message || "Gagal menghapus data.");
    } finally {
      setConfirmingDelete(false);
    }
  };

  const handleExportCSV = () => {
    if (visibleRows.length === 0) {
      showToast("info", "Tidak ada data untuk diekspor.");
      return;
    }
    downloadCSV(visibleRows, "database-monitoring-pindad.csv");
    showToast("success", `${visibleRows.length} baris berhasil diekspor ke CSV.`);
  };

  const hasFilters =
    Boolean(search.trim()) || environment !== "Semua" || status !== "Semua";

  return (
    <AppLayout
      title="Informasi Database"
      subtitle="Inventaris lengkap backup .sql, metadata environment, dan histori ukuran"
      actions={
        <button
          type="button"
          onClick={handleExportCSV}
          disabled={loading || visibleRows.length === 0}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors"
        >
          <FaDownload className="text-xs text-[#1E3A8A]" />
          <span className="hidden md:inline">Export CSV</span>
        </button>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-4 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadRecords}
            className="px-3 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Filter & View Controls */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama file, aplikasi, atau catatan..."
              aria-label="Cari database"
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
            />
          </div>

          {/* Environment Filter */}
          <div className="md:col-span-2">
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              aria-label="Filter environment"
              className="w-full px-3 py-2 text-sm text-slate-800 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
            >
              <option value="Semua">Semua Env</option>
              <option value="Production">Production</option>
              <option value="Staging">Staging</option>
              <option value="Obsolete">Obsolete</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter status"
              className="w-full px-3 py-2 text-sm text-slate-800 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          {/* Sort */}
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Urutkan data"
              className="w-full px-3 py-2 text-sm text-slate-800 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
            >
              <option value="date_desc">Tanggal Terbaru</option>
              <option value="size_desc">Ukuran Terbesar</option>
              <option value="size_asc">Ukuran Terkecil</option>
              <option value="name_asc">Nama A–Z</option>
            </select>
          </div>

          {/* View Mode Segmented Control */}
          <div className="md:col-span-2 flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setLatestOnly(true)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                latestOnly
                  ? "bg-white text-[#0F1D56] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Terbaru
            </button>
            <button
              type="button"
              onClick={() => setLatestOnly(false)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                !latestOnly
                  ? "bg-white text-[#0F1D56] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Riwayat
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="tabular-nums">
            Menampilkan <strong className="text-slate-800">{visibleRows.length}</strong>{" "}
            {latestOnly ? "database (snapshot terbaru)" : `dari ${records.length} total snapshot`}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setEnvironment("Semua");
                setStatus("Semua");
              }}
              className="text-[#1E3A8A] font-semibold hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
      </section>

      {/* Inventory Table */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Database &amp; Aplikasi</th>
                <th className="py-3.5 px-4">Environment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ukuran</th>
                <th className="py-3.5 px-4">Tanggal</th>
                <th className="py-3.5 px-4">Catatan</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-3.5 px-5"><div className="h-4 w-40 bg-slate-200 rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-20 bg-slate-100 rounded-full" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-16 bg-slate-100 rounded-full" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-16 bg-slate-200 rounded ml-auto" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-24 bg-slate-100 rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-32 bg-slate-100 rounded" /></td>
                    <td className="py-3.5 px-5"><div className="h-6 w-16 bg-slate-100 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 px-6 text-center">
                    <FaDatabase className="mx-auto text-3xl text-slate-300 mb-3" />
                    <p className="text-sm font-semibold text-slate-700">
                      {records.length === 0
                        ? "Belum ada data database tersimpan"
                        : "Tidak ada data yang cocok dengan filter"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {records.length === 0
                        ? "Unggah file backup .sql pertama Anda untuk mulai memantau kapasitas."
                        : "Coba ubah kata kunci pencarian atau pilih mode Riwayat."}
                    </p>
                    {records.length === 0 && (
                      <Link
                        to="/upload"
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#1E3A8A] text-white hover:bg-[#172554]"
                      >
                        <FaUpload />
                        <span>Upload Database</span>
                      </Link>
                    )}
                  </td>
                </tr>
              ) : (
                visibleRows.map((item) => {
                  const delta = deltasById[item.id];
                  const envClass =
                    ENV_STYLES[item.environment]?.badge ||
                    "bg-slate-100 text-slate-600";
                  const statusLabel = item.status || "Inactive";
                  const statusClass =
                    STATUS_STYLES[statusLabel] || STATUS_STYLES.Inactive;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/75 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">
                          {item.filename}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.application && item.application !== "-"
                            ? item.application
                            : "—"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${envClass}`}
                        >
                          {item.environment || "-"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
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
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDateID(item.date)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[220px] truncate" title={item.notes}>
                        {item.notes || "—"}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit metadata"
                            aria-label={`Edit ${item.filename}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#1E3A8A] hover:bg-blue-50 transition-colors"
                          >
                            <FaEdit className="text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(item)}
                            title="Hapus snapshot"
                            aria-label={`Hapus ${item.filename}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <FaTrash className="text-sm" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Metadata Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 id="edit-modal-title" className="text-base font-semibold text-slate-900">
                  Edit Metadata Database
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editing.filename} &middot; {formatDateID(editing.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Tutup dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Aplikasi
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={editForm.application}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, application: e.target.value }))
                  }
                  placeholder="Contoh: erp.pindad.co.id"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Environment
                  </label>
                  <select
                    value={editForm.environment}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, environment: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                  >
                    <option value="Production">Production</option>
                    <option value="Staging">Staging</option>
                    <option value="Obsolete">Obsolete</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, status: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Catatan
                </label>
                <textarea
                  rows={3}
                  maxLength={255}
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  placeholder="Catatan tambahan mengenai snapshot ini..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 transition-colors"
                >
                  {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-sm p-6">
            <h2 id="delete-modal-title" className="text-base font-semibold text-slate-900">
              Hapus Snapshot Database?
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Record <strong className="text-slate-900">{deleting.filename}</strong>{" "}
              ({formatSizeKB(deleting.size_kb)}, {formatDateID(deleting.date)}) akan
              dihapus permanen dari riwayat monitoring.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                disabled={confirmingDelete}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={confirmingDelete}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 transition-colors"
              >
                {confirmingDelete ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
