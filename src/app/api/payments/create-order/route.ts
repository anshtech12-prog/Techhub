import crypto from "crypto";
import Razorpay from "razorpay";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createPaymentOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional(),
  repairTicketId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createPaymentOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment request" },
        { status: 400 }
      );
    }

    const { items, repairTicketId } = parsed.data;
    let totalInr = 0;
    let receipt = `rcpt_${crypto.randomBytes(6).toString("hex")}`;

    if (repairTicketId) {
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
      if (amount <= 0) {
        return NextResponse.json(
          { error: "No payable amount set for this repair ticket" },
          { status: 400 }
        );
      }
      totalInr = amount;
      receipt = `rep_${ticket.ticketNumber}`;
    } else if (items && items.length > 0) {
      const productIds = items.map((i) => i.productId);
      const products = await prisma.product.findMany({
        where: { id: { in: productIds }, isDeleted: false, isActive: true },
        include: { inventory: true },
      });
      if (products.length !== productIds.length) {
        return NextResponse.json(
          { error: "One or more products are unavailable" },
          { status: 400 }
        );
      }
      const productMap = new Map(products.map((p) => [p.id, p]));
      for (const item of items) {
        const product = productMap.get(item.productId)!;
        const stock = product.inventory?.quantity ?? 0;
        if (stock < item.quantity) {
          return NextResponse.json(
            { error: `Insufficient stock for ${product.name}` },
            { status: 400 }
          );
        }
        totalInr += Number(product.price) * item.quantity;
      }
    } else {
      return NextResponse.json(
        { error: "Provide cart items or a repairTicketId" },
        { status: 400 }
      );
    }

    const amountPaise = Math.round(totalInr * 100);
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json({
        mode: "demo",
        keyId: null,
        razorpayOrderId: `order_demo_${crypto.randomBytes(6).toString("hex")}`,
        amount: amountPaise,
        currency: "INR",
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.phone ?? "",
        },
      });
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: receipt.slice(0, 40),
    });

    return NextResponse.json({
      mode: "live",
      keyId,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      prefill: {
        name: user.name,
        email: user.email,
        contact: user.phone ?? "",
      },
    });
  } catch (error) {
    console.error("Create Razorpay order error:", error);
    return NextResponse.json(
      { error: "Failed to initialize payment" },
      { status: 500 }
    );
  }
}
