// ---------------------------------------------------------------------------
// Persistence.
//
// Vercel's serverless filesystem is read-only, so "local JSON storage" is
// implemented as localStorage in the browser. Everything is namespaced under
// one key and serialises to exactly the same JSON shape a database row would,
// so swapping in Supabase later means replacing the five functions at the
// bottom of this file and nothing else.
// ---------------------------------------------------------------------------

import sizeBook from "@/data/jacket-sizes.json";
import letterBook from "@/data/letters.json";
import patchBook from "@/data/patches.json";
import type {
  Design,
  JacketSize,
  LetterBook,
  Patch,
  PatchBook,
  SizeBook,
} from "./types";
import { uid } from "./layout";

export const SIZES = sizeBook as unknown as SizeBook;
export const LETTERS = letterBook as unknown as LetterBook;
export const PATCHES = patchBook as unknown as PatchBook;

export const PATCH_MAP: Map<string, Patch> = new Map(
  PATCHES.patches.map((p) => [p.id, p])
);

export function getSize(n: number): JacketSize {
  return SIZES.sizes.find((s) => s.size === n) ?? SIZES.sizes[4];
}

const KEY = "popmelle.designs.v1";

function read(): Design[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Design[]) : [];
  } catch {
    return [];
  }
}

function write(designs: Design[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(designs));
}

export function listDesigns(): Design[] {
  return read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getDesign(id: string): Design | null {
  return read().find((d) => d.id === id) ?? null;
}

export function saveDesign(design: Design): Design {
  const next = { ...design, updatedAt: new Date().toISOString() };
  const all = read();
  const i = all.findIndex((d) => d.id === next.id);
  if (i >= 0) all[i] = next;
  else all.push(next);
  write(all);
  return next;
}

export function deleteDesign(id: string) {
  write(read().filter((d) => d.id !== id));
}

export function duplicateDesign(id: string): Design | null {
  const src = getDesign(id);
  if (!src) return null;
  const now = new Date().toISOString();
  const copy: Design = {
    ...src,
    id: uid("dsn"),
    orderId: `${src.orderId}-COPY`,
    status: "Draft",
    elements: src.elements.map((e) => ({ ...e, id: uid("el") })),
    createdAt: now,
    updatedAt: now,
  };
  return saveDesign(copy);
}

export function newDesign(partial: Partial<Design> = {}): Design {
  const now = new Date().toISOString();
  return {
    id: uid("dsn"),
    orderId: "",
    customerName: "",
    childName: "",
    age: "",
    jacketSize: 5,
    jacketColor: "denim-blue",
    notes: "",
    status: "Draft",
    displayName: "",
    nameColors: {},
    defaultLetterColor: "white",
    showCrown: false,
    crownPatchId: "pink-crown",
    elements: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

/** Patch usage counts across every saved design — drives the analytics panel. */
export function patchUsage(): { patch: Patch; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of read()) {
    for (const el of d.elements) {
      if (el.kind !== "patch") continue;
      counts.set(el.refId, (counts.get(el.refId) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([id, count]) => ({ patch: PATCH_MAP.get(id)!, count }))
    .filter((r) => r.patch)
    .sort((a, b) => b.count - a.count);
}
