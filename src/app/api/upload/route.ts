import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

const ALLOWED_TYPES: Record<string, { ext: string; mime: string }> = {
  "image/jpeg": { ext: ".jpg", mime: "image/jpeg" },
  "image/jpg": { ext: ".jpg", mime: "image/jpeg" },
  "image/png": { ext: ".png", mime: "image/png" },
  "image/webp": { ext: ".webp", mime: "image/webp" },
  "image/gif": { ext: ".gif", mime: "image/gif" },
  "image/avif": { ext: ".avif", mime: "image/avif" },
};

const EXT_TO_MIME: Record<string, { ext: string; mime: string }> = {
  ".jpg": { ext: ".jpg", mime: "image/jpeg" },
  ".jpeg": { ext: ".jpg", mime: "image/jpeg" },
  ".png": { ext: ".png", mime: "image/png" },
  ".webp": { ext: ".webp", mime: "image/webp" },
  ".gif": { ext: ".gif", mime: "image/gif" },
  ".avif": { ext: ".avif", mime: "image/avif" },
};

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB (fits within Vercel serverless limit)

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file to upload" },
        { status: 400 }
      );
    }

    const fileExt = path.extname(file.name).toLowerCase();
    const resolved =
      ALLOWED_TYPES[file.type.toLowerCase()] ?? EXT_TO_MIME[fileExt];

    if (!resolved) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, GIF, or AVIF images are allowed" },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be smaller than 4 MB" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // On Vercel/serverless, public/ is read-only; return a persistent data URL.
    if (process.env.VERCEL !== "1") {
      try {
        const safeBase = file.name
          .replace(/\.[^/.]+$/, "")
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, "-")
          .slice(0, 40);
        const filename = `${safeBase || "product"}-${crypto
          .randomBytes(4)
          .toString("hex")}${resolved.ext}`;

        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, filename), buffer);

        return NextResponse.json(
          { url: `/uploads/${filename}` },
          { status: 201 }
        );
      } catch (fsError) {
        const code =
          fsError instanceof Error && "code" in fsError
            ? String((fsError as NodeJS.ErrnoException).code)
            : "";
        if (code !== "EROFS" && code !== "EACCES" && code !== "EPERM") {
          throw fsError;
        }
      }
    }

    const dataUrl = `data:${resolved.mime};base64,${buffer.toString("base64")}`;
    return NextResponse.json({ url: dataUrl }, { status: 201 });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 }
    );
  }
}
