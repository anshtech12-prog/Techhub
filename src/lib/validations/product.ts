import { z } from "zod";

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens")
    .optional(),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  price: z.coerce.number().positive("Price must be greater than 0"),
  compareAtPrice: z.coerce
    .number()
    .positive()
    .optional()
    .nullable(),
  categoryId: z.string().min(1, "Category is required"),
  brandId: z.string().min(1, "Brand is required"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative").default(0),
  lowStockAt: z.coerce.number().int().min(0).default(5),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("/uploads/") ||
        /^https?:\/\/.+/.test(val) ||
        /^data:image\/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(
          val
        ),
      "Enter a valid image URL or upload an image"
    )
    .optional()
    .or(z.literal("")),
  specifications: z.record(z.string(), z.string()).optional(),
  isActive: z.boolean().default(true),
});

export type ProductInput = z.infer<typeof productSchema>;
