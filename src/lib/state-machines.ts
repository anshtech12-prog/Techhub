import type { OrderStatus, RepairStatus } from "@prisma/client";

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAID", "PROCESSING", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  if (from === to) return true;
  return VALID_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export const VALID_REPAIR_TRANSITIONS: Record<RepairStatus, RepairStatus[]> = {
  PICKUP_SCHEDULED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["RECEIVED_AT_SHOP", "CANCELLED"],
  RECEIVED_AT_SHOP: ["DIAGNOSING", "CANCELLED"],
  DIAGNOSING: ["QUOTE_SENT", "READY", "CANCELLED"],
  QUOTE_SENT: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["IN_REPAIR", "CANCELLED"],
  IN_REPAIR: ["AWAITING_PARTS", "READY"],
  AWAITING_PARTS: ["IN_REPAIR", "READY"],
  READY: ["PAYMENT_PENDING", "PAID", "OUT_FOR_DELIVERY"],
  PAYMENT_PENDING: ["PAID"],
  PAID: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: ["OUT_FOR_DELIVERY", "DELIVERED"],
};

export function canTransitionRepair(
  from: RepairStatus,
  to: RepairStatus
): boolean {
  if (from === to) return true;
  return VALID_REPAIR_TRANSITIONS[from]?.includes(to) ?? false;
}

export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  PICKUP_SCHEDULED: "Pickup Scheduled",
  PICKED_UP: "Picked Up",
  RECEIVED_AT_SHOP: "Received at Shop",
  DIAGNOSING: "Diagnosing",
  QUOTE_SENT: "Quote Sent",
  APPROVED: "Quote Approved",
  IN_REPAIR: "In Repair",
  AWAITING_PARTS: "Awaiting Parts",
  READY: "Ready",
  PAYMENT_PENDING: "Payment Pending",
  PAID: "Paid",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REJECTED: "Quote Rejected",
};
