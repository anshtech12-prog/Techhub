"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Wrench, Truck, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";
import { bookRepairSchema } from "@/lib/validations/repair";

export default function BookRepairPage() {
  const { user } = useAuth();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [deviceType, setDeviceType] = useState("Laptop");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [problemDesc, setProblemDesc] = useState("");
  const [preferredPickupAt, setPreferredPickupAt] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      dispatch(
        pushNotification({
          title: "Sign in required",
          message: "Please sign in to book a doorstep repair pickup.",
          variant: "info",
        })
      );
      router.push("/login");
      return;
    }

    const parsed = bookRepairSchema.safeParse({
      deviceType,
      brand,
      model,
      serialNumber,
      problemDesc,
      preferredPickupAt: preferredPickupAt || undefined,
      address: { line1, city, state, pincode },
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your inputs");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to book repair");
        return;
      }

      dispatch(
        pushNotification({
          title: `Ticket ${data.ticket.ticketNumber} created!`,
          message: "Free doorstep pickup has been scheduled.",
          variant: "success",
        })
      );
      router.push("/dashboard/customer");
    } catch {
      setError("Network error while booking repair.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50 py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Wrench className="h-3.5 w-3.5" />
            Free Pickup &amp; Return
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Book a Device Repair
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Schedule a free doorstep pickup. We diagnose first, send a quote,
            and you pay only after repair completion.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 mb-8 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <Truck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-900">Free Pickup &amp; Delivery</p>
              Our technician collects and returns your device at zero cost.
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-900">No-Fix / Reject = Zero Fee</p>
              If you reject the diagnosis quote, we return your device free.
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <h2 className="text-base font-bold text-slate-900 mb-4">
              1. Device Information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Device Type
                </label>
                <select
                  value={deviceType}
                  onChange={(e) => setDeviceType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Laptop">Laptop</option>
                  <option value="Desktop">Desktop PC</option>
                  <option value="Monitor">Monitor</option>
                  <option value="Printer">Printer</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Brand
                </label>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Dell, HP, Lenovo, ASUS..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Model Name / Number
                </label>
                <input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Inspiron 15 3530"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Serial Number (optional)
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="S/N"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Problem Description
              </label>
              <textarea
                rows={3}
                required
                value={problemDesc}
                onChange={(e) => setProblemDesc(e.target.value)}
                placeholder="Describe the issue (e.g., laptop not charging, overheating, broken screen)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              2. Pickup Address &amp; Schedule
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pickup Street Address
                </label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House no, street, locality"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="New Delhi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  State
                </label>
                <input
                  type="text"
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Delhi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pincode
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="110001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Pickup Date &amp; Time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={preferredPickupAt}
                  onChange={(e) => setPreferredPickupAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting
              ? "Booking Pickup..."
              : user
              ? "Schedule Free Repair Pickup"
              : "Sign in to Book Repair"}
          </button>
        </form>
      </div>
    </main>
  );
}
