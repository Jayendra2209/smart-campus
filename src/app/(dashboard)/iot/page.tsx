"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Zap,
  Thermometer,
  Users,
  Play,
  AlertTriangle,
  Radio,
} from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  Skeleton,
  ToastBanner,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";

interface IoTDevice {
  id: string;
  name: string;
  deviceCode: string;
  type: "OCCUPANCY_SENSOR" | "THERMOSTAT" | "ENERGY_METER";
  status: "ONLINE" | "OFFLINE" | "WARNING";
  unit: string;
  thresholdMax: number;
  lastValue: number;
  lastSeenAt: string;
  room: {
    id: string;
    code: string;
    name: string;
    capacity: number;
    buildingName: string;
  };
}

interface OccupancyRoom {
  deviceId: string;
  roomCode: string;
  roomName: string;
  buildingName: string;
  occupancy: number;
  capacity: number;
  utilizationPercent: number;
  status: string;
}

interface BuildingEnergy {
  buildingId: string;
  buildingName: string;
  buildingCode: string;
  currentKwh: number;
  thresholdKwh: number;
  meterCount: number;
}

interface EnergyPoint {
  label: string;
  totalKwh: number;
}

function EnergyTrendChart({ points }: { points: EnergyPoint[] }) {
  if (points.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-slate-500">
        No energy telemetry points recorded yet.
      </p>
    );
  }

  const width = 560;
  const height = 180;
  const padX = 34;
  const padY = 20;
  const values = points.map((p) => p.totalKwh);
  const minVal = Math.max(0, Math.floor(Math.min(...values) * 0.85));
  const maxVal = Math.max(minVal + 10, Math.ceil(Math.max(...values) * 1.1));

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((p.totalKwh - minVal) / (maxVal - minVal)) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${
    height - padY
  } L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full"
        role="img"
        aria-label="Campus energy consumption trend chart"
      >
        <defs>
          <linearGradient id="energyAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          const val = Math.round(maxVal - ratio * (maxVal - minVal));
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="4 4"
              />
              <text
                x={4}
                y={y + 4}
                fontSize="10"
                fill="currentColor"
                className="text-slate-400"
              >
                {val}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill="url(#energyAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="3.5" fill="#f59e0b" />
            <text
              x={c.x}
              y={height - 4}
              textAnchor="middle"
              fontSize="9.5"
              fill="currentColor"
              className="text-slate-400"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function IoTPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [devices, setDevices] = useState<IoTDevice[]>([]);
  const [occupancyRooms, setOccupancyRooms] = useState<OccupancyRoom[]>([]);
  const [buildingEnergy, setBuildingEnergy] = useState<BuildingEnergy[]>([]);
  const [energyTrend, setEnergyTrend] = useState<EnergyPoint[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [autoLive, setAutoLive] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const loadTelemetry = useCallback(async () => {
    try {
      const [meRes, iotRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/iot/devices", { cache: "no-store" }),
      ]);
      const [meJson, iotJson] = await Promise.all([meRes.json(), iotRes.json()]);
      if (meRes.ok) setUser(meJson.user);
      if (iotRes.ok) {
        setDevices(iotJson.devices);
        setOccupancyRooms(iotJson.occupancyRooms);
        setBuildingEnergy(iotJson.buildingEnergy);
        setEnergyTrend(iotJson.energyTrend);
      }
    } catch {
      setToast({ type: "error", message: "Failed to load IoT telemetry." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/iot/devices", { cache: "no-store" }),
    ])
      .then(async ([meRes, iotRes]) => {
        const [meJson, iotJson] = await Promise.all([meRes.json(), iotRes.json()]);
        if (!active) return;
        if (meRes.ok) setUser(meJson.user);
        if (iotRes.ok) {
          setDevices(iotJson.devices);
          setOccupancyRooms(iotJson.occupancyRooms);
          setBuildingEnergy(iotJson.buildingEnergy);
          setEnergyTrend(iotJson.energyTrend);
        }
      })
      .catch(() => {
        if (active) setToast({ type: "error", message: "Failed to load IoT telemetry." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const runSimulation = useCallback(
    async (spikeMode = false) => {
      setSimulating(true);
      try {
        const res = await fetch("/api/iot/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ spikeMode }),
        });
        const data = await res.json();
        if (!res.ok) {
          setToast({ type: "error", message: data.error || "Simulation failed" });
          return;
        }

        if (data.alertsTriggered > 0) {
          setToast({
            type: "info",
            message: `Simulated ${data.simulatedDevices} devices: ${data.alertsTriggered} threshold alert(s) & ${data.ticketsCreated} auto-ticket(s) created.`,
          });
        } else {
          setToast({
            type: "success",
            message: `Telemetry updated across ${data.simulatedDevices} campus sensors.`,
          });
        }
        await loadTelemetry();
      } catch {
        setToast({ type: "error", message: "Network error running simulator." });
      } finally {
        setSimulating(false);
      }
    },
    [loadTelemetry]
  );

  useEffect(() => {
    if (!autoLive) return;
    const canSimulate = user?.role === "ADMIN" || user?.role === "FACULTY";
    const id = setInterval(() => {
      if (canSimulate) {
        void runSimulation(false);
      } else {
        void loadTelemetry();
      }
    }, 10000);
    return () => clearInterval(id);
  }, [autoLive, user?.role, runSimulation, loadTelemetry]);

  const canControlSimulator = user?.role === "ADMIN" || user?.role === "FACULTY";
  const filteredDevices =
    typeFilter === "ALL" ? devices : devices.filter((d) => d.type === typeFilter);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Simulator Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            IoT &amp; Energy Monitoring
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time room occupancy, thermal telemetry, and building power metering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoLive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              autoLive
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${autoLive ? "animate-pulse" : ""}`} />
            {autoLive ? "Live Polling ON" : "Auto-Live (10s)"}
          </button>

          {canControlSimulator ? (
            <>
              <button
                type="button"
                disabled={simulating}
                onClick={() => void runSimulation(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                {simulating ? "Simulating..." : "Simulate Tick"}
              </button>
              <button
                type="button"
                disabled={simulating}
                onClick={() => void runSimulation(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Simulate Threshold Spike
              </button>
            </>
          ) : null}
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Room Occupancy vs Capacity */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Room Occupancy vs. Capacity
              </h2>
            </div>
            <Badge tone="blue">{occupancyRooms.length} rooms</Badge>
          </div>

          <div className="space-y-3.5">
            {occupancyRooms.map((r) => {
              const barPct = Math.min(100, r.utilizationPercent);
              const over = r.occupancy > r.capacity;
              return (
                <div key={r.deviceId}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {r.roomCode} · {r.roomName}
                    </span>
                    <span
                      className={`shrink-0 font-semibold ${
                        over ? "text-rose-600 dark:text-rose-400" : "text-slate-500"
                      }`}
                    >
                      {r.occupancy} / {r.capacity} ({r.utilizationPercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        over
                          ? "bg-rose-500"
                          : r.utilizationPercent >= 80
                            ? "bg-amber-500"
                            : "bg-blue-600"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Energy Usage Charts */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Campus Energy Consumption (kWh)
              </h2>
            </div>
            <Badge tone="amber">
              {buildingEnergy.reduce((s, b) => s + b.currentKwh, 0).toFixed(1)} kWh total
            </Badge>
          </div>

          <EnergyTrendChart points={energyTrend} />

          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 dark:border-slate-800">
            {buildingEnergy.map((b) => {
              const pct = Math.min(
                100,
                Math.round((b.currentKwh / Math.max(1, b.thresholdKwh)) * 100)
              );
              return (
                <div
                  key={b.buildingId}
                  className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
                >
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {b.buildingCode}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{b.buildingName}</p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                    {b.currentKwh} kWh
                  </p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Device Fleet Directory */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              IoT Device Fleet ({filteredDevices.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "ALL", label: "All" },
              { id: "OCCUPANCY_SENSOR", label: "Occupancy" },
              { id: "THERMOSTAT", label: "Thermostats" },
              { id: "ENERGY_METER", label: "Energy Meters" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  typeFilter === tab.id
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredDevices.length === 0 ? (
          <EmptyState
            icon={<Thermometer className="h-6 w-6" />}
            title="No sensors found"
            description="No IoT devices matched the selected category."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Device</th>
                    <th className="py-2.5 pr-4">Location</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Current Reading</th>
                    <th className="py-2.5 pr-4">Max Threshold</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredDevices.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {d.name}
                        </p>
                        <p className="font-mono text-xs text-slate-400">{d.deviceCode}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                        {d.room.code} · {d.room.buildingName}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {d.type.replace("_", " ")}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                        {d.lastValue} {d.unit}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {d.thresholdMax} {d.unit}
                      </td>
                      <td className="py-3 text-right">
                        <Badge tone={d.status === "WARNING" ? "amber" : "green"}>
                          {d.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="grid gap-3 sm:grid-cols-2 md:hidden">
              {filteredDevices.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {d.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {d.room.code} · {d.deviceCode}
                      </p>
                    </div>
                    <Badge tone={d.status === "WARNING" ? "amber" : "green"}>
                      {d.status}
                    </Badge>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between text-xs">
                    <span className="text-lg font-bold text-slate-900 dark:text-white">
                      {d.lastValue} {d.unit}
                    </span>
                    <span className="text-slate-500">
                      Limit: {d.thresholdMax} {d.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
