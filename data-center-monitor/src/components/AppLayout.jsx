import React, { useState } from "react";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import {
  FaBars,
  FaChartArea,
  FaDatabase,
  FaUpload,
  FaSignOutAlt,
  FaTimes,
  FaUserCircle,
} from "react-icons/fa";
import pindadLogo from "../assets/pindad.png";
import { useAuth } from "../context/AuthContext";
import Notifications from "./Notifications";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: FaChartArea },
  { to: "/databases", label: "Informasi Database", icon: FaDatabase },
  { to: "/upload", label: "Upload Database", icon: FaUpload },
];

export default function AppLayout({ title, subtitle, actions, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleConfirmLogout = () => {
    logout();
    setConfirmLogout(false);
    navigate("/", { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1D56] text-white select-none">
      {/* Brand Header */}
      <div className="px-5 pt-5 pb-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="bg-white rounded-lg px-3 py-2 inline-flex items-center shadow-sm">
            <img
              src={pindadLogo}
              alt="Logo PT Pindad"
              className="h-8 w-auto object-contain"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden p-2 rounded-lg text-blue-100 hover:bg-white/10 hover:text-white transition-colors"
          >
            <FaTimes className="text-lg" />
          </button>
        </div>
        <div className="mt-3">
          <div className="text-sm font-semibold tracking-tight text-white">
            Monitoring Data Center
          </div>
          <div className="text-xs text-blue-200/80 mt-0.5">
            PT Pindad &middot; Database Ops
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors duration-150 ${
                isActive
                  ? "bg-white/15 text-white font-semibold shadow-sm"
                  : "text-blue-100/80 font-medium hover:bg-white/10 hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`text-base shrink-0 ${
                    isActive ? "text-[#E2B94B]" : "text-blue-200/75"
                  }`}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer User & Logout */}
      <div className="p-3 border-t border-white/10">
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white/5 mb-2">
          <FaUserCircle className="text-xl text-blue-200 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-white truncate">
              {user?.username || "Operator"}
            </div>
            <div className="text-xs text-blue-200/75">Sesi Aktif</div>
          </div>
        </div>

        {!confirmLogout ? (
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-blue-100 hover:bg-rose-500/20 hover:text-rose-100 transition-colors"
          >
            <FaSignOutAlt className="text-sm" />
            <span>Logout</span>
          </button>
        ) : (
          <div className="p-2.5 rounded-lg bg-[#0A143D] border border-white/15 space-y-2">
            <p className="text-xs text-blue-100 text-center">Keluar dari sesi sekarang?</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="px-2 py-1.5 rounded text-xs font-medium bg-white/10 text-blue-100 hover:bg-white/20 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="px-2 py-1.5 rounded text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-50 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <FaBars className="text-lg" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {actions}
            {pathname !== "/upload" && (
              <Link
                to="/upload"
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#1E3A8A] text-white hover:bg-[#172554] transition-colors shadow-sm"
              >
                <FaUpload className="text-xs" />
                <span>Upload .sql</span>
              </Link>
            )}
            <Notifications />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
