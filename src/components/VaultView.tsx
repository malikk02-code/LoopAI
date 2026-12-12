import { useMemo, useState } from "react";
import { Download, Eye, FileText, Search } from "lucide-react";
import type { LearnLoopState, MarkdownDocument } from "../types/learnloop";
import {
  buildAllMarkdownDocuments,
  downloadMarkdownFile,
} from "../lib/markdown";

interface VaultViewProps {
  state: LearnLoopState;
  onPreviewMarkdown: (doc: MarkdownDocument) => void;
}

type FilterType = "semua" | MarkdownDocument["type"];

const FILTER_OPTIONS: { id: FilterType; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "checkpoint", label: "Sesi Harian" },
  { id: "pencapaian", label: "Pencapaian" },
  { id: "pernyataan", label: "Pernyataan" },
  { id: "pertanyaan", label: "Pertanyaan" },
];

const TYPE_LABELS: Record<MarkdownDocument["type"], string> = {
  checkpoint: "Sesi Harian",
  pencapaian: "Pencapaian",
  pernyataan: "Pernyataan",
  pertanyaan: "Pertanyaan",
};

export function VaultView({ state, onPreviewMarkdown }: VaultViewProps) {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("semua");

  const docs = useMemo(() => buildAllMarkdownDocuments(state), [state]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((doc) => {
      const matchesType = filterType === "semua" || doc.type === filterType;
      const matchesQuery =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.filename.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [docs, filterType, query]);

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan kamu..."
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter tipe catatan"
          className="inline-flex flex-wrap items-center gap-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filterType === opt.id;
            return (
              <button
                key={opt.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-slate-500">
          Tidak ada catatan yang cocok.
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/80">
          {filteredDocs.map((doc) => (
            <li
              key={`${doc.type}-${doc.id}`}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <FileText
                  className="h-4 w-4 shrink-0 text-indigo-600"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {doc.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {TYPE_LABELS[doc.type]} · {doc.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPreviewMarkdown(doc)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5 text-indigo-600" />
                  Lihat
                </button>
                <button
                  type="button"
                  onClick={() => downloadMarkdownFile(doc)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-medium text-white hover:bg-indigo-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
