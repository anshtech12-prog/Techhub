import { NextResponse } from "next/server";
import { OrderStatus, PaymentStatus, ReturnStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const updateReturnSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "REFUNDED"]),
  adminNote: z.string().trim().max(500).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid return status update" },
        { status: 400 }
      );
    }

    const existing = await prisma.returnRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Return request not found" },
        { status: 404 }
      );
    }

    const nextStatus = parsed.data.status as ReturnStatus;

    const updated = await prisma.$transaction(async (tx) => {
      const ret = await tx.returnRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          adminNote: parsed.data.adminNote ?? existing.adminNote,
        },
      });

      if (nextStatus === ReturnStatus.REFUNDED) {
        await tx.order.update({
          where: { id: existing.orderId },
          data: { status: OrderStatus.REFUNDED },
        });
        await tx.payment.updateMany({
          where: { orderId: existing.orderId, status: PaymentStatus.SUCCESS },
          data: { status: PaymentStatus.REFUNDED },
        });
      }

      return ret;
    });

    return NextResponse.json({ returnRequest: updated });
  } catch (error) {
    console.error("PATCH /api/returns/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update return request" },
      { status: 500 }
    );
  }
}
