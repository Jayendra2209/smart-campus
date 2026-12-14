"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  ClipboardCheck,
  Zap,
  AlertTriangle,
  CalendarClock,
  Wrench,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { Badge, Card, EmptyState, Skeleton, ToastBanner } from "@/components/ui";
import type { SessionUser } from "@/lib/auth";

interface DashboardData {
  user: SessionUser;
  kpis: {
    buildingCount: number;
    roomCount: number;
    totalOccupancy: number;
    monitoredCapacity: number;
    occupancyPercent: number;
    currentEnergyKwh: number;
    openTicketsCount: number;
    unackedAlertsCount: number;
    attendanceSnapshot: {
      label: string;
      ratePercent: number;
      courseCount: number;
      activeSessionCount: number;
    };
  };
  upcomingBookings: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    room: { code: string; name: string; building: { name: string } };
    user: { name: string; role: string };
  }>;
  unackedAlerts: Array<{
    id: string;
    severity: string;
    message: string;
    createdAt: string;
    room: { code: string; name: string };
  }>;
  recentTickets: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    room: { code: string; name: string };
    reportedBy: { name: string };
  }>;
  occupancyHighlights: Array<{
    roomCode: string;
    roomName: string;
    occupancy: number;
    capacity: number;
    status: string;
  }>;
}

export default function OverviewDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load dashboard");
        return;
      }
      setError(null);
      setData(json);
    } catch {
      setError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Failed to load dashboard");
        } else {
          setError(null);
          setData(json);
        }
      })
      .catch(() => {
        if (active) setError("Could not connect to server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ToastBanner
        toast={{ type: "error", message: error || "Unable to load overview data." }}
        onDismiss={() => void loadDashboard()}
      />
    );
  }

  const { user, kpis } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <Card className="p-5 sm:p-6 bg-gradient-to-r from-blue-600 to-indigo-700 text-white border-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
                {user.role} WORKSPACE
              </span>
              <span className="text-xs text-blue-100">{user.department}</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              {user.role === "ADMIN"
                ? "Monitor campus utilization, energy demand, maintenance SLAs, and automated sensor alerts."
                : user.role === "FACULTY"
                  ? "Launch live QR attendance sessions, manage your courses, and reserve campus labs."
                  : "Check into active classes, book study pods, and track your attendance progress."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={user.role === "STUDENT" ? "/attendance" : "/spaces"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50"
            >
              {user.role === "STUDENT" ? "Check-In to Class" : "Book a Room"}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </Card>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live Occupancy
            </p>
            <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.totalOccupancy}{" "}
            <span className="text-sm font-normal text-slate-500">
              / {kpis.monitoredCapacity} seats
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.occupancyPercent}% across {kpis.roomCount} rooms ({kpis.buildingCount} buildings)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {kpis.attendanceSnapshot.label}
            </p>
            <ClipboardCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.attendanceSnapshot.ratePercent}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.attendanceSnapshot.courseCount} courses ·{" "}
            {kpis.attendanceSnapshot.activeSessionCount} active check-in(s)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Energy Demand
            </p>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.currentEnergyKwh} <span className="text-sm font-normal text-slate-500">kWh</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Live metered campus draw
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tickets &amp; Alerts
            </p>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {kpis.openTicketsCount}{" "}
            <span className="text-sm font-normal text-slate-500">open tickets</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.unackedAlertsCount} unacknowledged sensor alert(s)
          </p>
        </Card>
      </div>

      {/* Main Content Two-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Bookings */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {user.role === "STUDENT" ? "My Upcoming Bookings" : "Upcoming Room Bookings"}
              </h2>
            </div>
            <Link
              href="/spaces"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Manage →
            </Link>
          </div>

          {data.upcomingBookings.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No upcoming bookings"
              description="Reserve a classroom, lab, or study pod from Spaces & Bookings."
            />
          ) : (
            <div className="space-y-3">
              {data.upcomingBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col gap-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {b.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {b.room.code} · {b.room.name} ({b.user.name})
                    </p>
                  </div>
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    {new Date(b.startTime).toLocaleDateString([], {
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    ·{" "}
                    {new Date(b.startTime).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Room Occupancy Snapshot */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Live Room Occupancy Snapshot
            </h2>
            <Link
              href="/iot"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              IoT Telemetry →
            </Link>
          </div>

          <div className="space-y-3.5">
            {data.occupancyHighlights.map((r) => {
              const pct = Math.min(100, Math.round((r.occupancy / Math.max(1, r.capacity)) * 100));
              const isHigh = pct >= 85;
              return (
                <div key={r.roomCode}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {r.roomCode} · {r.roomName}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {r.occupancy} / {r.capacity} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isHigh ? "bg-amber-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Active Alerts & Recent Maintenance */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Active Sensor Alerts
              </h2>
            </div>
            <Link
              href="/maintenance"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              View All →
            </Link>
          </div>

          {data.unackedAlerts.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5" />}
              title="All systems nominal"
              description="No unacknowledged sensor threshold alerts right now."
            />
          ) : (
            <div className="space-y-2.5">
              {data.unackedAlerts.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 dark:border-amber-900/70 dark:bg-amber-950/30"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge tone={a.severity === "CRITICAL" ? "red" : "amber"}>
                        {a.severity}
                      </Badge>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {a.room.code}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                      {a.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-slate-600 dark:text-slate-300" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Maintenance Tickets
              </h2>
            </div>
            <Link
              href="/maintenance"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Open Board →
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.recentTickets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {t.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.room.code} · Reported by {t.reportedBy.name}
                  </p>
                </div>
                <Badge
                  tone={
                    t.status === "RESOLVED"
                      ? "green"
                      : t.status === "IN_PROGRESS"
                        ? "blue"
                        : "amber"
                  }
                >
                  {t.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
