"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  QrCode,
  CheckCircle2,
  ClipboardCheck,
  Users,
  PlusCircle,
  Clock,
} from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  Skeleton,
  ToastBanner,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import type { AttendanceStatus } from "@/lib/validations";

interface StudentStat {
  student: { id: string; name: string; email: string; department: string };
  present: number;
  late: number;
  absent: number;
  excused: number;
  countedSessions: number;
  attendancePercent: number;
}

interface AttendanceSessionItem {
  id: string;
  topic: string;
  sessionDate: string;
  expiresAt: string;
  checkInCode?: string;
  checkedInByMe?: boolean;
  presentCount?: number;
  totalLogged?: number;
  logs?: Array<{
    id: string;
    studentId: string;
    status: AttendanceStatus;
    method: string;
  }>;
}

interface CourseItem {
  id: string;
  code: string;
  title: string;
  schedule: string;
  semester: string;
  faculty: { id: string; name: string; email: string };
  room: { code: string; name: string };
  enrolledCount: number;
  activeSessions: AttendanceSessionItem[];
  recentSessions: AttendanceSessionItem[];
  studentStats: StudentStat[];
  avgAttendancePercent: number;
}

function SimulatedQrBadge({ code }: { code: string }) {
  // Deterministic visual QR matrix derived from check-in code characters
  const cells = Array.from({ length: 49 }, (_, idx) => {
    const ch = code.charCodeAt(idx % code.length) || 65;
    const isCorner =
      (idx % 7 < 2 && Math.floor(idx / 7) < 2) ||
      (idx % 7 >= 5 && Math.floor(idx / 7) < 2) ||
      (idx % 7 < 2 && Math.floor(idx / 7) >= 5);
    return isCorner || ((ch + idx * 7) % 3 !== 0);
  });

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700">
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((filled, i) => (
          <div
            key={i}
            className={`h-2.5 w-2.5 rounded-[1px] ${
              filled ? "bg-slate-900" : "bg-slate-100"
            }`}
          />
        ))}
      </div>
      <span className="mt-2 font-mono text-xs font-bold tracking-widest text-slate-900">
        {code}
      </span>
    </div>
  );
}

export default function AttendancePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Student check-in form
  const [checkInCode, setCheckInCode] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);

  // Faculty new session form
  const [topic, setTopic] = useState("Lecture Check-In");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [creatingSession, setCreatingSession] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [meRes, coursesRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/courses", { cache: "no-store" }),
      ]);
      const [meJson, coursesJson] = await Promise.all([
        meRes.json(),
        coursesRes.json(),
      ]);

      if (meRes.ok) setUser(meJson.user);
      if (coursesRes.ok) {
        const list: CourseItem[] = coursesJson.courses;
        setCourses(list);
        if (list.length > 0) {
          setSelectedCourseId((prev) =>
            prev && list.some((c) => c.id === prev) ? prev : list[0].id
          );
        }
      }
    } catch {
      setToast({ type: "error", message: "Failed to load attendance records." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/courses", { cache: "no-store" }),
    ])
      .then(async ([meRes, coursesRes]) => {
        const [meJson, coursesJson] = await Promise.all([
          meRes.json(),
          coursesRes.json(),
        ]);
        if (!active) return;
        if (meRes.ok) setUser(meJson.user);
        if (coursesRes.ok) {
          const list: CourseItem[] = coursesJson.courses;
          setCourses(list);
          if (list.length > 0) {
            setSelectedCourseId((prev) =>
              prev && list.some((c) => c.id === prev) ? prev : list[0].id
            );
          }
        }
      })
      .catch(() => {
        if (active) setToast({ type: "error", message: "Failed to load attendance records." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null;

  const effectiveSessionId = activeCourse?.recentSessions.some(
    (s) => s.id === selectedSessionId
  )
    ? selectedSessionId
    : activeCourse?.recentSessions[0]?.id ?? "";

  async function handleStudentCheckIn(e: React.FormEvent) {
    e.preventDefault();
    setCheckingIn(true);
    try {
      const res = await fetch("/api/attendance/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkInCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Check-in failed" });
        return;
      }
      setCheckInCode("");
      setToast({
        type: "success",
        message: `Checked into ${data.course.code} (${data.topic})!`,
      });
      await loadData();
    } catch {
      setToast({ type: "error", message: "Network error during check-in." });
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCourse) return;
    setCreatingSession(true);
    try {
      const res = await fetch("/api/attendance/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourse.id,
          topic,
          durationMinutes: Number(durationMinutes),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Failed to start session" });
        return;
      }
      setToast({
        type: "success",
        message: `Live session started! Share code: ${data.session.checkInCode}`,
      });
      await loadData();
      setSelectedSessionId(data.session.id);
    } catch {
      setToast({ type: "error", message: "Network error starting session." });
    } finally {
      setCreatingSession(false);
    }
  }

  async function handleMarkStudent(studentId: string, status: AttendanceStatus) {
    if (!effectiveSessionId) return;
    try {
      const res = await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: effectiveSessionId,
          studentId,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "error", message: data.error || "Could not update status" });
        return;
      }
      await loadData();
    } catch {
      setToast({ type: "error", message: "Network error updating attendance." });
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-44" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const isStudent = user?.role === "STUDENT";
  const selectedSession =
    activeCourse?.recentSessions.find((s) => s.id === effectiveSessionId) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Smart Attendance System
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isStudent
            ? "Check into live lectures via QR/session code and track your course attendance percentage."
            : "Generate live QR check-in codes, mark session rosters, and monitor student attendance rates."}
        </p>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Student QR / Code Check-In Box */}
      {isStudent ? (
        <Card className="p-5 border-emerald-200 dark:border-emerald-900/70">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Live Lecture Check-In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter the session code shown by your instructor (try{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    CS301LIVE
                  </code>{" "}
                  for the active demo session).
                </p>
              </div>
            </div>

            <form
              onSubmit={handleStudentCheckIn}
              className="flex w-full flex-col gap-2 sm:flex-row md:w-auto"
            >
              <input
                type="text"
                required
                value={checkInCode}
                onChange={(e) => setCheckInCode(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. CS301LIVE)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm uppercase tracking-wider outline-none focus:border-emerald-500 sm:w-56 dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={checkingIn}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {checkingIn ? "Checking in..." : "Check In"}
              </button>
            </form>
          </div>
        </Card>
      ) : null}

      {/* Course Selector Pills */}
      {courses.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No courses assigned"
          description="Courses assigned to or enrolled by your account will appear here."
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {courses.map((c) => {
              const selected = activeCourse?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    selected
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <p className="text-xs font-bold">{c.code}</p>
                  <p
                    className={`text-xs ${
                      selected ? "text-blue-100" : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {c.title}
                  </p>
                </button>
              );
            })}
          </div>

          {activeCourse ? (
            <div className="space-y-6">
              {/* Course Summary Card */}
              <Card className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{activeCourse.code}</Badge>
                      <Badge tone="neutral">{activeCourse.room.code}</Badge>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {activeCourse.schedule}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                      {activeCourse.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Instructor: {activeCourse.faculty.name} · {activeCourse.enrolledCount}{" "}
                      enrolled students
                    </p>
                  </div>

                  <div className="flex items-center gap-4 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {isStudent ? "My Attendance" : "Course Avg"}
                      </p>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white">
                        {activeCourse.avgAttendancePercent}%
                      </p>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Faculty / Admin: Start Live QR Session */}
              {!isStudent ? (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card className="p-5">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                      <PlusCircle className="h-4 w-4 text-blue-600" />
                      Open Live QR / Code Check-In Session
                    </h3>
                    <form onSubmit={handleStartSession} className="mt-4 space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Session Topic
                        </label>
                        <input
                          type="text"
                          required
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Window Duration (minutes)
                        </label>
                        <select
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="15">15 minutes</option>
                          <option value="45">45 minutes</option>
                          <option value="90">90 minutes</option>
                          <option value="180">3 hours</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={creatingSession}
                        className="w-full rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {creatingSession
                          ? "Generating Code..."
                          : "Generate Live Check-In Code"}
                      </button>
                    </form>
                  </Card>

                  <Card className="p-5">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                      <QrCode className="h-4 w-4 text-emerald-600" />
                      Active Check-In Codes
                    </h3>
                    {activeCourse.activeSessions.length === 0 ? (
                      <div className="mt-4">
                        <EmptyState
                          icon={<Clock className="h-5 w-5" />}
                          title="No active check-in session"
                          description="Open a session on the left to display a live check-in code and simulated QR."
                        />
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {activeCourse.activeSessions.map((as) => (
                          <div
                            key={as.id}
                            className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/70 dark:bg-emerald-950/30"
                          >
                            <div>
                              <Badge tone="green">LIVE</Badge>
                              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                                {as.topic}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Expires{" "}
                                {new Date(as.expiresAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </div>
                            {as.checkInCode ? (
                              <SimulatedQrBadge code={as.checkInCode} />
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              ) : null}

              {/* Student Breakdown & Attendance Percentage */}
              <Card className="p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {isStudent
                        ? "My Attendance Breakdown"
                        : "Enrolled Students & Session Roster"}
                    </h3>
                  </div>

                  {!isStudent && activeCourse.recentSessions.length > 0 ? (
                    <select
                      value={effectiveSessionId}
                      onChange={(e) => setSelectedSessionId(e.target.value)}
                      aria-label="Select session to mark"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                    >
                      {activeCourse.recentSessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {new Date(s.sessionDate).toLocaleDateString()} — {s.topic}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2.5 pr-4">Student</th>
                        <th className="py-2.5 pr-4">Present / Late / Absent</th>
                        <th className="py-2.5 pr-4">Attendance %</th>
                        {!isStudent && selectedSession ? (
                          <th className="py-2.5 text-right">Mark Selected Session</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeCourse.studentStats.map((st) => {
                        const sessionLog = selectedSession?.logs?.find(
                          (l) => l.studentId === st.student.id
                        );
                        return (
                          <tr key={st.student.id}>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900 dark:text-white">
                                {st.student.name}
                              </p>
                              <p className="text-xs text-slate-500">{st.student.email}</p>
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                              <span className="text-emerald-600 font-semibold">
                                {st.present}P
                              </span>{" "}
                              /{" "}
                              <span className="text-amber-600 font-semibold">
                                {st.late}L
                              </span>{" "}
                              /{" "}
                              <span className="text-rose-600 font-semibold">
                                {st.absent}A
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2.5">
                                <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                  <div
                                    className={`h-full rounded-full ${
                                      st.attendancePercent >= 75
                                        ? "bg-emerald-500"
                                        : "bg-rose-500"
                                    }`}
                                    style={{ width: `${st.attendancePercent}%` }}
                                  />
                                </div>
                                <span className="text-xs font-bold">
                                  {st.attendancePercent}%
                                </span>
                              </div>
                            </td>
                            {!isStudent && selectedSession ? (
                              <td className="py-3 text-right">
                                <div className="inline-flex gap-1">
                                  {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map(
                                    (statusOption) => {
                                      const active = sessionLog?.status === statusOption;
                                      return (
                                        <button
                                          key={statusOption}
                                          type="button"
                                          onClick={() =>
                                            void handleMarkStudent(
                                              st.student.id,
                                              statusOption
                                            )
                                          }
                                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                                            active
                                              ? "bg-blue-600 text-white"
                                              : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                          }`}
                                        >
                                          {statusOption}
                                        </button>
                                      );
                                    }
                                  )}
                                </div>
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="space-y-3 md:hidden">
                  {activeCourse.studentStats.map((st) => {
                    const sessionLog = selectedSession?.logs?.find(
                      (l) => l.studentId === st.student.id
                    );
                    return (
                      <div
                        key={st.student.id}
                        className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {st.student.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {st.present}P · {st.late}L · {st.absent}A
                            </p>
                          </div>
                          <Badge tone={st.attendancePercent >= 75 ? "green" : "red"}>
                            {st.attendancePercent}%
                          </Badge>
                        </div>
                        {!isStudent && selectedSession ? (
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map(
                              (statusOption) => {
                                const active = sessionLog?.status === statusOption;
                                return (
                                  <button
                                    key={statusOption}
                                    type="button"
                                    onClick={() =>
                                      void handleMarkStudent(st.student.id, statusOption)
                                    }
                                    className={`rounded-lg py-1 text-[10px] font-semibold ${
                                      active
                                        ? "bg-blue-600 text-white"
                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                  >
                                    {statusOption}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
