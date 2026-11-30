import Link from "next/link";
import { Cpu } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Cpu className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900">
                TechHub
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-500 max-w-xs">
              Your trusted platform for laptops, desktops, PC components, and
              doorstep computer repair services.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Shop &amp; Services</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/products" className="hover:text-indigo-600">
                  Browse Products
                </Link>
              </li>
              <li>
                <Link href="/repair" className="hover:text-indigo-600">
                  Book a Repair
                </Link>
              </li>
              <li>
                <Link href="/track-repair" className="hover:text-indigo-600">
                  Track Repair Ticket
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Account</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/login" className="hover:text-indigo-600">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-indigo-600">
                  Create Customer Account
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-indigo-600">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-200 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400">
          <p>&copy; 2026 TechHub. Computer Sales &amp; Repair Platform.</p>
          <p>Built with Next.js App Router, Prisma &amp; Neon Postgres</p>
        </div>
      </div>
    </footer>
  );
}
