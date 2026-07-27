"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SIZES, newDesign, saveDesign } from "@/lib/store";
import { sanitizeName } from "@/lib/layout";

export default function NewPreview() {
  const router = useRouter();
  const [form, setForm] = useState({
    orderId: "",
    customerName: "",
    childName: "",
    age: "",
    jacketSize: 5,
    displayName: "",
    notes: "",
  });

  const set = (k: keyof typeof form, v: string | number) =>
    setForm((f) => ({ ...f, [k]: v }));

  const create = () => {
    const design = newDesign({
      ...form,
      displayName: sanitizeName(form.displayName || form.childName),
    });
    saveDesign(design);
    router.push(`/editor/${design.id}`);
  };

  const size = SIZES.sizes.find((s) => s.size === form.jacketSize)!;

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="text-sm text-gray-500 hover:underline">← Back</Link>
      <h1 className="mb-1 mt-4 text-2xl font-bold">New preview</h1>
      <p className="mb-8 text-sm text-gray-500">
        You can change any of this later inside the editor.
      </p>

      <div className="panel space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Order ID</label>
            <input className="field" placeholder="PM-1042" value={form.orderId}
              onChange={(e) => set("orderId", e.target.value)} />
          </div>
          <div>
            <label className="label">Customer name</label>
            <input className="field" value={form.customerName}
              onChange={(e) => set("customerName", e.target.value)} />
          </div>
          <div>
            <label className="label">Child name</label>
            <input className="field" value={form.childName}
              onChange={(e) => set("childName", e.target.value)} />
          </div>
          <div>
            <label className="label">Age</label>
            <input className="field" placeholder="5" value={form.age}
              onChange={(e) => set("age", e.target.value)} />
          </div>
        </div>

        <div>
          <label className="label">Name on jacket</label>
          <input className="field uppercase tracking-widest" placeholder="Defaults to child name"
            value={form.displayName}
            onChange={(e) => set("displayName", sanitizeName(e.target.value))} />
        </div>

        <div>
          <label className="label">Jacket size</label>
          <div className="grid grid-cols-7 gap-1.5">
            {SIZES.sizes.map((s) => (
              <button key={s.size} onClick={() => set("jacketSize", s.size)}
                className={`rounded-lg border py-2 text-sm font-semibold transition ${
                  form.jacketSize === s.size
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white hover:border-gray-400"
                }`}>
                {s.size}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Size {size.size} · {size.years} · chest {size.garment.chestCircumferenceIn}&quot; ·
            printable area {size.printArea.widthIn}&quot; × {size.printArea.heightIn}&quot; ·
            roughly {size.typicalMaxLetters} letters
          </p>
        </div>

        <div>
          <label className="label">Notes</label>
          <textarea className="field h-24 resize-none" value={form.notes}
            onChange={(e) => set("notes", e.target.value)} />
        </div>

        <button className="btn-primary w-full" onClick={create}>Open editor</button>
      </div>
    </div>
  );
}
