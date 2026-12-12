import React, { useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileDown,
  Flame,
  HeartHandshake,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AchievementCategory,
  AchievementEntry,
  CheckpointSession,
  LearnLoopState,
  MarkdownDocument,
} from "../types/learnloop";
import {
  achievementToMarkdown,
  sessionCheckpointToMarkdown,
} from "../lib/markdown";
import { resolveIdeaLabel } from "../lib/ideaLabels";

interface CheckpointViewProps {
  state: LearnLoopState;
  isProcessing: boolean;
  isUpdatingGoal: boolean;
  onUpdateGoal: (newGoal: string) => Promise<boolean>;
  onProcessWithAI: (params: {
    session: CheckpointSession;
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => Promise<boolean>;
  onNotYet: (session: CheckpointSession) => Promise<void>;
  onPreviewMarkdown: (doc: MarkdownDocument) => void;
  onNavigateToMissions: () => void;
  onNavigateToIdeas: (highlightId?: string) => void;
}

const SESSIONS: { id: CheckpointSession; label: string; time: string }[] = [
  { id: "pagi", label: "Pagi", time: "06.00–12.00" },
  { id: "siang", label: "Siang/Sore", time: "13.00–18.00" },
  { id: "malam", label: "Malam", time: "19.00–24.00" },
];

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  belajar: "Belajar",
  kesehatan: "Kesehatan",
  kebiasaan: "Kebiasaan",
  proyek: "Proyek",
  sosial: "Sosial",
  lainnya: "Lainnya",
};

const CATEGORY_ACCENT: Record<AchievementCategory, string> = {
  belajar: "text-indigo-600",
  kesehatan: "text-emerald-600",
  kebiasaan: "text-amber-600",
  proyek: "text-sky-600",
  sosial: "text-rose-600",
  lainnya: "text-slate-600",
};

export function CheckpointView({
  state,
  isProcessing,
  isUpdatingGoal,
  onUpdateGoal,
  onProcessWithAI,
  onNotYet,
  onPreviewMarkdown,
  onNavigateToMissions,
  onNavigateToIdeas,
}: CheckpointViewProps) {
  const [activeSession, setActiveSession] = useState<CheckpointSession>("pagi");
  const [reflectionText, setReflectionText] = useState("");
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(state.goal);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sessionEntries = state.achievements.filter(
    (entry) => entry.session === activeSession
  );
  const currentSessionMeta = SESSIONS.find((s) => s.id === activeSession)!;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("File harus berupa gambar (PNG, JPG, atau WEBP).");
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setUploadError("Ukuran gambar maksimal 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const [meta, base64] = result.split(",");
      const mimeMatch = meta?.match(/data:(.*?);base64/);
      setImagePreview(result);
      setImageMimeType(mimeMatch?.[1] || file.type || "image/jpeg");
      setImageBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    setImageBase64(undefined);
    setImageMimeType(undefined);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflectionText.trim() && !imageBase64) return;
    const ok = await onProcessWithAI({
      session: activeSession,
      text: reflectionText,
      imageBase64,
      imageMimeType,
    });
    if (ok) {
      setReflectionText("");
      clearImage();
    }
  };

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalDraft.trim()) return;
    const ok = await onUpdateGoal(goalDraft);
    if (ok) setIsEditingGoal(false);
  };

  const doneSteps = state.activeMission.steps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      {/* Compact Header Strip: Goal, Identity & Streak */}
      <section className="space-y-3 pb-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-indigo-600">{state.goal}</span>
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(state.goal);
                  setIsEditingGoal((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition-colors hover:text-slate-900"
              >
                <Pencil className="h-3 w-3" />
                Ubah Tujuan
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="italic">Kamu bisa meminjam pengetahuan dari orang mati.</span>
            </div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
              &ldquo;{state.identity}&rdquo;
            </h1>
          </div>

          <div className="flex items-center gap-2 text-sm shrink-0">
            <Flame className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span className="font-mono font-semibold tabular-nums text-emerald-700">
              {state.streak} hari
            </span>
            <span className="text-xs text-slate-500">beruntun</span>
          </div>
        </div>

        {isEditingGoal && (
          <form
            onSubmit={handleGoalSubmit}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-white p-3 shadow-xs"
          >
            <input
              type="text"
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              disabled={isUpdatingGoal}
              placeholder="Masukkan tujuanmu... misal: Rutin olahraga pagi, Belajar Bahasa Inggris, atau Menulis buku"
              className="h-9 min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white"
              autoFocus
            />
            <button
              type="submit"
              disabled={isUpdatingGoal || !goalDraft.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
            >
              {isUpdatingGoal ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menyusun Misi AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Buat Misi AI
                </>
              )}
            </button>
            <button
              type="button"
              disabled={isUpdatingGoal}
              onClick={() => setIsEditingGoal(false)}
              className="h-9 rounded-lg px-2.5 text-xs text-slate-500 hover:text-slate-900"
            >
              Batal
            </button>
          </form>
        )}
      </section>

      {/* Main Focal Card: Smart Checkpoint */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Sesi Checkpoint Harian"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
          >
            {SESSIONS.map((session) => {
              const count = state.achievements.filter(
                (a) => a.session === session.id
              ).length;
              const isSelected = activeSession === session.id;
              return (
                <button
                  key={session.id}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => setActiveSession(session.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                      : "text-slate-500 hover:text-slate-900 border border-transparent"
                  }`}
                >
                  <span>{session.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-xs tabular-nums text-slate-500">
            {currentSessionMeta.time}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="checkpoint-reflection"
              className="block text-sm font-medium text-slate-900"
            >
              Sejak terakhir kali, apa satu hal yang membuat kamu sedikit lebih baik dari sebelumnya?
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              AI akan merapikan ceritamu menjadi daftar pencapaian, catatan ide yang saling terhubung, dan langkah kecil berikutnya.
            </p>
          </div>

          <textarea
            id="checkpoint-reflection"
            rows={3}
            value={reflectionText}
            onChange={(e) => setReflectionText(e.target.value)}
            disabled={isProcessing}
            placeholder="Ceritakan santai saja... misal: 'Hari ini sempat membaca 2 halaman buku, merapikan meja, dan minum air putih.'"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-indigo-500 focus:bg-white disabled:opacity-60"
          />

          {uploadError && (
            <p className="text-xs text-rose-600" role="alert">
              {uploadError}
            </p>
          )}

          {imagePreview && (
            <div className="inline-flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <img
                src={imagePreview}
                alt="Lampiran foto catatan atau layar kerja"
                className="max-h-28 rounded object-contain"
              />
              <button
                type="button"
                onClick={clearImage}
                className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label="Hapus foto"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
              >
                <ImagePlus className="h-3.5 w-3.5 text-indigo-600" />
                Upload Foto
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onNotYet(activeSession)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                <HeartHandshake className="h-3.5 w-3.5 text-emerald-600" />
                Belum ada
              </button>
            </div>

            <button
              type="submit"
              disabled={isProcessing || (!reflectionText.trim() && !imageBase64)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Memproses AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Proses dengan AI
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Slim Active Micro-Mission Callout Bar */}
      <button
        type="button"
        onClick={onNavigateToMissions}
        className="flex w-full items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-white px-5 py-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-indigo-600">Misi Kecil Aktif</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-700">
              {state.activeMission.durationMinutes} menit
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500">
              {doneSteps}/{state.activeMission.steps.length} langkah
            </span>
          </div>
          <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
            {state.activeMission.title}
          </p>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 whitespace-nowrap shrink-0">
          Kerjakan
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Clean Minimalist Achievements List for Selected Session */}
      <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Pencapaian {currentSessionMeta.label} ({sessionEntries.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              onPreviewMarkdown(
                sessionCheckpointToMarkdown(
                  activeSession,
                  sessionEntries,
                  state.lastActiveDate
                )
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-indigo-600 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" />
            Simpan Catatan
          </button>
        </div>

        {sessionEntries.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            Belum ada catatan di sesi {currentSessionMeta.label}. Tulis refleksi di atas atau klik{" "}
            <strong className="font-medium text-slate-800">Belum ada</strong> untuk misi 2 menit.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200/80">
            {sessionEntries.map((entry: AchievementEntry) => (
              <li key={entry.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-medium text-slate-900">{entry.title}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className={`font-medium ${CATEGORY_ACCENT[entry.category]}`}>
                          {CATEGORY_LABELS[entry.category]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {entry.description}
                      </p>
                      {entry.linkedIds.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {entry.linkedIds.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onNavigateToIdeas(id)}
                              className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/80 px-2 py-0.5 text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-100"
                            >
                              <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                {resolveIdeaLabel(id, state.statements, state.questions, 32)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPreviewMarkdown(achievementToMarkdown(entry))}
                    className="text-[11px] font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    Catatan
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
