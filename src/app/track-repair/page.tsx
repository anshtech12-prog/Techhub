"use client";

import React, { useState } from "react";
import { Search, CheckCircle2, Clock } from "lucide-react";
import { REPAIR_STATUS_LABELS } from "@/lib/state-machines";
import type { RepairStatus } from "@prisma/client";

interface TrackedTicket {
  ticketNumber: string;
  status: RepairStatus;
  deviceType: string;
  deviceInfo: { brand?: string; model?: string };
  quotedAmount: number | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: Array<{
    toStatus: RepairStatus;
    changedAt: string;
    note: string | null;
  }>;
}

export default function TrackRepairPage() {
  const [ticketNumber, setTicketNumber] = useState("");
  const [ticket, setTicket] = useState<TrackedTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTicket(null);

    if (!ticketNumber.trim()) return;

    try {
      setLoading(true);
      const res = await fetch(
        `/api/repairs/track?ticketNumber=${encodeURIComponent(
          ticketNumber.trim()
        )}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Ticket not found");
        return;
      }
      setTicket(data.ticket);
    } catch {
      setError("Unable to look up ticket right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50 py-12">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Track Your Repair
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Enter your TechHub Repair Ticket ID (e.g.{" "}
            <code className="font-mono text-indigo-600">TH-R-A1B2C3D4</code>) to
            view live status updates.
          </p>
        </div>

        <form
          onSubmit={handleTrack}
          className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              value={ticketNumber}
              onChange={(e) => setTicketNumber(e.target.value)}
              placeholder="Enter Ticket ID (TH-R-...)"
              className="w-full rounded-lg bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? "Checking..." : "Track"}
          </button>
        </form>

        {error && (
          <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 text-center">
            {error}
          </div>
        )}

        {ticket && (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Ticket ID</p>
                <p className="font-mono text-lg font-bold text-slate-900">
                  {ticket.ticketNumber}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ticket.deviceType} — {ticket.deviceInfo?.brand}{" "}
                  {ticket.deviceInfo?.model}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
                <Clock className="h-3.5 w-3.5" />
                {REPAIR_STATUS_LABELS[ticket.status] ?? ticket.status}
              </span>
            </div>

            {ticket.quotedAmount !== null && (
              <div className="rounded-xl bg-slate-50 p-3 text-sm flex justify-between">
                <span className="text-slate-600">Quoted Repair Amount</span>
                <span className="font-bold text-slate-900">
                  &#8377;{ticket.quotedAmount.toLocaleString("en-IN")}
                </span>
              </div>
            )}

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Status Timeline
              </h2>
              <ol className="space-y-4">
                {ticket.statusHistory.map((h, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-semibold text-slate-900">
                        {REPAIR_STATUS_LABELS[h.toStatus] ?? h.toStatus}
                      </p>
                      {h.note && (
                        <p className="text-xs text-slate-500">{h.note}</p>
                      )}
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(h.changedAt).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
