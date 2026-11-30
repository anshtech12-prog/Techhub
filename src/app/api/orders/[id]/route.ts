import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { canTransitionOrder } from "@/lib/state-machines";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const nextStatus = body.status as OrderStatus;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (user.role === "CUSTOMER") {
      if (order.customerId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (nextStatus !== "CANCELLED") {
        return NextResponse.json(
          { error: "Customers can only cancel orders" },
          { status: 403 }
        );
      }
    }

    if (!canTransitionOrder(order.status, nextStatus)) {
      return NextResponse.json(
        { error: `Invalid transition from ${order.status} to ${nextStatus}` },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (nextStatus === "CANCELLED" && order.status !== "CANCELLED") {
        // Restore stock on cancellation
        for (const item of order.items) {
          await tx.inventory.update({
            where: { productId: item.productId },
            data: { quantity: { increment: item.quantity } },
          });
        }
      }

      return tx.order.update({
        where: { id },
        data: { status: nextStatus },
      });
    });

    return NextResponse.json({ order: updated });
  } catch (error) {
    console.error("PATCH /api/orders/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
