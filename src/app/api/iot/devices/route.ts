import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const devices = await prisma.ioTDevice.findMany({
    orderBy: [{ type: "asc" }, { deviceCode: "asc" }],
    include: {
      room: {
        include: { building: true },
      },
      readings: {
        orderBy: { recordedAt: "desc" },
        take: 12,
      },
    },
  });

  // Compute Room Occupancy vs Capacity
  const occupancyRooms = devices
    .filter((d) => d.type === "OCCUPANCY_SENSOR")
    .map((d) => ({
      deviceId: d.id,
      roomCode: d.room.code,
      roomName: d.room.name,
      buildingName: d.room.building.name,
      occupancy: Math.round(d.lastValue),
      capacity: d.room.capacity,
      utilizationPercent: Math.min(
        120,
        Math.round((d.lastValue / Math.max(1, d.room.capacity)) * 100)
      ),
      status: d.status,
    }));

  // Compute Building Energy Usage (sum of current energy meters + recent trend)
  const energyDevices = devices.filter((d) => d.type === "ENERGY_METER");
  const buildingEnergyMap = new Map<
    string,
    { buildingId: string; buildingName: string; buildingCode: string; currentKwh: number; thresholdKwh: number; meterCount: number }
  >();

  for (const dev of energyDevices) {
    const b = dev.room.building;
    const existing = buildingEnergyMap.get(b.id) ?? {
      buildingId: b.id,
      buildingName: b.name,
      buildingCode: b.code,
      currentKwh: 0,
      thresholdKwh: 0,
      meterCount: 0,
    };
    existing.currentKwh = Number((existing.currentKwh + dev.lastValue).toFixed(1));
    existing.thresholdKwh = Number((existing.thresholdKwh + dev.thresholdMax).toFixed(1));
    existing.meterCount += 1;
    buildingEnergyMap.set(b.id, existing);
  }

  // Build hourly campus energy trend from last 8 timestamps across energy meters
  const recentEnergySeries: { label: string; totalKwh: number }[] = [];
  if (energyDevices.length > 0 && energyDevices[0].readings.length > 0) {
    const sampleCount = Math.min(
      8,
      ...energyDevices.map((d) => d.readings.length)
    );
    for (let i = sampleCount - 1; i >= 0; i--) {
      const ts = energyDevices[0].readings[i]?.recordedAt;
      const sum = energyDevices.reduce(
        (acc, dev) => acc + (dev.readings[i]?.value ?? 0),
        0
      );
      recentEnergySeries.push({
        label: ts
          ? new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : `T-${i}`,
        totalKwh: Number(sum.toFixed(1)),
      });
    }
  }

  return NextResponse.json({
    devices: devices.map((d) => ({
      id: d.id,
      name: d.name,
      deviceCode: d.deviceCode,
      type: d.type,
      status: d.status,
      unit: d.unit,
      thresholdMax: d.thresholdMax,
      lastValue: d.lastValue,
      lastSeenAt: d.lastSeenAt,
      room: {
        id: d.room.id,
        code: d.room.code,
        name: d.room.name,
        capacity: d.room.capacity,
        buildingName: d.room.building.name,
      },
      recentReadings: d.readings.slice().reverse(),
    })),
    occupancyRooms,
    buildingEnergy: Array.from(buildingEnergyMap.values()),
    energyTrend: recentEnergySeries,
  });
}
