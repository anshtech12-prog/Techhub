"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wrench } from "lucide-react";
import type { RepairStatus } from "@prisma/client";
import {
  REPAIR_STATUS_LABELS,
  VALID_REPAIR_TRANSITIONS,
} from "@/lib/state-machines";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";

export function TechnicianDashboardView() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  const [quoteInputs, setQuoteInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const repairsQuery = useQuery({
    queryKey: ["tech-repairs"],
    queryFn: async () => {
      const res = await fetch("/api/repairs");
      if (!res.ok) throw new Error("Failed to load repair queue");
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      status: RepairStatus;
      quotedAmount?: number;
      note?: string;
    }) => {
      const res = await fetch(`/api/repairs/${payload.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update ticket");
      return data;
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["tech-repairs"] });
      dispatch(
        pushNotification({
          title: `Updated to ${REPAIR_STATUS_LABELS[vars.status]}`,
          variant: "success",
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "State transition blocked",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const tickets = repairsQuery.data?.tickets ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Technician Repair Queue
          </h2>
          <p className="text-sm text-slate-500">
            Advance tickets through valid state-machine transitions and send
            diagnosis quotes.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Wrench className="h-3.5 w-3.5" />
          {tickets.length} Ticket{tickets.length === 1 ? "" : "s"}
        </span>
      </div>

      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No repair tickets in your queue right now.
        </div>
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
              customer: { name: string; phone: string | null };
              pickupAddress: { line1: string; city: string; pincode: string } | null;
            }) => {
              const nextStates = VALID_REPAIR_TRANSITIONS[t.status] ?? [];
              return (
                <div
                  key={t.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {t.ticketNumber}
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {REPAIR_STATUS_LABELS[t.status] ?? t.status}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-800 mt-1">
                        {t.deviceType}: {t.deviceInfo?.brand} {t.deviceInfo?.model}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Issue: {t.problemDesc}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Customer: {t.customer.name} ({t.customer.phone || "No phone"})
                        {t.pickupAddress &&
                          ` • ${t.pickupAddress.line1}, ${t.pickupAddress.city} - ${t.pickupAddress.pincode}`}
                      </p>
                    </div>
                  </div>

                  {nextStates.length > 0 && (
                    <div className="border-t border-slate-100 pt-3 flex flex-wrap items-end gap-3">
                      {nextStates.includes("QUOTE_SENT") && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Quote Amount (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="e.g. 2500"
                            value={quoteInputs[t.id] ?? ""}
                            onChange={(e) =>
                              setQuoteInputs((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            className="w-32 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Diagnosis / Update Note
                        </label>
                        <input
                          type="text"
                          placeholder="Add note for customer..."
                          value={noteInputs[t.id] ?? ""}
                          onChange={(e) =>
                            setNoteInputs((prev) => ({
                              ...prev,
                              [t.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {nextStates.map((next) => (
                          <button
                            key={next}
                            type="button"
                            onClick={() =>
                              updateMutation.mutate({
                                id: t.id,
                                status: next,
                                quotedAmount:
                                  next === "QUOTE_SENT" && quoteInputs[t.id]
                                    ? Number(quoteInputs[t.id])
                                    : undefined,
                                note: noteInputs[t.id] || undefined,
                              })
                            }
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 transition-colors"
                          >
                            &rarr; {REPAIR_STATUS_LABELS[next] ?? next}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
