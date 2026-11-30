import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Public tracker: NEVER return phone, email, or pickup address
export async function GET(request: Request) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const ticketNumber = searchParams.get("ticketNumber")?.trim().toUpperCase();

    if (!ticketNumber) {
      return NextResponse.json(
        { error: "Ticket number is required" },
        { status: 400 }
      );
    }

    const ticket = await prisma.repairTicket.findUnique({
      where: { ticketNumber },
      select: {
        ticketNumber: true,
        status: true,
        deviceType: true,
        deviceInfo: true,
        quotedAmount: true,
        createdAt: true,
        updatedAt: true,
        statusHistory: {
          orderBy: { changedAt: "asc" },
          select: {
            fromStatus: true,
            toStatus: true,
            changedAt: true,
            note: true,
          },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json(
        { error: "No repair ticket found with that ID" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ticket: {
        ...ticket,
        quotedAmount: ticket.quotedAmount ? Number(ticket.quotedAmount) : null,
      },
    });
  } catch (error) {
    console.error("GET /api/repairs/track error:", error);
    return NextResponse.json(
      { error: "Failed to track ticket" },
      { status: 500 }
    );
  }
}
