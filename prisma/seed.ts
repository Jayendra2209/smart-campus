import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Smart Campus database...");

  // Clear existing data in dependency-safe order for idempotent re-seeding
  await prisma.alert.deleteMany();
  await prisma.maintenanceTicket.deleteMany();
  await prisma.sensorReading.deleteMany();
  await prisma.ioTDevice.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.attendanceSession.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.course.deleteMany();
  await prisma.roomBooking.deleteMany();
  await prisma.room.deleteMany();
  await prisma.building.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Users (1 Admin, 3 Faculty, 12 Students)
  const admin = await prisma.user.create({
    data: {
      name: "Dr. Maya Lin",
      email: "admin@campus.edu",
      passwordHash,
      role: "ADMIN",
      department: "Campus Operations",
    },
  });

  const faculty1 = await prisma.user.create({
    data: {
      name: "Prof. Marcus Vance",
      email: "faculty@campus.edu",
      passwordHash,
      role: "FACULTY",
      department: "Computer Science",
    },
  });

  const faculty2 = await prisma.user.create({
    data: {
      name: "Dr. Elena Rostova",
      email: "elena.rostova@campus.edu",
      passwordHash,
      role: "FACULTY",
      department: "Molecular Biology",
    },
  });

  const faculty3 = await prisma.user.create({
    data: {
      name: "Prof. David Okafor",
      email: "david.okafor@campus.edu",
      passwordHash,
      role: "FACULTY",
      department: "Applied Physics",
    },
  });

  const studentProfiles = [
    { name: "Alex Rivera", email: "student@campus.edu", department: "Computer Science" },
    { name: "Sara Chen", email: "sara.chen@campus.edu", department: "Computer Science" },
    { name: "Liam Patel", email: "liam.patel@campus.edu", department: "Computer Science" },
    { name: "Nadia Al-Mansoor", email: "nadia.almansoor@campus.edu", department: "Electrical Engineering" },
    { name: "Ethan Brooks", email: "ethan.brooks@campus.edu", department: "Computer Science" },
    { name: "Chloe Kim", email: "chloe.kim@campus.edu", department: "Molecular Biology" },
    { name: "Mateo Silva", email: "mateo.silva@campus.edu", department: "Applied Physics" },
    { name: "Priya Nair", email: "priya.nair@campus.edu", department: "Computer Science" },
    { name: "Noah Lindqvist", email: "noah.lindqvist@campus.edu", department: "Electrical Engineering" },
    { name: "Zara Mensah", email: "zara.mensah@campus.edu", department: "Molecular Biology" },
    { name: "Lucas Moreau", email: "lucas.moreau@campus.edu", department: "Applied Physics" },
    { name: "Hannah Abbott", email: "hannah.abbott@campus.edu", department: "Computer Science" },
  ];

  const students = [];
  for (const sp of studentProfiles) {
    students.push(
      await prisma.user.create({
        data: {
          name: sp.name,
          email: sp.email,
          passwordHash,
          role: "STUDENT",
          department: sp.department,
        },
      })
    );
  }

  // 2. Buildings
  const engBuilding = await prisma.building.create({
    data: {
      name: "Engineering Hall",
      code: "ENG",
      floors: 4,
      address: "100 Innovation Way",
    },
  });

  const sciBuilding = await prisma.building.create({
    data: {
      name: "Science & Research Center",
      code: "SCI",
      floors: 3,
      address: "210 Discovery Blvd",
    },
  });

  const comBuilding = await prisma.building.create({
    data: {
      name: "Student Commons",
      code: "COM",
      floors: 2,
      address: "50 Campus Green",
    },
  });

  // 3. Rooms
  const roomDefs = [
    {
      buildingId: engBuilding.id,
      name: "Lecture Hall A",
      code: "ENG-101",
      type: "CLASSROOM",
      capacity: 60,
      floor: 1,
      amenities: "4K Dual Projectors, Lecture Capture, Smart Podium",
    },
    {
      buildingId: engBuilding.id,
      name: "AI & Robotics Lab",
      code: "ENG-204",
      type: "LAB",
      capacity: 32,
      floor: 2,
      amenities: "GPU Workstations, Motion Capture Rig, 3D Printers",
    },
    {
      buildingId: engBuilding.id,
      name: "Embedded IoT Studio",
      code: "ENG-305",
      type: "LAB",
      capacity: 24,
      floor: 3,
      amenities: "Oscilloscopes, Soldering Benches, Logic Analyzers",
    },
    {
      buildingId: engBuilding.id,
      name: "Systems Seminar Room",
      code: "ENG-401",
      type: "CLASSROOM",
      capacity: 28,
      floor: 4,
      amenities: "Interactive Whiteboard, Hybrid Video Conf",
    },
    {
      buildingId: sciBuilding.id,
      name: "Newton Auditorium",
      code: "SCI-100",
      type: "AUDITORIUM",
      capacity: 180,
      floor: 1,
      amenities: "Cinema Audio, Stage Lighting, Live Stream Rig",
    },
    {
      buildingId: sciBuilding.id,
      name: "Biochem Wet Lab",
      code: "SCI-210",
      type: "LAB",
      capacity: 30,
      floor: 2,
      amenities: "Fume Hoods, Biosafety Cabinets, Cold Storage",
    },
    {
      buildingId: sciBuilding.id,
      name: "Photonics Seminar",
      code: "SCI-302",
      type: "CLASSROOM",
      capacity: 35,
      floor: 3,
      amenities: "Optical Bench Display, Blackout Blinds",
    },
    {
      buildingId: comBuilding.id,
      name: "Collaboration Pod 1",
      code: "COM-105",
      type: "STUDY_ROOM",
      capacity: 8,
      floor: 1,
      amenities: "Wireless Screen Cast, Glass Whiteboard",
    },
    {
      buildingId: comBuilding.id,
      name: "Collaboration Pod 2",
      code: "COM-106",
      type: "STUDY_ROOM",
      capacity: 10,
      floor: 1,
      amenities: "Dual 4K Monitors, Acoustic Glass",
    },
    {
      buildingId: comBuilding.id,
      name: "Innovation Commons",
      code: "COM-201",
      type: "STUDY_ROOM",
      capacity: 16,
      floor: 2,
      amenities: "Modular Tables, High-Power USB-C Hubs",
    },
  ];

  const rooms = [];
  for (const rd of roomDefs) {
    rooms.push(await prisma.room.create({ data: rd }));
  }

  // 4. Courses & Enrollments
  const courseDefs = [
    {
      code: "CS-301",
      title: "Distributed Systems",
      facultyId: faculty1.id,
      roomId: rooms[0].id, // ENG-101
      schedule: "Mon / Wed · 10:00 AM",
      semester: "Fall 2026",
    },
    {
      code: "CS-410",
      title: "Smart IoT & Edge Computing",
      facultyId: faculty1.id,
      roomId: rooms[2].id, // ENG-305
      schedule: "Tue / Thu · 1:00 PM",
      semester: "Fall 2026",
    },
    {
      code: "CS-205",
      title: "Data Structures & Algorithms",
      facultyId: faculty1.id,
      roomId: rooms[1].id, // ENG-204
      schedule: "Mon / Wed · 2:00 PM",
      semester: "Fall 2026",
    },
    {
      code: "BIO-220",
      title: "Molecular Diagnostics",
      facultyId: faculty2.id,
      roomId: rooms[5].id, // SCI-210
      schedule: "Tue / Thu · 9:30 AM",
      semester: "Fall 2026",
    },
    {
      code: "PHY-310",
      title: "Applied Photonics",
      facultyId: faculty3.id,
      roomId: rooms[6].id, // SCI-302
      schedule: "Fri · 10:00 AM",
      semester: "Fall 2026",
    },
  ];

  const courses = [];
  for (const cd of courseDefs) {
    courses.push(await prisma.course.create({ data: cd }));
  }

  // Enroll demo student (index 0) in 4 courses; other students across courses
  const courseEnrollmentMap: Record<number, number[]> = {
    0: [0, 1, 2, 3, 4, 7, 8, 11], // CS-301 (8 students)
    1: [0, 1, 2, 3, 4, 7, 8, 11], // CS-410 (8 students)
    2: [0, 1, 2, 4, 7, 11, 5, 6], // CS-205 (8 students)
    3: [1, 5, 6, 9, 10, 3, 7, 11], // BIO-220 (8 students)
    4: [0, 3, 6, 8, 10, 2, 4, 9], // PHY-310 (8 students)
  };

  for (const [courseIdxStr, studentIndices] of Object.entries(courseEnrollmentMap)) {
    const cIdx = Number(courseIdxStr);
    for (const sIdx of studentIndices) {
      await prisma.enrollment.create({
        data: {
          courseId: courses[cIdx].id,
          studentId: students[sIdx].id,
        },
      });
    }
  }

  // 5. Attendance Sessions & Logs (6 past sessions per course * 8 students = 240 logs + 1 live session)
  const now = new Date();
  const topics = [
    "Architecture & Core Concepts",
    "Consensus & Fault Tolerance",
    "Protocol Design Workshop",
    "Midterm Lab Practicum",
    "Performance Benchmarking",
    "Security & Reliability Review",
  ];

  let totalAttendanceLogs = 0;
  for (let cIdx = 0; cIdx < courses.length; cIdx++) {
    const course = courses[cIdx];
    const enrolledIndices = courseEnrollmentMap[cIdx];

    for (let s = 0; s < 6; s++) {
      const sessionDate = new Date(now.getTime() - (18 - s * 3) * 24 * 60 * 60 * 1000);
      const session = await prisma.attendanceSession.create({
        data: {
          courseId: course.id,
          createdById: course.facultyId,
          sessionDate,
          checkInCode: `${course.code.replace("-", "")}S${s + 1}`,
          expiresAt: new Date(sessionDate.getTime() + 60 * 60 * 1000),
          topic: topics[s],
        },
      });

      for (let idxPos = 0; idxPos < enrolledIndices.length; idxPos++) {
        const studentId = students[enrolledIndices[idxPos]].id;
        // Deterministic realistic distribution (~82% PRESENT, ~8% LATE, ~7% ABSENT, ~3% EXCUSED)
        const seedVal = (cIdx * 17 + s * 13 + idxPos * 7) % 20;
        let status = "PRESENT";
        if (seedVal === 0 || seedVal === 11) status = "ABSENT";
        else if (seedVal === 4 || seedVal === 15) status = "LATE";
        else if (seedVal === 19) status = "EXCUSED";

        await prisma.attendanceLog.create({
          data: {
            sessionId: session.id,
            courseId: course.id,
            studentId,
            status,
            method: idxPos % 2 === 0 ? "QR_CODE" : "FACULTY",
            recordedAt: sessionDate,
          },
        });
        totalAttendanceLogs++;
      }
    }
  }

  // Create one currently-open check-in session for CS-301 (demo student is enrolled, not yet checked in!)
  await prisma.attendanceSession.create({
    data: {
      courseId: courses[0].id,
      createdById: faculty1.id,
      sessionDate: now,
      checkInCode: "CS301LIVE",
      expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000),
      topic: "Live Session: Raft Replication & Snapshots",
    },
  });

  // 6. Room Bookings (14 realistic upcoming & current bookings)
  const baseHour = new Date(now);
  baseHour.setMinutes(0, 0, 0);
  const hourMs = 60 * 60 * 1000;

  const bookingDefs = [
    {
      roomId: rooms[7].id, // COM-105
      userId: students[0].id,
      title: "Capstone Sprint Planning",
      purpose: "Senior design group sync",
      offsetHours: 2,
      durationHours: 2,
    },
    {
      roomId: rooms[8].id, // COM-106
      userId: students[1].id,
      title: "Algorithms Study Group",
      purpose: "Graph theory prep",
      offsetHours: 3,
      durationHours: 1.5,
    },
    {
      roomId: rooms[3].id, // ENG-401
      userId: faculty1.id,
      title: "Distributed Systems Office Hours",
      purpose: "Student project reviews",
      offsetHours: 1,
      durationHours: 2,
    },
    {
      roomId: rooms[4].id, // SCI-100
      userId: admin.id,
      title: "Smart Campus Energy Townhall",
      purpose: "Quarterly sustainability briefing",
      offsetHours: 5,
      durationHours: 2,
    },
    {
      roomId: rooms[1].id, // ENG-204
      userId: faculty1.id,
      title: "Robotics Vision Demo",
      purpose: "Autonomous rover testing",
      offsetHours: 24,
      durationHours: 3,
    },
    {
      roomId: rooms[9].id, // COM-201
      userId: students[2].id,
      title: "IEEE Student Chapter Meetup",
      purpose: "Weekly hardware workshop",
      offsetHours: 26,
      durationHours: 2,
    },
    {
      roomId: rooms[5].id, // SCI-210
      userId: faculty2.id,
      title: "CRISPR Assay Prep",
      purpose: "Graduate lab session",
      offsetHours: 28,
      durationHours: 2,
    },
    {
      roomId: rooms[6].id, // SCI-302
      userId: faculty3.id,
      title: "Laser Safety Orientation",
      purpose: "Mandatory onboarding",
      offsetHours: 48,
      durationHours: 1.5,
    },
    {
      roomId: rooms[0].id, // ENG-101
      userId: admin.id,
      title: "Guest Lecture: Edge AI",
      purpose: "Industry speaker series",
      offsetHours: 52,
      durationHours: 2,
    },
    {
      roomId: rooms[2].id, // ENG-305
      userId: students[0].id,
      title: "IoT Firmware Debugging",
      purpose: "ESP32 telemetry test",
      offsetHours: 72,
      durationHours: 2,
    },
  ];

  for (const bd of bookingDefs) {
    const startTime = new Date(baseHour.getTime() + bd.offsetHours * hourMs);
    const endTime = new Date(startTime.getTime() + bd.durationHours * hourMs);
    await prisma.roomBooking.create({
      data: {
        roomId: bd.roomId,
        userId: bd.userId,
        title: bd.title,
        purpose: bd.purpose,
        startTime,
        endTime,
        status: "CONFIRMED",
      },
    });
  }

  // 7. IoT Devices (18 devices) & Sensor Readings (16 historical points each = 288 readings)
  const deviceDefs = [
    // Occupancy sensors
    { room: rooms[0], name: "ENG-101 Occupancy", code: "OCC-ENG-101", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 60, base: 44 },
    { room: rooms[1], name: "ENG-204 Occupancy", code: "OCC-ENG-204", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 32, base: 26 },
    { room: rooms[2], name: "ENG-305 Occupancy", code: "OCC-ENG-305", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 24, base: 18 },
    { room: rooms[4], name: "SCI-100 Occupancy", code: "OCC-SCI-100", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 180, base: 112 },
    { room: rooms[5], name: "SCI-210 Occupancy", code: "OCC-SCI-210", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 30, base: 21 },
    { room: rooms[7], name: "COM-105 Occupancy", code: "OCC-COM-105", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 8, base: 6 },
    { room: rooms[9], name: "COM-201 Occupancy", code: "OCC-COM-201", type: "OCCUPANCY_SENSOR", unit: "people", thresholdMax: 16, base: 14 },

    // Thermostats
    { room: rooms[0], name: "ENG-101 HVAC", code: "THM-ENG-101", type: "THERMOSTAT", unit: "°C", thresholdMax: 26, base: 22.4 },
    { room: rooms[1], name: "ENG-204 GPU Rack Temp", code: "THM-ENG-204", type: "THERMOSTAT", unit: "°C", thresholdMax: 27, base: 28.2 },
    { room: rooms[2], name: "ENG-305 HVAC", code: "THM-ENG-305", type: "THERMOSTAT", unit: "°C", thresholdMax: 26, base: 22.8 },
    { room: rooms[5], name: "SCI-210 Climate", code: "THM-SCI-210", type: "THERMOSTAT", unit: "°C", thresholdMax: 24, base: 21.3 },
    { room: rooms[8], name: "COM-106 Climate", code: "THM-COM-106", type: "THERMOSTAT", unit: "°C", thresholdMax: 26, base: 23.1 },

    // Energy meters
    { room: rooms[0], name: "ENG-101 Power Meter", code: "PWR-ENG-101", type: "ENERGY_METER", unit: "kWh", thresholdMax: 45, base: 28.5 },
    { room: rooms[1], name: "ENG-204 GPU Power", code: "PWR-ENG-204", type: "ENERGY_METER", unit: "kWh", thresholdMax: 65, base: 54.0 },
    { room: rooms[4], name: "SCI-100 Main Meter", code: "PWR-SCI-100", type: "ENERGY_METER", unit: "kWh", thresholdMax: 85, base: 62.4 },
    { room: rooms[5], name: "SCI-210 Lab Meter", code: "PWR-SCI-210", type: "ENERGY_METER", unit: "kWh", thresholdMax: 55, base: 58.6 },
    { room: rooms[7], name: "COM-105 Meter", code: "PWR-COM-105", type: "ENERGY_METER", unit: "kWh", thresholdMax: 20, base: 11.2 },
    { room: rooms[9], name: "COM-201 Meter", code: "PWR-COM-201", type: "ENERGY_METER", unit: "kWh", thresholdMax: 30, base: 19.4 },
  ];

  const devices = [];
  let totalReadings = 0;

  for (let dIdx = 0; dIdx < deviceDefs.length; dIdx++) {
    const dd = deviceDefs[dIdx];
    const isWarning = dd.base > dd.thresholdMax;
    const device = await prisma.ioTDevice.create({
      data: {
        roomId: dd.room.id,
        name: dd.name,
        deviceCode: dd.code,
        type: dd.type,
        status: isWarning ? "WARNING" : "ONLINE",
        unit: dd.unit,
        thresholdMax: dd.thresholdMax,
        lastValue: dd.base,
        lastSeenAt: now,
      },
    });
    devices.push(device);

    const metric =
      dd.type === "OCCUPANCY_SENSOR"
        ? "occupancy"
        : dd.type === "THERMOSTAT"
          ? "temperature"
          : "energy_kwh";

    for (let h = 15; h >= 0; h--) {
      const recordedAt = new Date(now.getTime() - h * hourMs);
      const wave = Math.sin((h + dIdx) * 0.65);
      let value = dd.base;
      if (h === 0) {
        value = dd.base;
      } else if (dd.type === "OCCUPANCY_SENSOR") {
        value = Math.max(0, Math.round(dd.base * 0.8 + wave * (dd.base * 0.25)));
      } else if (dd.type === "THERMOSTAT") {
        value = Number((dd.base - 0.8 + wave * 1.1).toFixed(1));
      } else {
        value = Number(Math.max(4, dd.base * 0.85 + wave * (dd.base * 0.2)).toFixed(1));
      }

      await prisma.sensorReading.create({
        data: {
          deviceId: device.id,
          metric,
          value,
          recordedAt,
        },
      });
      totalReadings++;
    }
  }

  // 8. Maintenance Tickets & Automated Alerts
  const ticket1 = await prisma.maintenanceTicket.create({
    data: {
      roomId: rooms[1].id, // ENG-204
      reportedById: admin.id,
      assignedToId: admin.id,
      title: "AI Lab HVAC Cooling Threshold Exceeded",
      description:
        "Thermostat THM-ENG-204 reported 28.2°C near GPU cluster racks (limit 27.0°C). Chiller airflow check required.",
      priority: "HIGH",
      status: "IN_PROGRESS",
      source: "AUTO_ALERT",
    },
  });

  const ticket2 = await prisma.maintenanceTicket.create({
    data: {
      roomId: rooms[5].id, // SCI-210
      reportedById: admin.id,
      assignedToId: admin.id,
      title: "Biochem Wet Lab Energy Spike",
      description:
        "Power meter PWR-SCI-210 recorded 58.6 kWh above 55.0 kWh threshold. Inspect ultra-low freezer compressor.",
      priority: "CRITICAL",
      status: "OPEN",
      source: "AUTO_ALERT",
    },
  });

  await prisma.maintenanceTicket.createMany({
    data: [
      {
        roomId: rooms[0].id,
        reportedById: faculty1.id,
        assignedToId: admin.id,
        title: "Lecture Hall A Secondary Projector Flicker",
        description: "HDMI matrix switcher drops signal intermittently on podium port 2.",
        priority: "MEDIUM",
        status: "OPEN",
        source: "MANUAL",
      },
      {
        roomId: rooms[7].id,
        reportedById: students[0].id,
        title: "Collaboration Pod 1 Door Latch Loose",
        description: "Badge reader unlocks properly, but interior handle latch sticks.",
        priority: "LOW",
        status: "OPEN",
        source: "MANUAL",
      },
      {
        roomId: rooms[2].id,
        reportedById: faculty1.id,
        assignedToId: admin.id,
        title: "Bench 4 DC Power Supply Calibration",
        description: "Voltage readout drifts by 0.4V under load.",
        priority: "MEDIUM",
        status: "IN_PROGRESS",
        source: "MANUAL",
      },
      {
        roomId: rooms[4].id,
        reportedById: admin.id,
        assignedToId: admin.id,
        title: "Auditorium Stage Mic Receiver Replacement",
        description: "Replaced wireless receiver channel B and tested audio levels.",
        priority: "HIGH",
        status: "RESOLVED",
        source: "MANUAL",
      },
      {
        roomId: rooms[9].id,
        reportedById: students[2].id,
        assignedToId: admin.id,
        title: "USB-C Hub Outlet Strip Reset",
        description: "Breaker tripped on west table row; reset and verified load.",
        priority: "LOW",
        status: "RESOLVED",
        source: "MANUAL",
      },
      {
        roomId: rooms[6].id,
        reportedById: faculty3.id,
        title: "Blackout Roller Shade Motor Jammed",
        description: "North window blind stops halfway down.",
        priority: "MEDIUM",
        status: "OPEN",
        source: "MANUAL",
      },
    ],
  });

  // Alerts linked to warning devices
  const thmEng204 = devices.find((d) => d.deviceCode === "THM-ENG-204")!;
  const pwrSci210 = devices.find((d) => d.deviceCode === "PWR-SCI-210")!;
  const occCom201 = devices.find((d) => d.deviceCode === "OCC-COM-201")!;

  await prisma.alert.createMany({
    data: [
      {
        deviceId: thmEng204.id,
        roomId: rooms[1].id,
        ticketId: ticket1.id,
        severity: "WARNING",
        message: "ENG-204 GPU Rack Temp reached 28.2°C (threshold 27°C)",
        acknowledged: false,
      },
      {
        deviceId: pwrSci210.id,
        roomId: rooms[5].id,
        ticketId: ticket2.id,
        severity: "CRITICAL",
        message: "SCI-210 Lab Meter reached 58.6 kWh (threshold 55 kWh)",
        acknowledged: false,
      },
      {
        deviceId: occCom201.id,
        roomId: rooms[9].id,
        severity: "INFO",
        message: "COM-201 Innovation Commons at 88% capacity",
        acknowledged: true,
      },
    ],
  });

  console.log(
    `Seed complete: 16 users, 3 buildings, ${rooms.length} rooms, ${courses.length} courses, ${totalAttendanceLogs} attendance logs, ${devices.length} IoT devices, ${totalReadings} sensor readings.`
  );
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
