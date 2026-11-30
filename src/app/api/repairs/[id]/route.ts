import crypto from "crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, RepairStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { canTransitionRepair } from "@/lib/state-machines";
import { updateRepairStatusSchema } from "@/lib/validations/repair";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth([
    "CUSTOMER",
    "TECHNICIAN",
    "ADMIN",
  ]);
  if (errorResponse || !user) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateRepairStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid repair update payload" },
        { status: 400 }
      );
    }

    const { status: nextStatus, note, quotedAmount, technicianId } =
      parsed.data;

    const ticket = await prisma.repairTicket.findUnique({ where: { id } });
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    // Role-based rules
    if (user.role === "CUSTOMER") {
      if (ticket.customerId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const allowedCustomerTargets: RepairStatus[] = [
        "APPROVED",
        "REJECTED",
        "PAID",
        "CANCELLED",
      ];
      if (!allowedCustomerTargets.includes(nextStatus)) {
        return NextResponse.json(
          { error: "Customers can only approve/reject quotes, pay, or cancel." },
          { status: 403 }
        );
      }
    }

    if (!canTransitionRepair(ticket.status, nextStatus)) {
      return NextResponse.json(
        {
          error: `Invalid state transition: ${ticket.status} → ${nextStatus}`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedTicket = await tx.repairTicket.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(quotedAmount !== undefined
            ? { quotedAmount, finalAmount: quotedAmount }
            : {}),
          ...(technicianId && user.role === "ADMIN" ? { technicianId } : {}),
          ...(user.role === "TECHNICIAN" && !ticket.technicianId
            ? { technicianId: user.id }
            : {}),
        },
      });

      if (nextStatus !== ticket.status) {
        await tx.ticketStatusHistory.create({
          data: {
            ticketId: id,
            fromStatus: ticket.status,
            toStatus: nextStatus,
            note: note || `Status updated to ${nextStatus}`,
          },
        });
      }

      if (note) {
        await tx.ticketNote.create({
          data: {
            ticketId: id,
            authorId: user.id,
            content: note,
            isInternal: false,
          },
        });
      }

      if (nextStatus === "PAID" && ticket.status !== "PAID") {
        await tx.payment.create({
          data: {
            repairTicketId: id,
            method: PaymentMethod.RAZORPAY,
            status: PaymentStatus.SUCCESS,
            amount: ticket.finalAmount ?? ticket.quotedAmount ?? 0,
            idempotencyKey: `reppay_${id}_${crypto.randomBytes(4).toString("hex")}`,
            razorpayPaymentId: `pay_rep_${crypto.randomBytes(6).toString("hex")}`,
          },
        });
      }

      return updatedTicket;
    });

    return NextResponse.json({
      ticket: {
        ...updated,
        quotedAmount: updated.quotedAmount ? Number(updated.quotedAmount) : null,
        finalAmount: updated.finalAmount ? Number(updated.finalAmount) : null,
      },
    });
  } catch (error) {
    console.error("PATCH /api/repairs/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update repair ticket" },
      { status: 500 }
    );
  }
}
