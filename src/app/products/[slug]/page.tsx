import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Laptop, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AddToCartButton } from "@/components/AddToCartButton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, isDeleted: false },
    select: { name: true, description: true },
  });

  if (!product) {
    return { title: "Product Not Found" };
  }

  return {
    title: product.name,
    description:
      product.description || `Buy ${product.name} with warranty on TechHub.`,
  };
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, isDeleted: false, isActive: true },
    include: {
      category: {
        include: { warrantyRules: true },
      },
      brand: true,
      inventory: true,
      feedbacks: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { customer: { select: { name: true } } },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const stock = product.inventory?.quantity ?? 0;
  const warrantyMonths = product.category.warrantyRules[0]?.durationMonths ?? 12;
  const specs =
    product.specifications && typeof product.specifications === "object"
      ? (product.specifications as Record<string, string>)
      : {};

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Products
      </Link>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <div className="flex h-80 sm:h-96 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden">
          {product.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.images[0]}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center text-slate-400">
              <Laptop className="h-24 w-24 stroke-1" />
              <span className="mt-2 text-sm font-medium">{product.brand.name}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <span>{product.brand.name}</span>
            <span>&bull;</span>
            <span>{product.category.name}</span>
          </div>

          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            {product.name}
          </h1>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900">
              &#8377;{Number(product.price).toLocaleString("en-IN")}
            </span>
            {product.compareAtPrice &&
              Number(product.compareAtPrice) > Number(product.price) && (
                <span className="text-lg text-slate-400 line-through">
                  &#8377;{Number(product.compareAtPrice).toLocaleString("en-IN")}
                </span>
              )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                stock > 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {stock > 0 ? `In Stock (${stock} available)` : "Out of Stock"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {warrantyMonths}-Month Warranty Included
            </span>
          </div>

          {product.description && (
            <p className="mt-6 text-sm leading-relaxed text-slate-600">
              {product.description}
            </p>
          )}

          <div className="mt-8 flex gap-3">
            <AddToCartButton
              product={{
                id: product.id,
                name: product.name,
                slug: product.slug,
                price: Number(product.price),
                imageUrl: product.images[0],
                stock,
              }}
              className="flex-1 py-3 text-base"
            />
            <Link
              href="/cart"
              className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Cart
            </Link>
          </div>

          {Object.keys(specs).length > 0 && (
            <div className="mt-10">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-3">
                Specifications
              </h2>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {Object.entries(specs).map(([key, val]) => (
                  <div
                    key={key}
                    className="grid grid-cols-3 px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium capitalize text-slate-500">
                      {key}
                    </span>
                    <span className="col-span-2 font-medium text-slate-900">
                      {String(val)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-10">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-3">
              Customer Reviews ({product.feedbacks.length})
            </h2>
            {product.feedbacks.length === 0 ? (
              <p className="text-sm text-slate-500">
                No reviews yet. Purchase and deliver an order to leave feedback.
              </p>
            ) : (
              <div className="space-y-3">
                {product.feedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {fb.customer.name}
                      </span>
                      <span className="text-xs font-bold text-amber-600">
                        {fb.rating} / 5 ★
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 text-xs">{fb.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="flex-1 bg-slate-50">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-16">
            <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <ProductDetailContent params={params} />
      </Suspense>
    </main>
  );
}
