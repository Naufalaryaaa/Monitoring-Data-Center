import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import pindadLogo from "../assets/pindad.png";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed || !password || !confirmPassword) {
      setError("Mohon lengkapi semua kolom pendaftaran.");
      return;
    }
    if (trimmed.length < 3) {
      setError("Username minimal 3 karakter.");
      return;
    }
    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password dan konfirmasi password tidak cocok.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await register(trimmed, password);
      showToast("success", "Akun berhasil terdaftar. Selamat datang!");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Gagal mendaftarkan akun.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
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
            Registrasi Operator
          </h1>
          <p className="mt-3 text-sm text-blue-100/85 leading-relaxed max-w-md">
            Buat akun operator baru untuk mengunggah snapshot backup .sql,
            memantau histori ukuran database, dan menindaklanjuti peringatan penurunan kapasitas.
          </p>
        </div>

        <div className="pt-6 border-t border-white/10 text-xs text-blue-200/70">
          PT Pindad &middot; Sistem Monitoring Backup Database
        </div>
      </div>

      {/* Right Register Card */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-7 sm:p-8">
          <div className="lg:hidden flex items-center justify-center mb-5">
            <img
              src={pindadLogo}
              alt="Logo PT Pindad"
              className="h-11 w-auto object-contain"
            />
          </div>

          <h2 className="text-2xl font-bold text-slate-900">Daftar Akun Baru</h2>
          <p className="text-sm text-slate-500 mt-1">
            Password Anda akan disimpan terenkripsi menggunakan bcrypt.
          </p>

          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-username"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Username atau Email
              </label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                placeholder="Minimal 3 karakter"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none transition"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 6 karakter"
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

            <div>
              <label
                htmlFor="reg-confirm"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Konfirmasi Password
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Ulangi password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-lg focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 outline-none transition"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {submitting ? "Mendaftarkan..." : "Daftar & Masuk"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Sudah punya akun?{" "}
            <Link
              to="/"
              className="font-semibold text-[#1E3A8A] hover:text-[#172554] hover:underline"
            >
              Kembali ke Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
