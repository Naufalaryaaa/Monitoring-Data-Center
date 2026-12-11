import React, { createContext, useContext, useState, useCallback } from "react";
import { FaCheckCircle, FaExclamationCircle, FaExclamationTriangle, FaInfoCircle, FaTimes } from "react-icons/fa";

const ToastContext = createContext(null);

const TONE_MAP = {
  success: {
    box: "bg-white border-emerald-200 text-slate-800",
    icon: <FaCheckCircle className="text-emerald-600 text-base shrink-0" />,
  },
  error: {
    box: "bg-white border-rose-200 text-slate-800",
    icon: <FaExclamationCircle className="text-rose-600 text-base shrink-0" />,
  },
  warning: {
    box: "bg-white border-amber-200 text-slate-800",
    icon: <FaExclamationTriangle className="text-amber-600 text-base shrink-0" />,
  },
  info: {
    box: "bg-white border-blue-200 text-slate-800",
    icon: <FaInfoCircle className="text-[#1E3A8A] text-base shrink-0" />,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type: TONE_MAP[type] ? type : "info", message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((t) => {
          const style = TONE_MAP[t.type];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-lg border shadow-md transition-all duration-200 ${style.box}`}
            >
              <div className="mt-0.5">{style.icon}</div>
              <p className="text-sm font-medium flex-1 leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Tutup notifikasi"
                className="text-slate-400 hover:text-slate-600 p-0.5"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
