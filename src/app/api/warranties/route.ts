import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const where = user.role === "ADMIN" ? {} : { customerId: user.id };
    const warranties = await prisma.warranty.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        orderItem: {
          select: {
            productName: true,
            quantity: true,
            unitPrice: true,
          },
        },
        order: { select: { orderNumber: true, createdAt: true } },
      },
    });

    return NextResponse.json({
      warranties: warranties.map((w) => ({
        ...w,
        orderItem: w.orderItem
          ? {
              ...w.orderItem,
              unitPrice: Number(w.orderItem.unitPrice),
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("GET /api/warranties error:", error);
    return NextResponse.json(
      { error: "Failed to load warranties" },
      { status: 500 }
    );
  }
}
