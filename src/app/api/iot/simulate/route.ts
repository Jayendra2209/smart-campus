import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { parseBody } from "@/lib/api-utils";
import { iotSimulateSchema } from "@/lib/validations";

export async function POST(req: Request) {
  const auth = await requireApiAuth(["ADMIN", "FACULTY"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, iotSimulateSchema);
  if (parsed.error) return parsed.error;

  const { spikeMode } = parsed.data;
  const devices = await prisma.ioTDevice.findMany({
    include: { room: true },
  });

  const now = new Date();
  let alertsTriggered = 0;
  let ticketsCreated = 0;

  // Pick 2 deterministic/random devices to spike when spikeMode is enabled
  const spikeIndices = new Set<number>();
  if (spikeMode && devices.length > 0) {
    spikeIndices.add(Math.floor(Math.random() * devices.length));
    if (devices.length > 1) {
      spikeIndices.add((Array.from(spikeIndices)[0] + 3) % devices.length);
    }
  }

  for (let i = 0; i < devices.length; i++) {
    const device = devices[i];
    const shouldSpike = spikeIndices.has(i);
    let nextVal = device.lastValue;

    if (device.type === "OCCUPANCY_SENSOR") {
      if (shouldSpike) {
        nextVal = Math.round(device.thresholdMax * 1.15);
      } else {
        const delta = Math.round((Math.random() - 0.48) * 6);
        nextVal = Math.max(0, Math.min(device.thresholdMax, Math.round(device.lastValue + delta)));
      }
    } else if (device.type === "THERMOSTAT") {
      if (shouldSpike) {
        nextVal = Number((device.thresholdMax + 2.4).toFixed(1));
      } else {
        const delta = (Math.random() - 0.5) * 1.2;
        nextVal = Number(Math.max(18.5, Math.min(25.5, device.lastValue + delta)).toFixed(1));
      }
    } else {
      // ENERGY_METER
      if (shouldSpike) {
        nextVal = Number((device.thresholdMax * 1.18).toFixed(1));
      } else {
        const delta = (Math.random() - 0.48) * 5.5;
        nextVal = Number(
          Math.max(5, Math.min(device.thresholdMax * 0.95, device.lastValue + delta)).toFixed(1)
        );
      }
    }

    const metric =
      device.type === "OCCUPANCY_SENSOR"
        ? "occupancy"
        : device.type === "THERMOSTAT"
          ? "temperature"
          : "energy_kwh";

    const exceeded = nextVal > device.thresholdMax;

    await prisma.sensorReading.create({
      data: {
        deviceId: device.id,
        metric,
        value: nextVal,
        recordedAt: now,
      },
    });

    await prisma.ioTDevice.update({
      where: { id: device.id },
      data: {
        lastValue: nextVal,
        lastSeenAt: now,
        status: exceeded ? "WARNING" : "ONLINE",
      },
    });

    if (exceeded) {
      alertsTriggered++;
      const severity = nextVal > device.thresholdMax * 1.12 ? "CRITICAL" : "WARNING";
      const message = `${device.name} (${device.room.code}) recorded ${nextVal} ${device.unit}, exceeding threshold ${device.thresholdMax} ${device.unit}.`;

      // Auto-open a maintenance ticket if none is currently open/in-progress for this room & auto-alert title
      const existingTicket = await prisma.maintenanceTicket.findFirst({
        where: {
          roomId: device.roomId,
          source: "AUTO_ALERT",
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      });

      let ticketId = existingTicket?.id ?? null;
      if (!existingTicket) {
        const createdTicket = await prisma.maintenanceTicket.create({
          data: {
            roomId: device.roomId,
            reportedById: auth.user.id,
            title: `Auto-Alert: ${device.name} Threshold Breach`,
            description: message,
            priority: severity === "CRITICAL" ? "CRITICAL" : "HIGH",
            status: "OPEN",
            source: "AUTO_ALERT",
          },
        });
        ticketId = createdTicket.id;
        ticketsCreated++;
      }

      await prisma.alert.create({
        data: {
          deviceId: device.id,
          roomId: device.roomId,
          ticketId,
          severity,
          message,
          acknowledged: false,
        },
      });
    }
  }

  return NextResponse.json({
    ok: true,
    simulatedDevices: devices.length,
    alertsTriggered,
    ticketsCreated,
    timestamp: now.toISOString(),
  });
}
