import { z } from "zod";
import { addressSchema } from "./order";

export const bookRepairSchema = z.object({
  deviceType: z.string().trim().min(2, "Device type is required").max(60),
  brand: z.string().trim().min(1, "Brand is required").max(60),
  model: z.string().trim().min(1, "Model is required").max(100),
  serialNumber: z.string().trim().max(100).optional(),
  problemDesc: z
    .string()
    .trim()
    .min(10, "Please describe the issue in at least 10 characters")
    .max(2000),
  preferredPickupAt: z.string().optional(),
  address: addressSchema,
});

export const updateRepairStatusSchema = z.object({
  status: z.enum([
    "PICKUP_SCHEDULED",
    "PICKED_UP",
    "RECEIVED_AT_SHOP",
    "DIAGNOSING",
    "QUOTE_SENT",
    "APPROVED",
    "IN_REPAIR",
    "AWAITING_PARTS",
    "READY",
    "PAYMENT_PENDING",
    "PAID",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
    "REJECTED",
  ]),
  note: z.string().trim().max(500).optional(),
  quotedAmount: z.coerce.number().nonnegative().optional(),
  technicianId: z.string().optional(),
});

export type BookRepairInput = z.infer<typeof bookRepairSchema>;
export type UpdateRepairStatusInput = z.infer<typeof updateRepairStatusSchema>;
