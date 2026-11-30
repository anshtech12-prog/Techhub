"use client";

import React, { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider as ReduxProvider } from "react-redux";
import { X, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { AuthProvider, type AuthUser } from "@/context/AuthContext";
import {
  reduxStore,
  useAppDispatch,
  useAppSelector,
} from "@/store/redux/store";
import { dismissNotification } from "@/store/redux/notificationSlice";

function ToastContainer() {
  const notifications = useAppSelector((s) => s.notifications.items);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (notifications.length === 0) return;
    const latest = notifications[notifications.length - 1];
    const timer = setTimeout(() => {
      dispatch(dismissNotification(latest.id));
    }, 4500);
    return () => clearTimeout(timer);
  }, [notifications, dispatch]);

  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {notifications.map((n) => (
        <div
          key={n.id}
          className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm ${
            n.variant === "success"
              ? "border-emerald-200 bg-emerald-50/95 text-emerald-900"
              : n.variant === "error"
              ? "border-rose-200 bg-rose-50/95 text-rose-900"
              : "border-blue-200 bg-blue-50/95 text-blue-900"
          }`}
        >
          {n.variant === "success" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          ) : n.variant === "error" ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-blue-600 mt-0.5" />
          )}
          <div className="flex-1 text-sm">
            <p className="font-semibold">{n.title}</p>
            {n.message && <p className="text-xs opacity-80 mt-0.5">{n.message}</p>}
          </div>
          <button
            type="button"
            onClick={() => dispatch(dismissNotification(n.id))}
            className="opacity-60 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Providers({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: AuthUser | null;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ReduxProvider store={reduxStore}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider initialUser={initialUser}>
          {children}
          <ToastContainer />
        </AuthProvider>
      </QueryClientProvider>
    </ReduxProvider>
  );
}
