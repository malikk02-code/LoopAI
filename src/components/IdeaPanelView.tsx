import { useEffect } from "react";
import { CheckCircle2, Link2, Loader2, Sparkles } from "lucide-react";
import type {
  LearnLoopState,
  MarkdownDocument,
  QuestionNode,
  StatementNode,
} from "../types/learnloop";
import { questionToMarkdown, statementToMarkdown } from "../lib/markdown";
import { getShortNodeBadge, resolveIdeaLabel } from "../lib/ideaLabels";
import { LinkedText } from "./LinkedText";
import { IdeaGraph } from "./IdeaGraph";

interface IdeaPanelViewProps {
  state: LearnLoopState;
  highlightedId: string | null;
  convertingQuestionId: string | null;
  onHighlightId: (id: string | null) => void;
  onConvertQuestionToMission: (question: QuestionNode) => Promise<void>;
  onToggleQuestionStatus: (questionId: string) => void;
  onPreviewMarkdown: (doc: MarkdownDocument) => void;
}

export function IdeaPanelView({
  state,
  highlightedId,
  convertingQuestionId,
  onHighlightId,
  onConvertQuestionToMission,
  onToggleQuestionStatus,
  onPreviewMarkdown,
}: IdeaPanelViewProps) {
  useEffect(() => {
    if (!highlightedId) return;
    const el = document.getElementById(`idea-card-${highlightedId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedId]);

  return (
    <div className="space-y-5">
      <IdeaGraph
        statements={state.statements}
        questions={state.questions}
        highlightedId={highlightedId}
        onSelectNode={onHighlightId}
      />

      <div className="grid gap-5 md:grid-cols-2 items-start">
        {/* Statements Column */}
        <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Pernyataan ({state.statements.length})
            </h2>
            <span className="text-[11px] text-slate-400">Catatan & Pemahaman</span>
          </div>

          <div className="divide-y divide-slate-200/80">
            {state.statements.map((stmt: StatementNode) => {
              const isHighlighted = highlightedId === stmt.id;
              return (
                <article
                  key={stmt.id}
                  id={`idea-card-${stmt.id}`}
                  className={`px-4 py-3.5 transition-colors ${
                    isHighlighted
                      ? "bg-emerald-50/75 ring-1 ring-inset ring-emerald-500/45"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-emerald-700">
                        {getShortNodeBadge(stmt.id)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="capitalize text-slate-500">{stmt.category}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPreviewMarkdown(statementToMarkdown(stmt))}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                    >
                      Lihat Catatan
                    </button>
                  </div>

                  <h3 className="mt-1.5 text-sm font-medium text-slate-900">
                    {stmt.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    <LinkedText
                      text={stmt.content}
                      statements={state.statements}
                      questions={state.questions}
                      onLinkClick={onHighlightId}
                    />
                  </p>

                  {stmt.links.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {stmt.links.map((linkId) => (
                        <button
                          key={linkId}
                          type="button"
                          onClick={() => onHighlightId(linkId)}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/80 px-2 py-0.5 text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-100"
                        >
                          <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {resolveIdeaLabel(linkId, state.statements, state.questions, 28)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Questions Column */}
        <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Pertanyaan ({state.questions.length})
            </h2>
            <span className="text-[11px] text-slate-400">Ingin Dicari Tahu</span>
          </div>

          <div className="divide-y divide-slate-200/80">
            {state.questions.map((q: QuestionNode) => {
              const isHighlighted = highlightedId === q.id;
              const isConverting = convertingQuestionId === q.id;

              return (
                <article
                  key={q.id}
                  id={`idea-card-${q.id}`}
                  className={`px-4 py-3.5 transition-colors ${
                    isHighlighted
                      ? "bg-indigo-50/75 ring-1 ring-inset ring-indigo-500/45"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-indigo-700">
                        {getShortNodeBadge(q.id)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onToggleQuestionStatus(q.id)}
                        className={`inline-flex items-center gap-1 font-medium ${
                          q.status === "Terbuka"
                            ? "text-amber-600 hover:text-amber-700"
                            : "text-emerald-700 hover:text-emerald-800"
                        }`}
                        title="Ubah status Terbuka / Terjawab"
                      >
                        {q.status === "Terjawab" && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {q.status}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPreviewMarkdown(questionToMarkdown(q))}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                    >
                      Lihat Catatan
                    </button>
                  </div>

                  <h3 className="mt-1.5 text-sm font-medium text-slate-900">
                    {q.question}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    <LinkedText
                      text={q.context}
                      statements={state.statements}
                      questions={state.questions}
                      onLinkClick={onHighlightId}
                    />
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {q.links.map((linkId) => (
                        <button
                          key={linkId}
                          type="button"
                          onClick={() => onHighlightId(linkId)}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/80 px-2 py-0.5 text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-100"
                        >
                          <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {resolveIdeaLabel(linkId, state.statements, state.questions, 28)}
                          </span>
                        </button>
                      ))}
                    </div>

                    {q.status === "Terbuka" && (
                      <button
                        type="button"
                        disabled={convertingQuestionId !== null}
                        onClick={() => onConvertQuestionToMission(q)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        {isConverting ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Mengubah...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" />
                            Ubah Jadi Misi 5 Menit
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
