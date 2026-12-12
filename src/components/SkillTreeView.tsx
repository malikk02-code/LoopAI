import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Sparkles,
} from "lucide-react";
import type { LearnLoopState } from "../types/learnloop";
import { getShortNodeBadge } from "../lib/ideaLabels";
import { LinkedText } from "./LinkedText";

interface SkillTreeViewProps {
  state: LearnLoopState;
  isGeneratingMission: boolean;
  isUpdatingGoal: boolean;
  onUpdateGoal: (newGoal: string) => Promise<boolean>;
  onToggleStep: (stepId: string) => void;
  onCompleteMission: () => void;
  onGenerateNewMission: () => Promise<void>;
  onNavigateToIdeas: (id: string) => void;
}

export function SkillTreeView({
  state,
  isGeneratingMission,
  isUpdatingGoal,
  onUpdateGoal,
  onToggleStep,
  onCompleteMission,
  onGenerateNewMission,
  onNavigateToIdeas,
}: SkillTreeViewProps) {
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(state.goal);

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalDraft.trim()) return;
    const ok = await onUpdateGoal(goalDraft);
    if (ok) setIsEditingGoal(false);
  };

  const { activeMission, skillTree } = state;
  const completedSteps = activeMission.steps.filter((s) => s.done).length;
  const totalSteps = activeMission.steps.length;
  const allStepsDone = totalSteps > 0 && completedSteps === totalSteps;

  return (
    <div className="space-y-6">
      {/* Top Focus: Active Micro-Mission Card */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <span className="font-semibold text-indigo-600">Misi Kecil Aktif</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-700">
              {activeMission.durationMinutes} menit
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeMission.concept}</span>
            {activeMission.sourceQuestionId && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigateToIdeas(activeMission.sourceQuestionId!)}
                  className="font-medium text-indigo-600 hover:underline"
                >
                  Dari {getShortNodeBadge(activeMission.sourceQuestionId)}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isGeneratingMission}
            onClick={onGenerateNewMission}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isGeneratingMission ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Menyiapkan...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Buat Misi Baru
              </>
            )}
          </button>
        </div>

        <h1 className="mt-2.5 text-lg font-semibold text-slate-900 [text-wrap:balance]">
          {activeMission.title}
        </h1>

        {activeMission.supportiveNote && (
          <p className="mt-1.5 text-xs italic text-slate-500">
            &ldquo;{activeMission.supportiveNote}&rdquo;
          </p>
        )}

        <div className="mt-4 space-y-2">
          {activeMission.steps.map((step) => (
            <button
              key={step.id}
              type="button"
              disabled={activeMission.completed}
              onClick={() => onToggleStep(step.id)}
              className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                step.done
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <span
                className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                  step.done
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white"
                }`}
              >
                {step.done && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              <span
                className={`text-sm leading-relaxed ${
                  step.done ? "text-emerald-800/75 line-through" : "text-slate-800"
                }`}
              >
                <LinkedText
                  text={step.text}
                  statements={state.statements}
                  questions={state.questions}
                  onLinkClick={onNavigateToIdeas}
                />
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {completedSteps}/{totalSteps} langkah dicentang
          </span>

          {activeMission.completed ? (
            <div className="flex items-center gap-3 text-xs text-emerald-700">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Misi selesai
              </span>
              <button
                type="button"
                disabled={isGeneratingMission}
                onClick={onGenerateNewMission}
                className="font-medium text-indigo-600 hover:underline"
              >
                Misi berikutnya →
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!allStepsDone}
              onClick={onCompleteMission}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                allStepsDone
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Selesaikan Misi
            </button>
          )}
        </div>
      </section>

      {/* Bottom: Compact Skill Tree Progression (Level 0 - 3) */}
      <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Tahapan Belajar · {state.goal}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(state.goal);
                  setIsEditingGoal((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Pencil className="h-3 w-3" />
                Ubah Tujuan
              </button>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {state.completedMissionCount} misi selesai
            </span>
          </div>

          {isEditingGoal && (
            <form onSubmit={handleGoalSubmit} className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                disabled={isUpdatingGoal}
                placeholder="Masukkan tujuan baru... AI akan membuat tahapan & misi kecilnya"
                className="h-9 min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white"
                autoFocus
              />
              <button
                type="submit"
                disabled={isUpdatingGoal || !goalDraft.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
              >
                {isUpdatingGoal ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menyusun...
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
        </div>

        <ol className="divide-y divide-slate-200/80">
          {skillTree.map((node) => {
            const percent = Math.min(
              100,
              Math.round((node.missionsCompleted / node.missionsRequired) * 100)
            );
            const isCompleted = node.status === "completed";
            const isActive = node.status === "active";
            const isLocked = node.status === "locked";

            return (
              <li
                key={node.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 ${
                  isActive ? "bg-indigo-50/45" : isLocked ? "opacity-55" : ""
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold ${
                      isCompleted
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : isActive
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : isLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      `${node.level}`
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        Tahap {node.level}: {node.title}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span
                        className={
                          isCompleted
                            ? "font-medium text-emerald-700"
                            : isActive
                            ? "font-medium text-indigo-600"
                            : "text-slate-500"
                        }
                      >
                        {isCompleted ? "Selesai" : isActive ? "Berjalan" : "Terkunci"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {node.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex w-32 shrink-0 items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted ? "bg-emerald-500" : "bg-indigo-600"
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {node.missionsCompleted}/{node.missionsRequired}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
