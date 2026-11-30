import crypto from "crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, RepairStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const verifyRepairPaymentSchema = z.object({
  repairTicketId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  return (
    sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)
  );
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = verifyRepairPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment verification payload" },
        { status: 400 }
      );
    }

    const {
      repairTicketId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = parsed.data;

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (secret) {
      const valid = verifyRazorpaySignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        secret
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Payment signature verification failed" },
          { status: 400 }
        );
      }
    }

    const ticket = await prisma.repairTicket.findUnique({
      where: { id: repairTicketId },
    });
    if (!ticket || (ticket.customerId !== user.id && user.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Repair ticket not found" },
        { status: 404 }
      );
    }

    const amount = Number(ticket.finalAmount ?? ticket.quotedAmount ?? 0);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          repairTicketId: ticket.id,
          method: PaymentMethod.RAZORPAY,
          status: PaymentStatus.SUCCESS,
          amount,
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature,
          idempotencyKey: `rep_pay_${razorpayPaymentId}`,
        },
      });

      const nextTicket = await tx.repairTicket.update({
        where: { id: ticket.id },
        data: {
          status: RepairStatus.PAID,
          finalAmount: amount,
        },
      });

      await tx.ticketStatusHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: ticket.status,
          toStatus: RepairStatus.PAID,
          note: `Razorpay payment verified (${razorpayPaymentId}).`,
        },
      });

      return nextTicket;
    });

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("Verify repair payment error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment" },
      { status: 500 }
    );
  }
}
