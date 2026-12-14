"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  ShieldCheck,
  BookOpen,
  UserCheck,
  Sun,
  Moon,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    title: "Campus Admin",
    name: "Dr. Maya Lin",
    email: "admin@campus.edu",
    password: "Password123!",
    hint: "Full control: spaces, bookings, IoT simulator, tickets",
    icon: ShieldCheck,
    accent:
      "border-violet-200 bg-violet-50/70 hover:bg-violet-100/80 dark:border-violet-800/80 dark:bg-violet-950/40 dark:hover:bg-violet-950/70",
    badge: "text-violet-700 dark:text-violet-300",
  },
  {
    role: "FACULTY",
    title: "Faculty Member",
    name: "Prof. Marcus Vance",
    email: "faculty@campus.edu",
    password: "Password123!",
    hint: "Courses, QR attendance sessions, room bookings",
    icon: BookOpen,
    accent:
      "border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 dark:border-blue-800/80 dark:bg-blue-950/40 dark:hover:bg-blue-950/70",
    badge: "text-blue-700 dark:text-blue-300",
  },
  {
    role: "STUDENT",
    title: "Student",
    name: "Alex Rivera",
    email: "student@campus.edu",
    password: "Password123!",
    hint: "QR/code check-in, study rooms, personal attendance %",
    icon: UserCheck,
    accent:
      "border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70",
    badge: "text-emerald-700 dark:text-emerald-300",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("admin@campus.edu");
  const [password, setPassword] = useState("Password123!");
  const [loading, setLoading] = useState(false);
  const [activeDemo, setActiveDemo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitLogin(loginEmail: string, loginPassword: string, demoRole?: string) {
    setError(null);
    setLoading(true);
    setActiveDemo(demoRole ?? null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
      setActiveDemo(null);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitLogin(email, password);
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 px-4 py-8 dark:bg-slate-950 flex flex-col justify-center">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">SmartCampus</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unified Campus Space, Attendance &amp; IoT Platform
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Credentials Sign-In Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Sign in to your account
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Use your campus credentials or choose a one-click demo role.
            </p>

            {error ? (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Campus Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campus.edu"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {loading && !activeDemo ? "Signing in..." : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* One-Click Demo Login Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              One-Click Demo Access
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Instantly explore role-based dashboards and permissions.
            </p>

            <div className="mt-5 space-y-3">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                const isBusy = loading && activeDemo === demo.role;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(demo.email);
                      setPassword(demo.password);
                      void submitLogin(demo.email, demo.password, demo.role);
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all disabled:opacity-60 ${demo.accent}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`h-5 w-5 shrink-0 ${demo.badge}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {isBusy ? `Signing in as ${demo.role}...` : `Demo ${demo.title}`}
                          </p>
                          <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                            {demo.name} · {demo.email}
                          </p>
                        </div>
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${demo.badge}`}>
                        {demo.role} →
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {demo.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
