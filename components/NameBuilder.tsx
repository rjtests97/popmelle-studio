"use client";

import type { Design, FitReport, JacketSize, LetterBook } from "@/lib/types";
import { LETTER_HEX } from "@/lib/render";
import { sanitizeName } from "@/lib/layout";

interface Props {
  design: Design;
  size: JacketSize;
  letters: LetterBook;
  report: FitReport | null;
  onChange: (patch: Partial<Design>) => void;
}

export default function NameBuilder({ design, size, letters, report, onChange }: Props) {
  const chars = sanitizeName(design.displayName).split("").filter((c) => c !== " ");
  const colors = letters.colors.filter((c) => c.inStock);

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Name on jacket</label>
        <input
          className="field uppercase tracking-widest font-semibold"
          value={design.displayName}
          placeholder="MANSVI"
          onChange={(e) => onChange({ displayName: sanitizeName(e.target.value) })}
        />
        <p className="mt-1.5 text-xs text-gray-500">
          Size {size.size} fits about {size.typicalMaxLetters} letters across{" "}
          {size.printArea.widthIn.toFixed(1)}&quot;.
        </p>
      </div>

      <div>
        <label className="label">Default letter colour</label>
        <div className="flex flex-wrap gap-1.5">
          {colors.map((c) => (
            <button
              key={c.id}
              title={c.label}
              onClick={() => onChange({ defaultLetterColor: c.id, nameColors: {} })}
              className={`h-8 w-8 rounded-full border-2 transition ${
                design.defaultLetterColor === c.id
                  ? "border-ink scale-110"
                  : "border-line hover:border-gray-400"
              }`}
              style={{ background: LETTER_HEX[c.id] }}
            />
          ))}
        </div>
      </div>

      {chars.length > 0 && (
        <div>
          <label className="label">Per-letter colour</label>
          <div className="flex flex-wrap gap-2">
            {chars.map((ch, i) => {
              const current = design.nameColors[i] ?? design.defaultLetterColor;
              return (
                <div key={`${ch}-${i}`} className="text-center">
                  <div
                    className="mb-1 flex h-9 w-9 items-center justify-center rounded-md border border-line text-sm font-black"
                    style={{ background: LETTER_HEX[current], color: "#3a3a3a" }}
                  >
                    {ch}
                  </div>
                  <select
                    className="w-9 rounded border border-line bg-white text-[10px]"
                    value={current}
                    onChange={(e) =>
                      onChange({ nameColors: { ...design.nameColors, [i]: e.target.value } })
                    }
                  >
                    {colors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <label className="flex items-center gap-2.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={design.showCrown}
          onChange={(e) => onChange({ showCrown: e.target.checked })}
          className="h-4 w-4 accent-brand"
        />
        Show crown above name
      </label>

      {report && (
        <div
          className={`rounded-lg border p-3 text-xs leading-relaxed ${
            report.fits
              ? "border-line bg-white text-gray-600"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <div className="mb-1 font-semibold">
            {report.fits ? "Fits" : "Does not fit"} — {report.naturalWidthIn.toFixed(2)}&quot; of{" "}
            {report.availableWidthIn.toFixed(2)}&quot; available
          </div>
          {report.warnings.length === 0 ? (
            <div>Name is centred inside the printable area.</div>
          ) : (
            <ul className="list-disc space-y-1 pl-4">
              {report.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
