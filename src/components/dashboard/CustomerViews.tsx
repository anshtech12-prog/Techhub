"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Package,
  ShieldCheck,
  Wrench,
  Check,
  X,
  CreditCard,
  RotateCcw,
  Star,
  MessageSquare,
} from "lucide-react";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";
import { REPAIR_STATUS_LABELS } from "@/lib/state-machines";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import type { RepairStatus } from "@prisma/client";

export function CustomerDashboardView() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [feedbackTarget, setFeedbackTarget] = useState<{
    orderId?: string;
    repairTicketId?: string;
    label: string;
  } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const ordersQuery = useQuery({
    queryKey: ["customer-orders"],
    queryFn: async () => {
      const res = await fetch("/api/orders");
      if (!res.ok) throw new Error("Failed to load orders");
      return res.json();
    },
  });

  const repairsQuery = useQuery({
    queryKey: ["customer-repairs"],
    queryFn: async () => {
      const res = await fetch("/api/repairs");
      if (!res.ok) throw new Error("Failed to load repairs");
      return res.json();
    },
  });

  const warrantiesQuery = useQuery({
    queryKey: ["customer-warranties"],
    queryFn: async () => {
      const res = await fetch("/api/warranties");
      if (!res.ok) throw new Error("Failed to load warranties");
      return res.json();
    },
  });

  const returnsQuery = useQuery({
    queryKey: ["customer-returns"],
    queryFn: async () => {
      const res = await fetch("/api/returns");
      if (!res.ok) throw new Error("Failed to load returns");
      return res.json();
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancel failed");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      dispatch(
        pushNotification({ title: "Order cancelled", variant: "info" })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "Could not cancel order",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const repairActionMutation = useMutation({
    mutationFn: async ({
      ticketId,
      status,
      note,
    }: {
      ticketId: string;
      status: RepairStatus;
      note?: string;
    }) => {
      const res = await fetch(`/api/repairs/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      return data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["customer-repairs"] });
      dispatch(
        pushNotification({
          title: `Ticket updated: ${REPAIR_STATUS_LABELS[vars.status]}`,
          variant: "success",
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "Update failed",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const returnMutation = useMutation({
    mutationFn: async (payload: { orderId: string; reason: string }) => {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Return request failed");
      return data;
    },
    onSuccess: () => {
      setReturnOrderId(null);
      setReturnReason("");
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["customer-returns"] });
      dispatch(
        pushNotification({
          title: "Return request submitted",
          message: "Our team will review your return request shortly.",
          variant: "success",
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "Return request failed",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: async (payload: {
      rating: number;
      comment: string;
      orderId?: string;
      repairTicketId?: string;
    }) => {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Feedback failed");
      return data;
    },
    onSuccess: () => {
      setFeedbackTarget(null);
      setRating(5);
      setComment("");
      dispatch(
        pushNotification({
          title: "Thank you for your feedback!",
          variant: "success",
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "Could not submit feedback",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const handlePayRepair = async (ticketId: string) => {
    try {
      const initRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repairTicketId: ticketId }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) {
        throw new Error(initData.error || "Unable to initialize payment");
      }

      if (initData.mode === "demo" || !initData.keyId) {
        repairActionMutation.mutate({
          ticketId,
          status: "PAID",
          note: "Online test payment completed by customer.",
        });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Failed to load Razorpay Checkout");
      }

      const rzp = new window.Razorpay({
        key: initData.keyId,
        amount: initData.amount,
        currency: initData.currency,
        name: "TechHub Repair",
        description: "Device Repair Service Payment",
        order_id: initData.razorpayOrderId,
        prefill: initData.prefill,
        theme: { color: "#4f46e5" },
        handler: async (response) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              repairTicketId: ticketId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            dispatch(
              pushNotification({
                title: "Payment verification failed",
                message: verifyData.error || "Please contact support.",
                variant: "error",
              })
            );
            return;
          }
          queryClient.invalidateQueries({ queryKey: ["customer-repairs"] });
          dispatch(
            pushNotification({
              title: "Repair payment verified!",
              message: "Your device will be dispatched shortly.",
              variant: "success",
            })
          );
        },
      });
      rzp.open();
    } catch (err) {
      dispatch(
        pushNotification({
          title: "Payment error",
          message: err instanceof Error ? err.message : "Could not start payment",
          variant: "error",
        })
      );
    }
  };

  const orders = ordersQuery.data?.orders ?? [];
  const tickets = repairsQuery.data?.tickets ?? [];
  const warranties = warrantiesQuery.data?.warranties ?? [];
  const returns = returnsQuery.data?.returns ?? [];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <Package className="h-4 w-4 text-indigo-600" /> My Orders
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{orders.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <Wrench className="h-4 w-4 text-indigo-600" /> Repair Tickets
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{tickets.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <ShieldCheck className="h-4 w-4 text-indigo-600" /> Warranties
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{warranties.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <RotateCcw className="h-4 w-4 text-indigo-600" /> Returns
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{returns.length}</p>
        </div>
      </div>

      {/* Inline Feedback Modal/Form */}
      {feedbackTarget && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            feedbackMutation.mutate({
              rating,
              comment,
              orderId: feedbackTarget.orderId,
              repairTicketId: feedbackTarget.repairTicketId,
            });
          }}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Leave Feedback for {feedbackTarget.label}
            </h3>
            <button
              type="button"
              onClick={() => setFeedbackTarget(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Rating:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 cursor-pointer"
              >
                <Star
                  className={`h-5 w-5 ${
                    star <= rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            required
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience with the product or repair service..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={feedbackMutation.isPending}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {feedbackMutation.isPending ? "Submitting..." : "Submit Feedback"}
          </button>
        </form>
      )}

      {/* Repair Tickets */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">My Repair Tickets</h2>
        {tickets.length === 0 ? (
          <p className="text-sm text-slate-500">No repair tickets booked yet.</p>
        ) : (
          <div className="space-y-4">
            {tickets.map(
              (t: {
                id: string;
                ticketNumber: string;
                status: RepairStatus;
                deviceType: string;
                deviceInfo: { brand?: string; model?: string };
                problemDesc: string;
                quotedAmount: number | null;
              }) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {t.ticketNumber}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {REPAIR_STATUS_LABELS[t.status] ?? t.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700 mt-1">
                      {t.deviceType} — {t.deviceInfo?.brand} {t.deviceInfo?.model}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{t.problemDesc}</p>
                    {t.quotedAmount !== null && (
                      <p className="text-xs font-semibold text-slate-900 mt-1">
                        Quoted Amount: &#8377;{t.quotedAmount.toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {t.status === "QUOTE_SENT" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            repairActionMutation.mutate({
                              ticketId: t.id,
                              status: "APPROVED",
                              note: "Customer approved the repair quote.",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve Quote
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            repairActionMutation.mutate({
                              ticketId: t.id,
                              status: "REJECTED",
                              note: "Customer rejected the repair quote. Return unrepaired.",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                    {(t.status === "READY" || t.status === "PAYMENT_PENDING") && (
                      <button
                        type="button"
                        onClick={() => handlePayRepair(t.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Pay with Razorpay
                      </button>
                    )}
                    {(t.status === "PAID" || t.status === "DELIVERED") && (
                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackTarget({
                            repairTicketId: t.id,
                            label: `Repair ${t.ticketNumber}`,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                      >
                        <Star className="h-3.5 w-3.5" /> Rate Repair
                      </button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* Orders */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Order History</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-500">You haven&apos;t placed any orders yet.</p>
        ) : (
          <div className="space-y-4">
            {orders.map(
              (o: {
                id: string;
                orderNumber: string;
                status: string;
                total: number;
                createdAt: string;
                items: Array<{
                  id: string;
                  productName: string;
                  quantity: number;
                  unitPrice: number;
                }>;
                returnRequest?: {
                  id: string;
                  status: string;
                  reason: string;
                } | null;
              }) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {o.orderNumber}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {o.status}
                        </span>
                        {o.returnRequest && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            Return: {o.returnRequest.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {o.items
                          .map((i) => `${i.productName} × ${i.quantity}`)
                          .join(", ")}
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        &#8377;{o.total.toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {["PENDING", "PAID", "PROCESSING"].includes(o.status) && (
                        <button
                          type="button"
                          onClick={() => cancelOrderMutation.mutate(o.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Cancel Order
                        </button>
                      )}
                      {o.status === "DELIVERED" && !o.returnRequest && (
                        <button
                          type="button"
                          onClick={() =>
                            setReturnOrderId(returnOrderId === o.id ? null : o.id)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Request Return
                        </button>
                      )}
                      {o.status === "DELIVERED" && (
                        <button
                          type="button"
                          onClick={() =>
                            setFeedbackTarget({
                              orderId: o.id,
                              label: `Order ${o.orderNumber}`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          <Star className="h-3.5 w-3.5" /> Leave Feedback
                        </button>
                      )}
                    </div>
                  </div>

                  {returnOrderId === o.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        returnMutation.mutate({
                          orderId: o.id,
                          reason: returnReason,
                        });
                      }}
                      className="border-t border-slate-100 pt-3 flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        required
                        minLength={5}
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        placeholder="Reason for return (e.g. defective item, wrong model)..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={returnMutation.isPending}
                        className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                      >
                        {returnMutation.isPending ? "Submitting..." : "Submit Return"}
                      </button>
                    </form>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* Warranties */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Product Warranties</h2>
        {warranties.length === 0 ? (
          <p className="text-sm text-slate-500">No warranty records yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {warranties.map(
              (w: {
                id: string;
                expiresAt: string;
                order: { orderNumber: string } | null;
                orderItem: { productName: string } | null;
              }) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-200 p-3.5 text-sm"
                >
                  <p className="font-semibold text-slate-900">
                    {w.orderItem?.productName ?? "Purchased Product"}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Order: {w.order?.orderNumber}
                  </p>
                  <p className="text-xs font-medium text-emerald-700 mt-1">
                    Valid until {new Date(w.expiresAt).toLocaleDateString()}
                  </p>
                </div>
              )
            )}
          </div>
        )}
      </section>
    </div>
  );
}
