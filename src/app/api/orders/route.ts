import crypto from "crypto";
import { NextResponse } from "next/server";
import { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { createOrderSchema } from "@/lib/validations/order";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth([
    "CUSTOMER",
    "ADMIN",
  ]);
  if (errorResponse || !user) return errorResponse;

  try {
    const where = user.role === "ADMIN" ? {} : { customerId: user.id };
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        address: true,
        items: true,
        payments: true,
        returnRequest: {
          select: { id: true, status: true, reason: true, adminNote: true },
        },
      },
    });

    return NextResponse.json({
      orders: orders.map((o) => ({
        ...o,
        subtotal: Number(o.subtotal),
        total: Number(o.total),
        items: o.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          total: Number(i.total),
        })),
        payments: o.payments.map((p) => ({
          ...p,
          amount: Number(p.amount),
        })),
      })),
    });
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CUSTOMER", "ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { address, paymentMethod, notes, items, idempotencyKey, razorpay } =
      parsed.data;

    if (paymentMethod === "RAZORPAY" && process.env.RAZORPAY_KEY_SECRET) {
      if (
        !razorpay?.razorpayOrderId ||
        !razorpay?.razorpayPaymentId ||
        !razorpay?.razorpaySignature
      ) {
        return NextResponse.json(
          { error: "Razorpay payment verification details are required" },
          { status: 400 }
        );
      }
      const expected = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay.razorpayOrderId}|${razorpay.razorpayPaymentId}`)
        .digest("hex");
      const sigBuf = Buffer.from(razorpay.razorpaySignature);
      const expBuf = Buffer.from(expected);
      if (
        sigBuf.length !== expBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expBuf)
      ) {
        return NextResponse.json(
          { error: "Razorpay payment signature verification failed" },
          { status: 400 }
        );
      }
    }
    const idemKey =
      idempotencyKey || `ord_${user.id}_${crypto.randomUUID()}`;

    // Idempotency check — return existing order if request is retried
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: idemKey },
      include: { items: true, payments: true },
    });
    if (existingOrder) {
      return NextResponse.json({
        order: {
          ...existingOrder,
          subtotal: Number(existingOrder.subtotal),
          total: Number(existingOrder.total),
        },
        deduplicated: true,
      });
    }

    const orderResult = await prisma.$transaction(async (tx) => {
      const productIds = items.map((i) => i.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isDeleted: false, isActive: true },
        include: {
          inventory: true,
          category: { include: { warrantyRules: true } },
        },
      });

      if (products.length !== productIds.length) {
        throw new Error("One or more products are unavailable");
      }

      const productMap = new Map(products.map((p) => [p.id, p]));
      let subtotal = 0;

      const orderItemsData: Array<{
        productId: string;
        productName: string;
        unitPrice: number;
        quantity: number;
        total: number;
        warrantyMonths: number;
      }> = [];

      for (const item of items) {
        const product = productMap.get(item.productId)!;
        const available = product.inventory?.quantity ?? 0;
        if (available < item.quantity) {
          throw new Error(`Insufficient stock for ${product.name}`);
        }

        const unitPrice = Number(product.price);
        const lineTotal = unitPrice * item.quantity;
        subtotal += lineTotal;

        // Atomic inventory decrement
        await tx.inventory.update({
          where: { productId: product.id },
          data: { quantity: { decrement: item.quantity } },
        });

        orderItemsData.push({
          productId: product.id,
          productName: product.name,
          unitPrice,
          quantity: item.quantity,
          total: lineTotal,
          warrantyMonths: product.category.warrantyRules[0]?.durationMonths ?? 12,
        });
      }

      const savedAddress = await tx.address.create({
        data: {
          userId: user.id,
          label: address.label || "Delivery",
          line1: address.line1,
          line2: address.line2 || null,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
        },
      });

      const orderNumber = `TH-${new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, "")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

      const isRazorpay = paymentMethod === "RAZORPAY";
      const initialStatus: OrderStatus = isRazorpay
        ? OrderStatus.PAID
        : OrderStatus.PROCESSING;

      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          customerId: user.id,
          addressId: savedAddress.id,
          status: initialStatus,
          subtotal,
          total: subtotal,
          notes: notes || null,
          idempotencyKey: idemKey,
          items: {
            create: orderItemsData.map((oi) => ({
              productId: oi.productId,
              productName: oi.productName,
              unitPrice: oi.unitPrice,
              quantity: oi.quantity,
              total: oi.total,
            })),
          },
          payments: {
            create: {
              method: isRazorpay ? PaymentMethod.RAZORPAY : PaymentMethod.COD,
              status: isRazorpay ? PaymentStatus.SUCCESS : PaymentStatus.PENDING,
              amount: subtotal,
              idempotencyKey: `pay_${idemKey}`,
              razorpayOrderId: isRazorpay
                ? razorpay?.razorpayOrderId ?? null
                : null,
              razorpayPaymentId: isRazorpay
                ? razorpay?.razorpayPaymentId ??
                  `pay_test_${crypto.randomBytes(6).toString("hex")}`
                : null,
              razorpaySignature: isRazorpay
                ? razorpay?.razorpaySignature ?? null
                : null,
            },
          },
        },
        include: {
          items: true,
          payments: true,
          address: true,
        },
      });

      // Create Warranty records for each order item
      for (let idx = 0; idx < createdOrder.items.length; idx++) {
        const oi = createdOrder.items[idx];
        const months = orderItemsData[idx].warrantyMonths;
        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + months);

        await tx.warranty.create({
          data: {
            customerId: user.id,
            orderId: createdOrder.id,
            orderItemId: oi.id,
            expiresAt,
          },
        });
      }

      return createdOrder;
    });

    return NextResponse.json(
      {
        order: {
          ...orderResult,
          subtotal: Number(orderResult.subtotal),
          total: Number(orderResult.total),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to place order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
