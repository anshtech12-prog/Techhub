import Link from "next/link";
import { Laptop } from "lucide-react";
import { AddToCartButton } from "./AddToCartButton";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  category: { name: string; slug: string };
  brand: { name: string; slug: string };
  inventory: { quantity: number } | null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const stock = product.inventory?.quantity ?? 0;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-200/60">
      <Link
        href={`/products/${product.slug}`}
        className="relative flex h-48 items-center justify-center bg-slate-100 overflow-hidden"
      >
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.images[0]}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center text-slate-400">
            <Laptop className="h-14 w-14 stroke-1" />
            <span className="mt-1 text-xs font-medium">{product.brand.name}</span>
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-slate-700 shadow-sm">
          {product.category.name}
        </span>
        {stock <= 0 && (
          <span className="absolute top-3 right-3 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            Out of stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">
          {product.brand.name}
        </p>
        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 text-base font-semibold text-slate-900 hover:text-indigo-600"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-slate-900">
              &#8377;{product.price.toLocaleString("en-IN")}
            </p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="text-xs text-slate-400 line-through">
                &#8377;{product.compareAtPrice.toLocaleString("en-IN")}
              </p>
            )}
          </div>
          <AddToCartButton
            product={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              price: product.price,
              imageUrl: product.images[0],
              stock,
            }}
          />
        </div>
      </div>
    </div>
  );
}
