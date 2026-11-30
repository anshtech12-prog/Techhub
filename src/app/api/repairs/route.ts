import crypto from "crypto";
import { NextResponse } from "next/server";
import { RepairStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { bookRepairSchema } from "@/lib/validations/repair";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth([
    "CUSTOMER",
    "TECHNICIAN",
    "ADMIN",
  ]);
  if (errorResponse || !user) return errorResponse;

  try {
    const where =
      user.role === "CUSTOMER"
        ? { customerId: user.id }
        : user.role === "TECHNICIAN"
        ? { OR: [{ technicianId: user.id }, { technicianId: null }] }
        : {};

    const [tickets, technicians] = await Promise.all([
      prisma.repairTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          customer: { select: { id: true, name: true, email: true, phone: true } },
          technician: { select: { id: true, name: true, email: true } },
          pickupAddress: true,
          statusHistory: { orderBy: { changedAt: "asc" } },
          notes: {
            where: user.role === "CUSTOMER" ? { isInternal: false } : {},
            orderBy: { createdAt: "desc" },
            include: { author: { select: { name: true, role: true } } },
          },
        },
      }),
      user.role === "ADMIN"
        ? prisma.user.findMany({
            where: { role: "TECHNICIAN", isActive: true },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      tickets: tickets.map((t) => ({
        ...t,
        quotedAmount: t.quotedAmount ? Number(t.quotedAmount) : null,
        finalAmount: t.finalAmount ? Number(t.finalAmount) : null,
      })),
      technicians,
    });
  } catch (error) {
    console.error("GET /api/repairs error:", error);
    return NextResponse.json(
      { error: "Failed to load repair tickets" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = bookRepairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const ticketNumber = `TH-R-${crypto
      .randomBytes(4)
      .toString("hex")
      .toUpperCase()}`;

    const ticket = await prisma.$transaction(async (tx) => {
      const address = await tx.address.create({
        data: {
          userId: user.id,
          label: "Repair Pickup",
          line1: data.address.line1,
          line2: data.address.line2 || null,
          city: data.address.city,
          state: data.address.state,
          pincode: data.address.pincode,
        },
      });

      const created = await tx.repairTicket.create({
        data: {
          ticketNumber,
          customerId: user.id,
          pickupAddressId: address.id,
          status: RepairStatus.PICKUP_SCHEDULED,
          deviceType: data.deviceType,
          deviceInfo: {
            brand: data.brand,
            model: data.model,
            serialNumber: data.serialNumber || "",
          },
          problemDesc: data.problemDesc,
          attachments: [],
          preferredPickupAt: data.preferredPickupAt
            ? new Date(data.preferredPickupAt)
            : null,
          idempotencyKey: `rep_${user.id}_${crypto.randomUUID()}`,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: RepairStatus.PICKUP_SCHEDULED,
              note: "Repair booked online; free doorstep pickup scheduled.",
            },
          },
        },
        include: {
          statusHistory: true,
        },
      });

      return created;
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    console.error("POST /api/repairs error:", error);
    return NextResponse.json(
      { error: "Failed to book repair" },
      { status: 500 }
    );
  }
}
