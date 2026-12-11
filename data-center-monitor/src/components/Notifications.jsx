import React, { useState, useEffect, useRef, useCallback } from "react";
import { FaBell, FaArrowDown, FaCheckCircle } from "react-icons/fa";
import { fetchAlerts } from "../services/api";
import { formatSizeKB, formatDateID, ENV_STYLES } from "../utils/format";

export default function Notifications() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const loadAlerts = useCallback(() => {
    setLoading(true);
    fetchAlerts()
      .then((data) => {
        setAlerts(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setAlerts([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEscape(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const togglePopover = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) loadAlerts();
      return next;
    });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={togglePopover}
        aria-label="Peringatan penurunan ukuran database"
        aria-expanded={open}
        className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
      >
        <FaBell className="text-lg" />
        {alerts.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[11px] font-semibold rounded-full flex items-center justify-center tabular-nums">
            {alerts.length > 99 ? "99+" : alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <span className="text-sm font-semibold text-slate-900">
              Peringatan Penurunan Size
            </span>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {alerts.length} anomali
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading && alerts.length === 0 ? (
              <div className="p-4 text-sm text-slate-500 text-center">
                Memuat peringatan...
              </div>
            ) : alerts.length > 0 ? (
              alerts.map((a) => {
                const envStyle =
                  ENV_STYLES[a.environment]?.badge ||
                  "bg-slate-100 text-slate-600";
                return (
                  <div
                    key={`${a.id}-${a.date}`}
                    className="px-4 py-3 hover:bg-slate-50 transition-colors"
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
                      {a.environment && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${envStyle}`}
                        >
                          {a.environment}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-rose-700 tabular-nums">
                        <FaArrowDown className="text-[10px]" />
                        {formatSizeKB(a.prev)} &rarr; {formatSizeKB(a.cur)} (-
                        {a.drop_percent}%)
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {formatDateID(a.date)}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-4 py-8 text-center">
                <FaCheckCircle className="mx-auto text-2xl text-emerald-500 mb-2" />
                <p className="text-sm font-medium text-slate-700">
                  Semua database terpantau stabil
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Tidak ada penurunan ukuran snapshot yang terdeteksi.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
