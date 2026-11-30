"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  price: number;
  imageUrl?: string;
  stock: number;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item, quantity = 1) => {
        const current = get().items;
        const existing = current.find((i) => i.productId === item.productId);
        if (existing) {
          const nextQty = Math.min(existing.quantity + quantity, item.stock);
          set({
            items: current.map((i) =>
              i.productId === item.productId ? { ...i, quantity: nextQty } : i
            ),
          });
        } else {
          set({
            items: [
              ...current,
              { ...item, quantity: Math.min(quantity, Math.max(1, item.stock)) },
            ],
          });
        }
      },
      removeItem: (productId) => {
        set({
          items: get().items.filter((i) => i.productId !== productId),
        });
      },
      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId);
          return;
        }
        set({
          items: get().items.map((i) =>
            i.productId === productId
              ? { ...i, quantity: Math.min(quantity, i.stock) }
              : i
          ),
        });
      },
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "techhub-cart",
    }
  )
);
