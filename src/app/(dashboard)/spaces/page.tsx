"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CalendarPlus,
  Users,
  Search,
  Plus,
  Clock,
  MapPin,
  XCircle,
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

interface Building {
  id: string;
  name: string;
  code: string;
  floors: number;
  address: string;
  _count?: { rooms: number };
}

interface Room {
  id: string;
  buildingId: string;
  name: string;
  code: string;
  type: "CLASSROOM" | "LAB" | "AUDITORIUM" | "STUDY_ROOM";
  capacity: number;
  floor: number;
  amenities: string;
  building: Building;
  devices: Array<{
    id: string;
    type: string;
    status: string;
    lastValue: number;
    unit: string;
  }>;
  _count: { bookings: number };
}

interface Booking {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  purpose: string;
  startTime: string;
  endTime: string;
  status: "CONFIRMED" | "CANCELLED";
  room: { id: string; code: string; name: string; building: { name: string } };
  user: { id: string; name: string; email: string; role: string };
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function SpacesPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [minCap, setMinCap] = useState("");
  const [onlyMyBookings, setOnlyMyBookings] = useState(false);

  // Booking Modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [bookingTitle, setBookingTitle] = useState("");
  const [bookingPurpose, setBookingPurpose] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Admin Add Room Modal
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [newRoom, setNewRoom] = useState({
    buildingId: "",
    name: "",
    code: "",
    type: "CLASSROOM",
    capacity: "30",
    floor: "1",
    amenities: "",
  });
  const [submittingRoom, setSubmittingRoom] = useState(false);

  // Admin Add Building Modal
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [newBuilding, setNewBuilding] = useState({
    name: "",
    code: "",
    floors: "3",
    address: "",
  });
  const [submittingBuilding, setSubmittingBuilding] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (buildingFilter) params.set("buildingId", buildingFilter);
      if (typeFilter) params.set("type", typeFilter);
      if (minCap) params.set("minCapacity", minCap);
      if (search.trim()) params.set("search", search.trim());

      const bookingParams = new URLSearchParams();
      if (onlyMyBookings) bookingParams.set("mine", "true");

      const [meRes, bldRes, rmRes, bkRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/buildings", { cache: "no-store" }),
        fetch(`/api/rooms?${params.toString()}`, { cache: "no-store" }),
        fetch(`/api/bookings?${bookingParams.toString()}`, { cache: "no-store" }),
      ]);

      const [meJson, bldJson, rmJson, bkJson] = await Promise.all([
        meRes.json(),
        bldRes.json(),
        rmRes.json(),
        bkRes.json(),
      ]);

      if (meRes.ok) setUser(meJson.user);
      if (bldRes.ok) {
        setBuildings(bldJson.buildings);
        if (!newRoom.buildingId && bldJson.buildings.length > 0) {
          setNewRoom((prev) => ({ ...prev, buildingId: bldJson.buildings[0].id }));
        }
      }
      if (rmRes.ok) setRooms(rmJson.rooms);
      if (bkRes.ok) setBookings(bkJson.bookings);
    } catch {
      setToast({ type: "error", message: "Failed to load campus spaces." });
    } finally {
      setLoading(false);
    }
  }, [buildingFilter, typeFilter, minCap, search, onlyMyBookings, newRoom.buildingId]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (buildingFilter) params.set("buildingId", buildingFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (minCap) params.set("minCapacity", minCap);
    if (search.trim()) params.set("search", search.trim());

    const bookingParams = new URLSearchParams();
    if (onlyMyBookings) bookingParams.set("mine", "true");

    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/buildings", { cache: "no-store" }),
      fetch(`/api/rooms?${params.toString()}`, { cache: "no-store" }),
      fetch(`/api/bookings?${bookingParams.toString()}`, { cache: "no-store" }),
    ])
      .then(async ([meRes, bldRes, rmRes, bkRes]) => {
        const [meJson, bldJson, rmJson, bkJson] = await Promise.all([
          meRes.json(),
          bldRes.json(),
          rmRes.json(),
          bkRes.json(),
        ]);
        if (!active) return;
        if (meRes.ok) setUser(meJson.user);
        if (bldRes.ok) {
          setBuildings(bldJson.buildings);
          setNewRoom((prev) =>
            prev.buildingId || bldJson.buildings.length === 0
              ? prev
              : { ...prev, buildingId: bldJson.buildings[0].id }
          );
        }
        if (rmRes.ok) setRooms(rmJson.rooms);
        if (bkRes.ok) setBookings(bkJson.bookings);
      })
      .catch(() => {
        if (active) setToast({ type: "error", message: "Failed to load campus spaces." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildingFilter, typeFilter, minCap, search, onlyMyBookings]);

  function openBookingModal(roomId: string) {
    const start = new Date();
    start.setHours(start.getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    setSelectedRoomId(roomId);
    setBookingTitle("");
    setBookingPurpose("");
    setStartTime(toLocalInputValue(start));
    setEndTime(toLocalInputValue(end));
    setBookingError(null);
    setBookingModalOpen(true);
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    setBookingError(null);
    setSubmittingBooking(true);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: selectedRoomId,
          title: bookingTitle,
          purpose: bookingPurpose,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || "Could not create booking");
        return;
      }

      setBookingModalOpen(false);
      setToast({
        type: "success",
        message: `Confirmed booking "${data.booking.title}" in ${data.booking.room.code}.`,
      });
      await loadAll();
    } catch {
      setBookingError("Network error submitting booking.");
    } finally {
      setSubmittingBooking(false);
    }
  }

  async function handleCancelBooking(id: string) {
    try {
      const res = await fetch(`/api/bookings/${id}`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to cancel booking." });
        return;
      }
      setToast({ type: "info", message: "Booking cancelled." });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error cancelling booking." });
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingRoom(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newRoom,
          capacity: Number(newRoom.capacity),
          floor: Number(newRoom.floor),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to create room." });
        return;
      }
      setRoomModalOpen(false);
      setNewRoom((prev) => ({ ...prev, name: "", code: "", amenities: "" }));
      setToast({ type: "success", message: `Added room ${data.room.code}.` });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error creating room." });
    } finally {
      setSubmittingRoom(false);
    }
  }

  async function handleCreateBuilding(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingBuilding(true);
    try {
      const res = await fetch("/api/buildings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newBuilding,
          floors: Number(newBuilding.floors),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to create building." });
        return;
      }
      setBuildingModalOpen(false);
      setNewBuilding({ name: "", code: "", floors: "3", address: "" });
      setToast({ type: "success", message: `Added building ${data.building.name}.` });
      await loadAll();
    } catch {
      setToast({ type: "error", message: "Network error creating building." });
    } finally {
      setSubmittingBuilding(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Campus Spaces &amp; Room Booking
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Browse classrooms, labs, and study pods with server-enforced overlap prevention.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user?.role === "ADMIN" ? (
            <>
              <button
                type="button"
                onClick={() => setBuildingModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Add Building
              </button>
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Add Room
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (rooms.length > 0) openBookingModal(rooms[0].id);
            }}
            disabled={rooms.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
          >
            <CalendarPlus className="h-4 w-4" />
            New Booking
          </button>
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room, code, amenities..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Filter by building"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Buildings</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by room type"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Room Types</option>
            <option value="CLASSROOM">Classroom</option>
            <option value="LAB">Lab</option>
            <option value="AUDITORIUM">Auditorium</option>
            <option value="STUDY_ROOM">Study Room</option>
          </select>

          <input
            type="number"
            min={0}
            value={minCap}
            onChange={(e) => setMinCap(e.target.value)}
            placeholder="Min capacity (e.g. 20)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </Card>

      {/* Rooms Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No matching rooms"
          description="Try clearing your search or capacity filters to see available campus rooms."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const occ = room.devices.find((d) => d.type === "OCCUPANCY_SENSOR");
            return (
              <Card key={room.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold tracking-wide text-blue-600 dark:text-blue-400">
                        {room.code}
                      </span>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {room.name}
                      </h3>
                    </div>
                    <Badge tone="neutral">{room.type.replace("_", " ")}</Badge>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {room.building.name}, Fl {room.floor}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      Capacity {room.capacity}
                    </span>
                  </div>

                  {room.amenities ? (
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {room.amenities}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="text-xs">
                    {occ ? (
                      <Badge tone={occ.status === "WARNING" ? "amber" : "green"}>
                        {Math.round(occ.lastValue)}/{room.capacity} present
                      </Badge>
                    ) : (
                      <span className="text-slate-400">
                        {room._count.bookings} active booking(s)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openBookingModal(room.id)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Book Room
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Room Bookings Section */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Scheduled Bookings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All confirmed and cancelled reservations across campus rooms.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyMyBookings}
              onChange={(e) => setOnlyMyBookings(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Show only my bookings
          </label>
        </div>

        {bookings.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-6 w-6" />}
            title="No bookings found"
            description="Create a room booking to reserve a space for lectures, labs, or group study."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-3 pr-4">Event / Purpose</th>
                    <th className="py-3 pr-4">Room</th>
                    <th className="py-3 pr-4">Reserved By</th>
                    <th className="py-3 pr-4">Schedule</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bookings.map((b) => {
                    const canCancel =
                      b.status === "CONFIRMED" &&
                      (user?.role === "ADMIN" || user?.id === b.userId);
                    return (
                      <tr key={b.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {b.title}
                          </p>
                          {b.purpose ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {b.purpose}
                            </p>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {b.room.code}
                          </span>
                          <span className="block text-slate-500">{b.room.name}</span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                          {b.user.name}
                          <span className="block text-slate-400">{b.user.role}</span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                          {new Date(b.startTime).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          ·{" "}
                          {new Date(b.startTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          –{" "}
                          {new Date(b.endTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge tone={b.status === "CONFIRMED" ? "green" : "neutral"}>
                            {b.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          {canCancel ? (
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(b.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/60"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="space-y-3 md:hidden">
              {bookings.map((b) => {
                const canCancel =
                  b.status === "CONFIRMED" &&
                  (user?.role === "ADMIN" || user?.id === b.userId);
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {b.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.room.code} · {b.room.name}
                        </p>
                      </div>
                      <Badge tone={b.status === "CONFIRMED" ? "green" : "neutral"}>
                        {b.status}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                      {new Date(b.startTime).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {new Date(b.endTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>By {b.user.name}</span>
                      {canCancel ? (
                        <button
                          type="button"
                          onClick={() => void handleCancelBooking(b.id)}
                          className="font-semibold text-rose-600 dark:text-rose-400"
                        >
                          Cancel
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Book Room Modal */}
      <Modal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="Reserve Campus Room"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          {bookingError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/70 dark:text-rose-200"
            >
              {bookingError}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Room
            </label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name} (Cap {r.capacity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Event Title
            </label>
            <input
              type="text"
              required
              value={bookingTitle}
              onChange={(e) => setBookingTitle(e.target.value)}
              placeholder="e.g., AI Study Group Review"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Purpose (Optional)
            </label>
            <input
              type="text"
              value={bookingPurpose}
              onChange={(e) => setBookingPurpose(e.target.value)}
              placeholder="Project rehearsal, lab prep, office hours..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                End Time
              </label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookingModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingBooking}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submittingBooking ? "Checking availability..." : "Confirm Booking"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Add Room Modal */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title="Add Campus Room"
      >
        <form onSubmit={handleCreateRoom} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Building</label>
            <select
              required
              value={newRoom.buildingId}
              onChange={(e) => setNewRoom({ ...newRoom, buildingId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Room Code</label>
              <input
                type="text"
                required
                placeholder="ENG-210"
                value={newRoom.code}
                onChange={(e) => setNewRoom({ ...newRoom, code: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Room Name</label>
              <input
                type="text"
                required
                placeholder="Systems Lab"
                value={newRoom.name}
                onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Type</label>
              <select
                value={newRoom.type}
                onChange={(e) => setNewRoom({ ...newRoom, type: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="CLASSROOM">Classroom</option>
                <option value="LAB">Lab</option>
                <option value="AUDITORIUM">Auditorium</option>
                <option value="STUDY_ROOM">Study Room</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={newRoom.capacity}
                onChange={(e) => setNewRoom({ ...newRoom, capacity: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Floor</label>
              <input
                type="number"
                min={0}
                required
                value={newRoom.floor}
                onChange={(e) => setNewRoom({ ...newRoom, floor: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Amenities</label>
            <input
              type="text"
              placeholder="Projector, Whiteboard, Lab Benches"
              value={newRoom.amenities}
              onChange={(e) => setNewRoom({ ...newRoom, amenities: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingRoom}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {submittingRoom ? "Saving..." : "Save Room"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Add Building Modal */}
      <Modal
        open={buildingModalOpen}
        onClose={() => setBuildingModalOpen(false)}
        title="Add Campus Building"
      >
        <form onSubmit={handleCreateBuilding} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Building Code</label>
              <input
                type="text"
                required
                placeholder="LIB"
                value={newBuilding.code}
                onChange={(e) => setNewBuilding({ ...newBuilding, code: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Floors</label>
              <input
                type="number"
                min={1}
                required
                value={newBuilding.floors}
                onChange={(e) => setNewBuilding({ ...newBuilding, floors: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Building Name</label>
            <input
              type="text"
              required
              placeholder="Central Library"
              value={newBuilding.name}
              onChange={(e) => setNewBuilding({ ...newBuilding, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Address</label>
            <input
              type="text"
              required
              placeholder="75 Quad Way"
              value={newBuilding.address}
              onChange={(e) => setNewBuilding({ ...newBuilding, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBuildingModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingBuilding}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {submittingBuilding ? "Saving..." : "Save Building"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
