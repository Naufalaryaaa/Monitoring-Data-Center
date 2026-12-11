import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  FaUpload,
  FaFileCode,
  FaTimes,
  FaCheckCircle,
  FaExclamationTriangle,
  FaArrowRight,
} from "react-icons/fa";
import AppLayout from "./AppLayout";
import { uploadSQLFile } from "../services/api";
import { useToast } from "../context/ToastContext";
import { formatBytes, formatSizeKB } from "../utils/format";

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [application, setApplication] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [environment, setEnvironment] = useState("Production");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [uploadResult, setUploadResult] = useState(null);

  const fileInputRef = useRef(null);
  const { showToast } = useToast();

  const handleSelectFile = (candidate) => {
    setError("");
    setUploadResult(null);
    if (!candidate) return;
    if (!candidate.name.toLowerCase().endsWith(".sql")) {
      setError("Hanya file dengan ekstensi .sql yang diperbolehkan.");
      return;
    }
    setFile(candidate);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleSelectFile(dropped);
  };

  const handleClearFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Pilih file backup .sql terlebih dahulu.");
      return;
    }
    if (!application.trim()) {
      setError("Nama aplikasi wajib diisi.");
      return;
    }

    setSubmitting(true);
    setError("");
    setUploadResult(null);

    const formData = new FormData();
    formData.append("sqlfile", file);
    formData.append("application", application.trim());
    formData.append("status", status);
    formData.append("environment", environment);
    formData.append("notes", notes.trim());

    try {
      const res = await uploadSQLFile(formData);
      setUploadResult(res);
      showToast(
        res.alert_triggered ? "warning" : "success",
        res.alert_triggered
          ? `Upload berhasil, tetapi terdeteksi penurunan ukuran pada ${res.record.filename}.`
          : `Snapshot ${res.record.filename} berhasil dicatat.`
      );
      setFile(null);
      setApplication("");
      setNotes("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setError(err.message || "Upload gagal. Silakan coba lagi.");
      showToast("error", err.message || "Gagal mengunggah file.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Upload Database"
      subtitle="Unggah file snapshot .sql baru untuk mencatat kapasitas dan mendeteksi penurunan ukuran"
    >
      <div className="max-w-2xl mx-auto">
        {uploadResult && (
          <div className="mb-6 space-y-3">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
              <FaCheckCircle className="text-emerald-600 text-lg mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-emerald-900">
                  {uploadResult.message}
                </p>
                <p className="text-xs text-emerald-800 mt-1 tabular-nums">
                  {uploadResult.record.filename} &middot;{" "}
                  {formatSizeKB(uploadResult.record.size_kb)} &middot;{" "}
                  {uploadResult.record.environment} ({uploadResult.record.status})
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                  >
                    Lihat di Dashboard <FaArrowRight className="text-[10px]" />
                  </Link>
                  <Link
                    to="/databases"
                    className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                  >
                    Buka Informasi Database <FaArrowRight className="text-[10px]" />
                  </Link>
                </div>
              </div>
            </div>

            {uploadResult.alert_triggered && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                <FaExclamationTriangle className="text-amber-600 text-lg mt-0.5 shrink-0" />
                <div className="text-xs text-amber-900 leading-relaxed">
                  <div className="font-semibold text-sm text-amber-900">
                    Peringatan: Penurunan Ukuran Terdeteksi
                  </div>
                  <p className="mt-1 tabular-nums">
                    Ukuran snapshot terbaru ({formatSizeKB(uploadResult.record.size_kb)}) lebih
                    kecil dari snapshot sebelumnya (
                    {formatSizeKB(uploadResult.previous_size_kb)}). Anomali ini telah dicatat
                    pada panel peringatan.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-7">
          <h2 className="text-lg font-semibold text-slate-900">
            Formulir Snapshot Backup (.sql)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Sistem akan otomatis menghitung ukuran file dan membandingkannya dengan snapshot sebelumnya.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {/* Drag & Drop File Zone */}
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                File Database (.sql)
              </span>
              {!file ? (
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
                    dragActive
                      ? "border-[#1E3A8A] bg-blue-50/60"
                      : "border-slate-300 bg-slate-50/70 hover:border-[#1E3A8A] hover:bg-slate-50"
                  }`}
                >
                  <FaUpload className="mx-auto text-2xl text-[#1E3A8A] mb-2.5" />
                  <p className="text-sm font-semibold text-slate-800">
                    Seret &amp; lepas file .sql di sini, atau klik untuk memilih
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Hanya mendukung ekstensi <code className="font-mono">.sql</code>
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-blue-50/50 border border-blue-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-lg bg-[#1E3A8A] text-white shrink-0">
                      <FaFileCode className="text-base" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums">
                        {formatBytes(file.size)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    aria-label="Hapus file terpilih"
                    className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 transition-colors"
                  >
                    <FaTimes />
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".sql"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
                className="hidden"
              />
            </div>

            {/* Application */}
            <div>
              <label
                htmlFor="upload-application"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Nama Aplikasi / Domain
              </label>
              <input
                id="upload-application"
                type="text"
                required
                maxLength={50}
                value={application}
                onChange={(e) => setApplication(e.target.value)}
                placeholder="Contoh: erp.pindad.co.id"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none"
              />
            </div>

            {/* Environment & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="upload-environment"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Environment Database
                </label>
                <select
                  id="upload-environment"
                  value={environment}
                  onChange={(e) => setEnvironment(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Obsolete">Obsolete</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="upload-status"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Status Database
                </label>
                <select
                  id="upload-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] outline-none"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="upload-notes"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Catatan <span className="text-slate-400 font-normal">(opsional)</span>
              </label>
              <textarea
                id="upload-notes"
                rows={3}
                maxLength={255}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Backup rutin harian sebelum maintenance modul logistik"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="pt-1 flex items-center justify-end gap-3">
              <Link
                to="/dashboard"
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                <FaUpload className="text-xs" />
                <span>{submitting ? "Mengunggah..." : "Unggah Snapshot"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
