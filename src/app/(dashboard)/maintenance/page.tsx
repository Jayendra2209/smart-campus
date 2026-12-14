"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Wrench,
  AlertTriangle,
  Plus,
  CheckCheck,
  ShieldAlert,
} from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  ToastBanner,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";

interface Ticket {
  id: string;
  roomId: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  source: "MANUAL" | "AUTO_ALERT";
  createdAt: string;
  room: { id: string; code: string; name: string; building: { name: string } };
  reportedBy: { id: string; name: string; role: string };
  assignedTo: { id: string; name: string; role: string } | null;
}

interface AlertItem {
  id: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  message: string;
  acknowledged: boolean;
  createdAt: string;
  room: { code: string; name: string; building: { name: string } };
  device: { name: string; deviceCode: string };
  ticket: { id: string; status: string; title: string } | null;
}

interface StaffOption {
  id: string;
  name: string;
  role: string;
}

interface RoomOption {
  id: string;
  code: string;
  name: string;
  building: { name: string };
}

const priorityTone = {
  LOW: "neutral",
  MEDIUM: "blue",
  HIGH: "amber",
  CRITICAL: "red",
} as const;

const statusTone = {
  OPEN: "amber",
  IN_PROGRESS: "blue",
  RESOLVED: "green",
} as const;

export default function MaintenancePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Submit Ticket Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">(
    "MEDIUM"
  );
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const [meRes, mRes, aRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch(`/api/maintenance?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/alerts", { cache: "no-store" }),
      ]);

      const [meJson, mJson, aJson] = await Promise.all([
        meRes.json(),
        mRes.json(),
        aRes.json(),
      ]);

      if (meRes.ok) setUser(meJson.user);
      if (mRes.ok) {
        setTickets(mJson.tickets);
        setStaff(mJson.staff);
        setRooms(mJson.rooms);
        if (!roomId && mJson.rooms.length > 0) {
          setRoomId(mJson.rooms[0].id);
        }
      }
      if (aRes.ok) setAlerts(aJson.alerts);
    } catch {
      setToast({ type: "error", message: "Failed to load maintenance & alerts." });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roomId]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);

    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch(`/api/maintenance?${params.toString()}`, { cache: "no-store" }),
      fetch("/api/alerts", { cache: "no-store" }),
    ])
      .then(async ([meRes, mRes, aRes]) => {
        const [meJson, mJson, aJson] = await Promise.all([
          meRes.json(),
          mRes.json(),
          aRes.json(),
        ]);
        if (!active) return;
        if (meRes.ok) setUser(meJson.user);
        if (mRes.ok) {
          setTickets(mJson.tickets);
          setStaff(mJson.staff);
          setRooms(mJson.rooms);
          setRoomId((prev) =>
            prev || mJson.rooms.length === 0 ? prev : mJson.rooms[0].id
          );
        }
        if (aRes.ok) setAlerts(aJson.alerts);
      })
      .catch(() => {
        if (active) setToast({ type: "error", message: "Failed to load maintenance & alerts." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, title, description, priority }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to submit ticket" });
        return;
      }
      setModalOpen(false);
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setToast({
        type: "success",
        message: `Submitted ticket "${data.ticket.title}".`,
      });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error submitting ticket." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateTicket(
    ticketId: string,
    payload: { status?: string; assignedToId?: string | null }
  ) {
    try {
      const res = await fetch(`/api/maintenance/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to update ticket" });
        return;
      }
      setToast({ type: "success", message: "Maintenance ticket updated." });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error updating ticket." });
    }
  }

  async function handleAcknowledgeAlert(alertId: string) {
    try {
      const res = await fetch(`/api/alerts/${alertId}`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to acknowledge alert" });
        return;
      }
      setToast({ type: "info", message: "Sensor alert acknowledged." });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error acknowledging alert." });
    }
  }

  const isAdmin = user?.role === "ADMIN";
  const canAckAlerts = user?.role === "ADMIN" || user?.role === "FACULTY";
  const unackedCount = alerts.filter((a) => !a.acknowledged).length;

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-44" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Maintenance &amp; Automated Alerts
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Report facility issues, manage repair workflows, and triage sensor threshold alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Submit Ticket
        </button>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Automated Sensor Alerts */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Automated Sensor Alerts
            </h2>
          </div>
          <Badge tone={unackedCount > 0 ? "red" : "green"}>
            {unackedCount} active
          </Badge>
        </div>

        {alerts.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle className="h-5 w-5" />}
            title="No sensor alerts"
            description="Automated alerts appear here whenever an IoT sensor exceeds its configured threshold."
          />
        ) : (
          <div className="space-y-2.5">
            {alerts.slice(0, 8).map((a) => (
              <div
                key={a.id}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                  a.acknowledged
                    ? "border-slate-200 bg-slate-50/50 opacity-75 dark:border-slate-800 dark:bg-slate-800/30"
                    : "border-amber-200 bg-amber-50/60 dark:border-amber-900/70 dark:bg-amber-950/30"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        a.severity === "CRITICAL"
                          ? "red"
                          : a.severity === "WARNING"
                            ? "amber"
                            : "blue"
                      }
                    >
                      {a.severity}
                    </Badge>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {a.room.code} · {a.device.deviceCode}
                    </span>
                    {a.ticket ? (
                      <Badge tone="neutral">Auto-Ticket: {a.ticket.status}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                    {a.message}
                  </p>
                </div>

                {!a.acknowledged && canAckAlerts ? (
                  <button
                    type="button"
                    onClick={() => void handleAcknowledgeAlert(a.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Acknowledge
                  </button>
                ) : (
                  <span className="shrink-0 text-xs text-slate-400">
                    {a.acknowledged ? "Acknowledged" : "Pending review"}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Maintenance Tickets */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Maintenance Tickets ({tickets.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["ALL", "OPEN", "IN_PROGRESS", "RESOLVED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === st
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {st.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {tickets.length === 0 ? (
          <EmptyState
            icon={<Wrench className="h-6 w-6" />}
            title="No maintenance tickets"
            description="No tickets match the current filter."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Issue</th>
                    <th className="py-2.5 pr-4">Room</th>
                    <th className="py-2.5 pr-4">Priority</th>
                    <th className="py-2.5 pr-4">Assignee</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 max-w-md">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {t.title}
                          </p>
                          {t.source === "AUTO_ALERT" ? (
                            <Badge tone="purple">AUTO</Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {t.description}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Reported by {t.reportedBy.name}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {t.room.code}
                        </span>
                        <span className="block text-slate-500">{t.room.name}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={priorityTone[t.priority]}>{t.priority}</Badge>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {isAdmin ? (
                          <select
                            aria-label={`Assign ${t.title}`}
                            value={t.assignedTo?.id ?? ""}
                            onChange={(e) =>
                              void handleUpdateTicket(t.id, {
                                assignedToId: e.target.value || null,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="">Unassigned</option>
                            {staff.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">
                            {t.assignedTo?.name ?? "Unassigned"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {isAdmin ? (
                          <select
                            aria-label={`Status for ${t.title}`}
                            value={t.status}
                            onChange={(e) =>
                              void handleUpdateTicket(t.id, { status: e.target.value })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="IN_PROGRESS">IN PROGRESS</option>
                            <option value="RESOLVED">RESOLVED</option>
                          </select>
                        ) : (
                          <Badge tone={statusTone[t.status]}>
                            {t.status.replace("_", " ")}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t.room.code} · {t.room.name}
                      </p>
                    </div>
                    <Badge tone={priorityTone[t.priority]}>{t.priority}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    {t.description}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {t.assignedTo ? `Assigned: ${t.assignedTo.name}` : "Unassigned"}
                    </span>
                    {isAdmin ? (
                      <select
                        aria-label={`Status for ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          void handleUpdateTicket(t.id, { status: e.target.value })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    ) : (
                      <Badge tone={statusTone[t.status]}>
                        {t.status.replace("_", " ")}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Submit Ticket Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Maintenance Ticket"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Room / Location
            </label>
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name} ({r.building.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Issue Title
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Projector HDMI cable faulty"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue and location details..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Ticket"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
