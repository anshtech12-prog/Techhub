import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3, "Please enter at least 3 characters").max(1000),
  productId: z.string().min(1).optional(),
  orderId: z.string().min(1).optional(),
  repairTicketId: z.string().min(1).optional(),
});

export async function GET(request: Request) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId");

    const feedbacks = await prisma.feedback.findMany({
      where: productId ? { productId } : {},
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        customer: { select: { id: true, name: true } },
        product: { select: { id: true, name: true, slug: true } },
        order: { select: { id: true, orderNumber: true } },
        repairTicket: { select: { id: true, ticketNumber: true } },
      },
    });

    return NextResponse.json({ feedbacks });
  } catch (error) {
    console.error("GET /api/feedback error:", error);
    return NextResponse.json(
      { error: "Failed to load feedback" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid feedback" },
        { status: 400 }
      );
    }

    const { rating, comment, productId, orderId, repairTicketId } = parsed.data;

    if (orderId) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: { select: { productId: true } } },
      });
      if (!order || (order.customerId !== user.id && user.role !== "ADMIN")) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const existing = await prisma.feedback.findFirst({
        where: { customerId: user.id, orderId },
      });
      if (existing) {
        return NextResponse.json(
          { error: "You have already submitted feedback for this order" },
          { status: 409 }
        );
      }

      const resolvedProductId = productId ?? order.items[0]?.productId;
      const feedback = await prisma.feedback.create({
        data: {
          customerId: user.id,
          orderId,
          productId: resolvedProductId,
          rating,
          comment,
        },
      });
      return NextResponse.json({ feedback }, { status: 201 });
    }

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
      const existing = await prisma.feedback.findFirst({
        where: { customerId: user.id, repairTicketId },
      });
      if (existing) {
        return NextResponse.json(
          { error: "You have already rated this repair ticket" },
          { status: 409 }
        );
      }

      const feedback = await prisma.feedback.create({
        data: {
          customerId: user.id,
          repairTicketId,
          rating,
          comment,
        },
      });
      return NextResponse.json({ feedback }, { status: 201 });
    }

    const feedback = await prisma.feedback.create({
      data: {
        customerId: user.id,
        productId,
        rating,
        comment,
      },
    });
    return NextResponse.json({ feedback }, { status: 201 });
  } catch (error) {
    console.error("POST /api/feedback error:", error);
    return NextResponse.json(
      { error: "Failed to submit feedback" },
      { status: 500 }
    );
  }
}
