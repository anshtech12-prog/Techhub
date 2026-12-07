"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ImagePlus, Plus, Trash2, Upload } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { VALID_ORDER_TRANSITIONS } from "@/lib/state-machines";
import { useAppDispatch } from "@/store/redux/store";
import { pushNotification } from "@/store/redux/notificationSlice";

export function AdminDashboardView() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const metaQuery = useQuery({
    queryKey: ["catalog-meta"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      return res.json();
    },
  });

  const productsQuery = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const res = await fetch("/api/products?limit=50&includeInactive=true");
      return res.json();
    },
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const res = await fetch("/api/orders");
      return res.json();
    },
  });

  const repairsQuery = useQuery({
    queryKey: ["admin-repairs"],
    queryFn: async () => {
      const res = await fetch("/api/repairs");
      return res.json();
    },
  });

  const returnsQuery = useQuery({
    queryKey: ["admin-returns"],
    queryFn: async () => {
      const res = await fetch("/api/returns");
      return res.json();
    },
  });

  const feedbackQuery = useQuery({
    queryKey: ["admin-feedback"],
    queryFn: async () => {
      const res = await fetch("/api/feedback");
      return res.json();
    },
  });

  const updateReturnMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "APPROVED" | "REJECTED" | "REFUNDED";
    }) => {
      const res = await fetch(`/api/returns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update return");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-returns"] });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      dispatch(
        pushNotification({ title: "Return request updated", variant: "success" })
      );
    },
  });

  const assignTechMutation = useMutation({
    mutationFn: async ({
      ticketId,
      technicianId,
      status,
    }: {
      ticketId: string;
      technicianId: string;
      status: string;
    }) => {
      const res = await fetch(`/api/repairs/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technicianId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign technician");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-repairs"] });
      dispatch(
        pushNotification({
          title: "Technician assigned",
          variant: "success",
        })
      );
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }
      setImageUrl(data.url);
      dispatch(
        pushNotification({
          title: "Image uploaded",
          message: "Product image attached and ready.",
          variant: "success",
        })
      );
    } catch (err) {
      dispatch(
        pushNotification({
          title: "Image upload failed",
          message: err instanceof Error ? err.message : "Could not upload image",
          variant: "error",
        })
      );
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const createProductMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          price: Number(price),
          stock: Number(stock),
          categoryId: categoryId || metaQuery.data?.categories?.[0]?.id,
          brandId: brandId || metaQuery.data?.brands?.[0]?.id,
          description,
          imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create product");
      return data;
    },
    onSuccess: () => {
      setName("");
      setPrice("");
      setDescription("");
      setImageUrl("");
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      dispatch(
        pushNotification({ title: "Product created", variant: "success" })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushNotification({
          title: "Error",
          message: err.message,
          variant: "error",
        })
      );
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      dispatch(pushNotification({ title: "Product removed", variant: "info" }));
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update order");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      dispatch(
        pushNotification({ title: "Order status updated", variant: "success" })
      );
    },
  });

  const products = productsQuery.data?.products ?? [];
  const orders = ordersQuery.data?.orders ?? [];
  const repairs = repairsQuery.data?.tickets ?? [];
  const technicians = repairsQuery.data?.technicians ?? [];
  const returns = returnsQuery.data?.returns ?? [];
  const feedbacks = feedbackQuery.data?.feedbacks ?? [];
  const categories = metaQuery.data?.categories ?? [];
  const brands = metaQuery.data?.brands ?? [];

  const lowStockProducts = products.filter(
    (p: { inventory: { quantity: number; lowStockAt: number } | null }) =>
      (p.inventory?.quantity ?? 0) <= (p.inventory?.lowStockAt ?? 5)
  );

  return (
    <div className="space-y-8">
      {/* Low stock alert */}
      {lowStockProducts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">
              Low Stock Alert ({lowStockProducts.length} product
              {lowStockProducts.length === 1 ? "" : "s"})
            </p>
            <p className="text-xs mt-0.5">
              {lowStockProducts
                .map(
                  (p: { name: string; inventory: { quantity: number } | null }) =>
                    `${p.name} (${p.inventory?.quantity ?? 0} left)`
                )
                .join(", ")}
            </p>
          </div>
        </div>
      )}

      {/* Add Product */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Plus className="h-5 w-5 text-indigo-600" />
          Add New Product
        </h2>
        <form
          onSubmit={(e) => createProductMutation.mutate(e)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            type="text"
            required
            placeholder="Product Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            min="1"
            placeholder="Price (₹)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            min="0"
            placeholder="Stock Quantity"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={categoryId || categories[0]?.id || ""}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {categories.map((c: { id: string; name: string }) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={brandId || brands[0]?.id || ""}
            onChange={(e) => setBrandId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {brands.map((b: { id: string; name: string }) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Product preview"
                  className="h-14 w-14 rounded-lg border border-slate-200 object-cover bg-white"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400">
                  <ImagePlus className="h-6 w-6" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Product / Laptop / PC Image
                </p>
                <p className="text-[11px] text-slate-500">
                  Upload JPG, PNG, WebP (max 4 MB) or paste an image URL
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                {uploadingImage ? "Uploading..." : "Upload Image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                placeholder="Or paste image URL (https://...)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 min-w-[200px] max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={createProductMutation.isPending || uploadingImage}
            className="sm:col-span-2 lg:col-span-3 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {createProductMutation.isPending ? "Adding..." : "Create Product"}
          </button>
        </form>
      </section>

      {/* Products List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Inventory ({products.length})
        </h2>
        <div className="divide-y divide-slate-100">
          {products.map(
            (p: {
              id: string;
              name: string;
              price: number;
              images: string[];
              category: { name: string };
              brand: { name: string };
              inventory: { quantity: number } | null;
            }) => (
              <div
                key={p.id}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3">
                  {p.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className="h-10 w-10 rounded-lg border border-slate-200 object-cover bg-slate-50"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                      <ImagePlus className="h-4 w-4" />
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.brand.name} &bull; {p.category.name} &bull; Stock:{" "}
                      {p.inventory?.quantity ?? 0}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-bold text-slate-900">
                    &#8377;{p.price.toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteProductMutation.mutate(p.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                    title="Soft delete product"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {/* Orders Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          All Customer Orders ({orders.length})
        </h2>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-500">No orders placed yet.</p>
        ) : (
          <div className="space-y-3">
            {orders.map(
              (o: {
                id: string;
                orderNumber: string;
                status: OrderStatus;
                total: number;
                customer: { name: string; email: string };
              }) => {
                const nextStatuses = VALID_ORDER_TRANSITIONS[o.status] ?? [];
                return (
                  <div
                    key={o.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900">
                        {o.orderNumber}{" "}
                        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-sans">
                          {o.status}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {o.customer.name} ({o.customer.email}) &bull; &#8377;
                        {o.total.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {nextStatuses.map((ns) => (
                        <button
                          key={ns}
                          type="button"
                          onClick={() =>
                            updateOrderMutation.mutate({ id: o.id, status: ns })
                          }
                          className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-600"
                        >
                          &rarr; {ns}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      {/* Repair Tickets Assignment */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Repair Tickets &amp; Technician Assignment ({repairs.length})
        </h2>
        {repairs.length === 0 ? (
          <p className="text-sm text-slate-500">No repair tickets yet.</p>
        ) : (
          <div className="space-y-3">
            {repairs.map(
              (t: {
                id: string;
                ticketNumber: string;
                status: string;
                deviceType: string;
                customer: { name: string };
                technicianId: string | null;
                technician: { name: string } | null;
              }) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {t.ticketNumber}{" "}
                      <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-sans text-indigo-700">
                        {t.status}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.deviceType} &bull; Customer: {t.customer.name} &bull;{" "}
                      Assigned: {t.technician?.name ?? "Unassigned"}
                    </p>
                  </div>
                  {technicians.length > 0 && (
                    <select
                      value={t.technicianId ?? ""}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        assignTechMutation.mutate({
                          ticketId: t.id,
                          technicianId: e.target.value,
                          status: t.status,
                        });
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="">Assign Technician...</option>
                      {technicians.map((tech: { id: string; name: string }) => (
                        <option key={tech.id} value={tech.id}>
                          {tech.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* Return & Refund Requests */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Return &amp; Refund Requests ({returns.length})
        </h2>
        {returns.length === 0 ? (
          <p className="text-sm text-slate-500">No return requests yet.</p>
        ) : (
          <div className="space-y-3">
            {returns.map(
              (r: {
                id: string;
                status: string;
                reason: string;
                customer: { name: string; email: string };
                order: { orderNumber: string; total: number };
              }) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {r.order.orderNumber}
                      <span className="ml-2 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-sans text-amber-700">
                        {r.status}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {r.customer.name} ({r.customer.email}) &bull; &#8377;
                      {r.order.total.toLocaleString("en-IN")}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Reason: {r.reason}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.status === "REQUESTED" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateReturnMutation.mutate({
                              id: r.id,
                              status: "APPROVED",
                            })
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateReturnMutation.mutate({
                              id: r.id,
                              status: "REJECTED",
                            })
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {r.status === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateReturnMutation.mutate({
                            id: r.id,
                            status: "REFUNDED",
                          })
                        }
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Mark Refunded
                      </button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* Customer Feedback */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Customer Feedback ({feedbacks.length})
        </h2>
        {feedbacks.length === 0 ? (
          <p className="text-sm text-slate-500">No feedback submitted yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {feedbacks.map(
              (fb: {
                id: string;
                rating: number;
                comment: string;
                createdAt: string;
                customer: { name: string };
                order?: { orderNumber: string } | null;
                repairTicket?: { ticketNumber: string } | null;
                product?: { name: string } | null;
              }) => (
                <div
                  key={fb.id}
                  className="rounded-xl border border-slate-200 p-4 text-sm space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {fb.customer.name}
                    </span>
                    <span className="text-xs font-bold text-amber-600">
                      {fb.rating} / 5 ★
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {fb.product?.name ||
                      (fb.order && `Order ${fb.order.orderNumber}`) ||
                      (fb.repairTicket && `Repair ${fb.repairTicket.ticketNumber}`) ||
                      "General"}
                  </p>
                  <p className="text-xs text-slate-700 pt-1">{fb.comment}</p>
                </div>
              )
            )}
          </div>
        )}
      </section>
    </div>
  );
}
