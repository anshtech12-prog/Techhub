import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/ProductCard";

export const metadata: Metadata = {
  title: "Product Catalog",
  description:
    "Browse laptops, desktops, PC components, and accessories on TechHub.",
};

interface ProductsSearchParams {
  search?: string;
  category?: string;
  brand?: string;
  sort?: string;
  page?: string;
}

async function CatalogContent({
  searchParams,
}: {
  searchParams: Promise<ProductsSearchParams>;
}) {
  const params = await searchParams;
  const search = params.search?.trim() || "";
  const category = params.category?.trim() || "";
  const brand = params.brand?.trim() || "";
  const sort = params.sort || "newest";
  const page = Math.max(1, Number(params.page || 1));
  const limit = 12;

  const where: Record<string, unknown> = {
    isActive: true,
    isDeleted: false,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(brand ? { brand: { slug: brand } } : {}),
  };

  const orderBy =
    sort === "price-asc"
      ? { price: "asc" as const }
      : sort === "price-desc"
      ? { price: "desc" as const }
      : { createdAt: "desc" as const };

  const [products, total, categories, brands] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        category: { select: { name: true, slug: true } },
        brand: { select: { name: true, slug: true } },
        inventory: { select: { quantity: true } },
      },
    }),
    prisma.product.count({ where }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <form
        method="GET"
        action="/products"
        className="mb-8 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            name="search"
            defaultValue={search}
            placeholder="Search laptops, SSDs, accessories..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          name="category"
          defaultValue={category}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          name="brand"
          defaultValue={brand}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            name="sort"
            defaultValue={sort}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Filter
          </button>
        </div>
      </form>

      <div className="mb-4 flex items-center justify-between text-sm text-slate-500">
        <span>
          Showing {products.length} of {total} product{total === 1 ? "" : "s"}
        </span>
        {(search || category || brand) && (
          <Link href="/products" className="text-indigo-600 font-medium hover:underline">
            Clear filters
          </Link>
        )}
      </div>

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <p className="text-base font-semibold text-slate-900">
            No products match your filters
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing the search or choosing another category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={{
                ...p,
                price: Number(p.price),
                compareAtPrice: p.compareAtPrice
                  ? Number(p.compareAtPrice)
                  : null,
              }}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-10 flex justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => {
            const qs = new URLSearchParams();
            if (search) qs.set("search", search);
            if (category) qs.set("category", category);
            if (brand) qs.set("brand", brand);
            if (sort) qs.set("sort", sort);
            qs.set("page", String(pNum));
            return (
              <Link
                key={pNum}
                href={`/products?${qs.toString()}`}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium ${
                  pNum === page
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {pNum}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ProductsSearchParams>;
}) {
  return (
    <main className="flex-1 bg-slate-50 py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Product Catalog</h1>
          <p className="mt-1 text-sm text-slate-500">
            Explore genuine laptops, desktops, PC parts, and accessories
          </p>
        </div>

        <Suspense
          fallback={
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl bg-slate-200"
                />
              ))}
            </div>
          }
        >
          <CatalogContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
