"use client";

import { useMemo, useState } from "react";
import type { Patch, PatchBook } from "@/lib/types";
import PatchThumb from "./PatchThumb";

interface Props {
  book: PatchBook;
  onAdd: (patch: Patch) => void;
}

export default function PatchLibrary({ book, onAdd }: Props) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [color, setColor] = useState("All");

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return book.patches.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (color !== "All" && !p.colors.includes(color)) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle) ||
        p.colors.some((c) => c.toLowerCase().includes(needle))
      );
    });
  }, [book.patches, q, category, color]);

  return (
    <div className="flex h-full flex-col gap-3">
      <input
        className="field"
        placeholder="Search patches — try “heart”"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option>All</option>
          {book.categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="field" value={color} onChange={(e) => setColor(e.target.value)}>
          <option>All</option>
          {book.colorFilters.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="text-xs text-gray-500">{results.length} patches</div>

      <div className="scroll-thin -mr-1 grid flex-1 grid-cols-3 gap-2 overflow-y-auto pr-1">
        {results.map((p) => (
          <button
            key={p.id}
            onClick={() => onAdd(p)}
            title={`${p.name} — ${p.widthIn}" × ${p.heightIn}"`}
            className="group relative flex flex-col items-center gap-1 rounded-lg border border-line bg-white p-2 hover:border-ink"
          >
            <PatchThumb patch={p} px={54} />
            <span className="line-clamp-2 text-center text-[10px] leading-tight text-gray-600">
              {p.name}
            </span>
            <span className="text-[9px] text-gray-400">
              {p.widthIn}&quot;×{p.heightIn}&quot;
            </span>
            {p.licensed && (
              <span
                className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-400"
                title="Licensed third-party artwork"
              />
            )}
          </button>
        ))}
        {results.length === 0 && (
          <p className="col-span-3 py-8 text-center text-xs text-gray-400">
            Nothing matches that search.
          </p>
        )}
      </div>
    </div>
  );
}
