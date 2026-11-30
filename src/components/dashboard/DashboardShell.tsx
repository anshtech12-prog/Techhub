"use client";

import React, { useSyncExternalStore } from "react";
import {
  BrowserRouter,
  Link as RouterLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import Link from "next/link";
import { LayoutDashboard, Wrench, Shield, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { CustomerDashboardView } from "./CustomerViews";
import { TechnicianDashboardView } from "./TechnicianViews";
import { AdminDashboardView } from "./AdminViews";

function DashboardInner() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Authentication Required
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Please sign in to access your TechHub dashboard.
        </p>
        <Link
          href="/login"
          className="mt-5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  const defaultRoute =
    user.role === "ADMIN"
      ? "/admin"
      : user.role === "TECHNICIAN"
      ? "/technician"
      : "/customer";

  const navItems = [
    ...(user.role === "CUSTOMER"
      ? [
          {
            to: "/customer",
            label: "Customer Overview",
            icon: User,
          },
        ]
      : []),
    ...(user.role === "TECHNICIAN" || user.role === "ADMIN"
      ? [
          {
            to: "/technician",
            label: "Repair Queue",
            icon: Wrench,
          },
        ]
      : []),
    ...(user.role === "ADMIN"
      ? [
          {
            to: "/admin",
            label: "Admin Console",
            icon: Shield,
          },
        ]
      : []),
  ];

  return (
    <div className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {user.name}
              </h1>
              <p className="text-xs text-slate-500">
                {user.email} &bull;{" "}
                <span className="font-semibold text-indigo-600">
                  {user.role}
                </span>
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <RouterLink
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </RouterLink>
              );
            })}
          </nav>
        </div>

        <Routes>
          <Route path="/" element={<Navigate to={defaultRoute} replace />} />
          <Route path="/customer" element={<CustomerDashboardView />} />
          <Route
            path="/technician"
            element={
              user.role === "TECHNICIAN" || user.role === "ADMIN" ? (
                <TechnicianDashboardView />
              ) : (
                <Navigate to="/customer" replace />
              )
            }
          />
          <Route
            path="/admin"
            element={
              user.role === "ADMIN" ? (
                <AdminDashboardView />
              ) : (
                <Navigate to={defaultRoute} replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Routes>
      </div>
    </div>
  );
}

export function DashboardShell() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <BrowserRouter basename="/dashboard">
      <DashboardInner />
    </BrowserRouter>
  );
}
