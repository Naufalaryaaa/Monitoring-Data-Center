import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaEye,
  FaEyeSlash,
  FaServer,
  FaShieldAlt,
  FaChartLine,
  FaUserCheck,
} from "react-icons/fa";
import pindadLogo from "../assets/pindad.png";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Mohon isi username dan password terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await login(username.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setUsername("demo");
    setPassword("demo123");
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0F1D56] text-white flex-col justify-between p-10">
        <div>
          <div className="bg-white rounded-xl px-4 py-3 inline-flex items-center shadow-sm">
            <img
              src={pindadLogo}
              alt="Logo PT Pindad"
              className="h-10 w-auto object-contain"
            />
          </div>

          <h1 className="mt-8 text-3xl font-bold tracking-tight leading-tight text-white">
            Monitoring Data Center
          </h1>
          <p className="mt-3 text-sm text-blue-100/85 leading-relaxed max-w-md">
            Sistem pemantauan ukuran backup database (.sql), inventaris environment,
            dan deteksi dini anomali penurunan kapasitas untuk operasional TI PT Pindad.
          </p>

          <div className="mt-10 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-lg bg-white/10 text-[#E2B94B] shrink-0">
                <FaChartLine className="text-base" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Pelacakan Tren Kapasitas
                </div>
                <p className="text-xs text-blue-200/80 mt-0.5">
                  Pantau pertumbuhan ukuran database per aplikasi, environment, dan rentang tanggal.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-lg bg-white/10 text-[#E2B94B] shrink-0">
                <FaServer className="text-base" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Inventaris Terpusat
                </div>
                <p className="text-xs text-blue-200/80 mt-0.5">
                  Kelola metadata Production, Staging, dan Obsolete lengkap dengan ekspor CSV.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2 rounded-lg bg-white/10 text-[#E2B94B] shrink-0">
                <FaShieldAlt className="text-base" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  Deteksi Anomali Otomatis
                </div>
                <p className="text-xs text-blue-200/80 mt-0.5">
                  Peringatan instan ketika ukuran snapshot database turun dibanding versi sebelumnya.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 text-xs text-blue-200/70">
          PT Pindad &middot; Sistem Monitoring Backup Database
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-7 sm:p-8">
          <div className="lg:hidden flex items-center justify-center mb-5">
            <img
              src={pindadLogo}
              alt="Logo PT Pindad"
              className="h-11 w-auto object-contain"
            />
          </div>

          <h2 className="text-2xl font-bold text-slate-900">Masuk ke Dashboard</h2>
          <p className="text-sm text-slate-500 mt-1">
            Gunakan akun operator Anda untuk mengakses monitoring database.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Username atau Email
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                placeholder="Masukkan username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none transition"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {submitting ? "Memproses..." : "Masuk"}
            </button>
          </form>

          {/* Portfolio Demo Helper */}
          <div className="mt-5 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={handleFillDemo}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
            >
              <FaUserCheck className="text-[#1E3A8A]" />
              <span>Isi Akun Demo (demo / demo123)</span>
            </button>
          </div>

          <p className="mt-5 text-center text-sm text-slate-600">
            Belum punya akun?{" "}
            <Link
              to="/register"
              className="font-semibold text-[#1E3A8A] hover:text-[#172554] hover:underline"
            >
              Daftar Akun
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
