"use client";

import React from "react";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";

interface AddToCartProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    imageUrl?: string;
    stock: number;
  };
  className?: string;
}

export function AddToCartButton({ product, className = "" }: AddToCartProps) {
  const addItem = useCartStore((s) => s.addItem);
  const dispatch = useAppDispatch();

  const outOfStock = product.stock <= 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock) return;

    addItem({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
    });

    dispatch(
      pushNotification({
        title: "Added to cart",
        message: product.name,
        variant: "success",
      })
    );
  };

  return (
    <button
      type="button"
      disabled={outOfStock}
      onClick={handleAdd}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
        outOfStock
          ? "cursor-not-allowed bg-slate-100 text-slate-400"
          : "bg-indigo-600 text-white hover:bg-indigo-700"
      } ${className}`}
    >
      <ShoppingCart className="h-4 w-4" />
      {outOfStock ? "Out of Stock" : "Add to Cart"}
    </button>
  );
}
