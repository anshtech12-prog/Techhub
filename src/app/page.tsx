import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/ProductCard";

async function FeaturedProducts() {
  const products = await prisma.product.findMany({
    where: { isActive: true, isDeleted: false },
    orderBy: { createdAt: "desc" },
    take: 4,
    include: {
      category: { select: { name: true, slug: true } },
      brand: { select: { name: true, slug: true } },
      inventory: { select: { quantity: true } },
    },
  });

  if (products.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No products available yet. Sign in as Admin to add products.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard
          key={p.id}
          product={{
            ...p,
            price: Number(p.price),
            compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
          }}
        />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
              <Cpu className="h-3.5 w-3.5" />
              Computer Sales &amp; Certified Repair
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Upgrade Your Setup.{" "}
              <span className="text-indigo-400">Fix What Matters.</span>
            </h1>
            <p className="mt-4 text-lg text-slate-300">
              Shop curated laptops, desktops, and PC components with warranty
              coverage — or book free doorstep pickup for expert hardware repair.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Shop Products
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/repair"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                <Wrench className="h-4 w-4 text-indigo-400" />
                Book a Repair
              </Link>
              <Link
                href="/track-repair"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-800 px-5 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Track Repair Ticket
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="border-b border-slate-200 bg-white py-10">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Free Doorstep Pickup &amp; Return
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Our technicians collect and deliver your device at zero extra charge.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pay After Repair Approval
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Approve the quote first. Reject it and pay nothing. Pay only when ready.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Warranty Backed Hardware
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Every eligible product includes tracked warranty coverage.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Featured Products
              </h2>
              <p className="text-sm text-slate-500">
                Latest laptops, desktops, and components in stock
              </p>
            </div>
            <Link
              href="/products"
              className="text-sm font-semibold text-indigo-600 hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <Suspense
            fallback={
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-2xl bg-slate-200"
                  />
                ))}
              </div>
            }
          >
            <FeaturedProducts />
          </Suspense>
        </div>
      </section>

      {/* Repair workflow */}
      <section className="bg-white py-14 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-10">
            <h2 className="text-2xl font-bold text-slate-900">
              How TechHub Repair Works
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Transparent, state-tracked repair from pickup to doorstep return.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-4">
            {[
              {
                step: "01",
                title: "Book Online",
                desc: "Describe your device issue and pick a pickup address.",
              },
              {
                step: "02",
                title: "Free Pickup & Diagnosis",
                desc: "A technician picks up your device and sends a repair quote.",
              },
              {
                step: "03",
                title: "Approve & Repair",
                desc: "Approve the quote to start repair, or reject with zero fee.",
              },
              {
                step: "04",
                title: "Pay & Doorstep Return",
                desc: "Pay online once ready and track delivery back to you.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 p-6 bg-slate-50/50"
              >
                <span className="text-xs font-bold text-indigo-600">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
