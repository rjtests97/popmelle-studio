"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteDesign,
  duplicateDesign,
  getSize,
  listDesigns,
  patchUsage,
} from "@/lib/store";
import type { Design } from "@/lib/types";

const STATUS_STYLE: Record<string, string> = {
  Draft: "bg-gray-100 text-gray-700",
  Sent: "bg-blue-100 text-blue-800",
  Approved: "bg-green-100 text-green-800",
  "Changes Requested": "bg-amber-100 text-amber-900",
  Production: "bg-purple-100 text-purple-800",
};

export default function Dashboard() {
  const router = useRouter();
  const [designs, setDesigns] = useState<Design[]>([]);
  const [usage, setUsage] = useState<{ name: string; count: number }[]>([]);

  const refresh = () => {
    setDesigns(listDesigns());
    setUsage(patchUsage().slice(0, 8).map((u) => ({ name: u.patch.name, count: u.count })));
  };

  useEffect(refresh, []);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-black tracking-tight">Popmelle</h1>
          <p className="mt-1 text-sm text-gray-500">Jacket Preview Studio</p>
        </div>
        <div className="flex gap-2">
          <Link href="/patches" className="btn-ghost">Patch library</Link>
          <Link href="/new" className="btn-primary">New preview</Link>
        </div>
      </header>

      <section className="mb-10">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          Recent previews
        </h2>

        {designs.length === 0 ? (
          <div className="panel p-10 text-center">
            <p className="text-sm text-gray-500">No previews yet.</p>
            <Link href="/new" className="btn-primary mt-4">Create the first one</Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((d) => {
              const size = getSize(d.jacketSize);
              return (
                <div key={d.id} className="panel flex flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">
                        {d.displayName || d.childName || "Untitled"}
                      </div>
                      <div className="truncate text-xs text-gray-500">
                        {d.orderId || "No order ID"} · {d.customerName || "—"}
                      </div>
                    </div>
                    <span className={`chip shrink-0 border-0 ${STATUS_STYLE[d.status]}`}>
                      {d.status}
                    </span>
                  </div>

                  <div className="text-xs text-gray-500">
                    Size {size.size} ({size.years}) · {d.elements.filter((e) => e.kind === "patch").length} patches
                  </div>

                  <div className="mt-auto flex gap-1.5 pt-2">
                    <button className="btn-primary btn-sm flex-1"
                      onClick={() => router.push(`/editor/${d.id}`)}>Open</button>
                    <button className="btn-ghost btn-sm" title="Duplicate for a sibling or repeat order"
                      onClick={() => { duplicateDesign(d.id); refresh(); }}>Duplicate</button>
                    <button className="btn-ghost btn-sm text-red-600"
                      onClick={() => {
                        if (confirm(`Delete preview for ${d.displayName || "this order"}?`)) {
                          deleteDesign(d.id);
                          refresh();
                        }
                      }}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {usage.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
            Most used patches
          </h2>
          <div className="panel flex flex-wrap gap-2 p-4">
            {usage.map((u) => (
              <span key={u.name} className="chip bg-white">
                {u.name} <span className="ml-1 font-bold">{u.count}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      <footer className="mt-12 border-t border-line pt-6 text-xs leading-relaxed text-gray-400">
        Previews are stored in this browser only. Export before clearing site data.
      </footer>
    </div>
  );
}
