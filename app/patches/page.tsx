"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PATCHES } from "@/lib/store";
import PatchThumb from "@/components/PatchThumb";

export default function PatchLibraryPage() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return PATCHES.patches.filter(
      (p) =>
        (category === "All" || p.category === category) &&
        (!needle ||
          p.name.toLowerCase().includes(needle) ||
          p.colors.some((c) => c.toLowerCase().includes(needle)))
    );
  }, [q, category]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <Link href="/" className="text-sm text-gray-500 hover:underline">← Back</Link>
      <h1 className="mb-1 mt-4 text-2xl font-bold">Patch library</h1>
      <p className="mb-6 text-sm text-gray-500">
        {PATCHES.patches.length} patches. Sizes are physical inches and never scale with jacket size.
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        <input className="field max-w-xs" placeholder="Search" value={q}
          onChange={(e) => setQ(e.target.value)} />
        <select className="field max-w-xs" value={category}
          onChange={(e) => setCategory(e.target.value)}>
          <option>All</option>
          {PATCHES.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {results.map((p) => (
          <div key={p.id} className="panel flex flex-col items-center gap-1.5 p-3">
            <PatchThumb patch={p} px={70} />
            <div className="text-center text-xs font-semibold leading-tight">{p.name}</div>
            <div className="text-[10px] text-gray-500">{p.category}</div>
            <div className="text-[10px] text-gray-400">{p.widthIn}&quot; × {p.heightIn}&quot;</div>
            {p.licensed && (
              <div className="chip border-amber-200 bg-amber-50 text-[9px] text-amber-800">
                Licensed IP
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
