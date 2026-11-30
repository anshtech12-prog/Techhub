"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CreditCard,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useAuth } from "@/context/AuthContext";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";
import { addressSchema } from "@/lib/validations/order";
import { loadRazorpayScript } from "@/lib/razorpay-client";

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();
  const { user } = useAuth();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "COD">(
    "RAZORPAY"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!mounted) {
    return (
      <main className="flex-1 bg-slate-50 py-12">
        <div className="mx-auto max-w-5xl px-4">
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </main>
    );
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const finalizeOrder = async (
    addrData: { line1: string; city: string; state: string; pincode: string },
    idemKey: string,
    razorpayPayload?: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }
  ) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        address: addrData,
        paymentMethod,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
        idempotencyKey: idemKey,
        razorpay: razorpayPayload,
      }),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error ?? "Failed to place order");
    }

    clearCart();
    dispatch(
      pushNotification({
        title: `Order ${data.order.orderNumber} placed!`,
        message:
          paymentMethod === "RAZORPAY"
            ? "Razorpay payment verified and order confirmed."
            : "Cash on Delivery confirmed.",
        variant: "success",
      })
    );
    router.push("/dashboard/customer");
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      dispatch(
        pushNotification({
          title: "Sign in required",
          message: "Please sign in to place your order.",
          variant: "info",
        })
      );
      router.push("/login");
      return;
    }

    const addrParsed = addressSchema.safeParse({ line1, city, state, pincode });
    if (!addrParsed.success) {
      setError(addrParsed.error.issues[0]?.message ?? "Invalid address");
      return;
    }

    const idemKey = `ord_${Date.now()}_${items.length}`;

    try {
      setSubmitting(true);

      if (paymentMethod === "COD") {
        await finalizeOrder(addrParsed.data, idemKey);
        return;
      }

      const initRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) {
        setError(initData.error ?? "Unable to initialize Razorpay payment");
        setSubmitting(false);
        return;
      }

      if (initData.mode === "demo" || !initData.keyId) {
        await finalizeOrder(addrParsed.data, idemKey);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout. Check your internet connection.");
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: initData.keyId,
        amount: initData.amount,
        currency: initData.currency,
        name: "TechHub",
        description: `Order for ${items.length} item${items.length === 1 ? "" : "s"}`,
        order_id: initData.razorpayOrderId,
        prefill: initData.prefill,
        theme: { color: "#4f46e5" },
        handler: async (response) => {
          try {
            await finalizeOrder(addrParsed.data, idemKey, {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Order confirmation failed"
            );
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            dispatch(
              pushNotification({
                title: "Payment cancelled",
                message: "You can complete checkout whenever you are ready.",
                variant: "info",
              })
            );
          },
        },
      });
      rzp.open();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error while placing order."
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Shopping Cart
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review your items and complete secure checkout
            </p>
          </div>
          {items.length > 0 && (
            <Link
              href="/products"
              className="text-sm font-semibold text-indigo-600 hover:underline"
            >
              Continue Shopping
            </Link>
          )}
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center shadow-sm">
            <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              Your cart is empty
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Browse our laptops, desktops, and components to get started.
            </p>
            <Link
              href="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              Browse Products <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300 transition-colors"
                >
                  <div>
                    <Link
                      href={`/products/${item.slug}`}
                      className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {item.name}
                    </Link>
                    <p className="text-sm font-medium text-slate-500 mt-0.5">
                      &#8377;{item.price.toLocaleString("en-IN")} each
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity - 1)
                        }
                        className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-sm font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity + 1)
                        }
                        className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="w-28 text-right text-sm font-bold text-slate-900">
                      &#8377;
                      {(item.price * item.quantity).toLocaleString("en-IN")}
                    </p>

                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCheckout}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 h-fit"
            >
              <h2 className="text-lg font-bold text-slate-900">
                Delivery &amp; Checkout
              </h2>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House no, street, landmark"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="New Delhi"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Delhi"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pincode
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="110001"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("RAZORPAY")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      paymentMethod === "RAZORPAY"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Razorpay
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("COD")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      paymentMethod === "COD"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Cash on Delivery
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-500">
                  <span>Shipping</span>
                  <span className="font-medium text-emerald-600">Free</span>
                </div>
                <div className="flex items-center justify-between text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>&#8377;{subtotal.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60 transition-all cursor-pointer"
              >
                {submitting
                  ? "Processing..."
                  : user
                  ? paymentMethod === "RAZORPAY"
                    ? "Pay with Razorpay"
                    : "Place COD Order"
                  : "Sign in to Checkout"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Warranty activated automatically upon order
              </p>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
