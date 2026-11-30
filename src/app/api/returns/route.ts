import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createReturnSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(5, "Please describe the reason for return").max(500),
});

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const where = user.role === "ADMIN" ? {} : { customerId: user.id };
    const returns = await prisma.returnRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            total: true,
            items: { select: { productName: true, quantity: true } },
          },
        },
      },
    });

    return NextResponse.json({
      returns: returns.map((r) => ({
        ...r,
        order: {
          ...r.order,
          total: Number(r.order.total),
        },
      })),
    });
  } catch (error) {
    console.error("GET /api/returns error:", error);
    return NextResponse.json(
      { error: "Failed to load return requests" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid return request" },
        { status: 400 }
      );
    }

    const { orderId, reason } = parsed.data;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { returnRequest: true },
    });

    if (!order || (order.customerId !== user.id && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status !== "DELIVERED") {
      return NextResponse.json(
        { error: "Returns can only be requested for delivered orders" },
        { status: 400 }
      );
    }

    if (order.returnRequest) {
      return NextResponse.json(
        { error: "A return request already exists for this order" },
        { status: 409 }
      );
    }

    const returnRequest = await prisma.returnRequest.create({
      data: {
        orderId,
        customerId: user.id,
        reason,
      },
    });

    return NextResponse.json({ returnRequest }, { status: 201 });
  } catch (error) {
    console.error("POST /api/returns error:", error);
    return NextResponse.json(
      { error: "Failed to submit return request" },
      { status: 500 }
    );
  }
}
