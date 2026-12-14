import { z } from "zod";

export const ROLES = ["ADMIN", "FACULTY", "STUDENT"] as const;
export type UserRole = (typeof ROLES)[number];

export const ROOM_TYPES = ["CLASSROOM", "LAB", "AUDITORIUM", "STUDY_ROOM"] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ATTENDANCE_STATUSES = ["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const buildingSchema = z.object({
  name: z.string().trim().min(2, "Building name is required").max(100),
  code: z
    .string()
    .trim()
    .min(2, "Building code is required")
    .max(16)
    .transform((v) => v.toUpperCase()),
  floors: z.coerce.number().int().min(1).max(100),
  address: z.string().trim().min(3, "Address is required").max(200),
});

export const roomSchema = z.object({
  buildingId: z.string().trim().min(1, "Building is required"),
  name: z.string().trim().min(2, "Room name is required").max(100),
  code: z
    .string()
    .trim()
    .min(2, "Room code is required")
    .max(24)
    .transform((v) => v.toUpperCase()),
  type: z.enum(ROOM_TYPES),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(2000),
  floor: z.coerce.number().int().min(0).max(100),
  amenities: z.string().trim().max(300).optional().default(""),
});

export const bookingCreateSchema = z
  .object({
    roomId: z.string().trim().min(1, "Room is required"),
    title: z.string().trim().min(2, "Booking title is required").max(120),
    purpose: z.string().trim().max(300).optional().default(""),
    startTime: z.string().trim().min(1, "Start time is required"),
    endTime: z.string().trim().min(1, "End time is required"),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);
    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid start time",
        path: ["startTime"],
      });
      return;
    }
    if (Number.isNaN(end.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid end time",
        path: ["endTime"],
      });
      return;
    }
    if (end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End time must be after start time",
        path: ["endTime"],
      });
    }
    const diffHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    if (diffHours > 12) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Booking duration cannot exceed 12 hours",
        path: ["endTime"],
      });
    }
  });

export const attendanceSessionSchema = z.object({
  courseId: z.string().trim().min(1, "Course is required"),
  topic: z.string().trim().min(2, "Topic is required").max(140).default("Regular Lecture"),
  durationMinutes: z.coerce.number().int().min(5).max(240).default(45),
});

export const attendanceCheckInSchema = z.object({
  checkInCode: z
    .string()
    .trim()
    .min(4, "Enter a valid check-in code")
    .max(16)
    .transform((v) => v.toUpperCase()),
});

export const facultyMarkAttendanceSchema = z.object({
  sessionId: z.string().trim().min(1, "Session is required"),
  studentId: z.string().trim().min(1, "Student is required"),
  status: z.enum(ATTENDANCE_STATUSES),
});

export const iotSimulateSchema = z.object({
  spikeMode: z.boolean().optional().default(false),
});

export const maintenanceCreateSchema = z.object({
  roomId: z.string().trim().min(1, "Room is required"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(1000),
  priority: z.enum(TICKET_PRIORITIES).default("MEDIUM"),
});

export const maintenanceUpdateSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assignedToId: z.string().trim().nullable().optional(),
});
