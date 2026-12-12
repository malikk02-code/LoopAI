/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AchievementCategory,
  CheckpointSession,
  LearnLoopState,
  MarkdownDocument,
  QuestionNode,
  StatementNode,
} from "./types/learnloop";
import { STORAGE_KEY, createDemoState, getTodayISO } from "./lib/demoData";
import { CheckpointView } from "./components/CheckpointView";
import { SkillTreeView } from "./components/SkillTreeView";
import { IdeaPanelView } from "./components/IdeaPanelView";
import { VaultView } from "./components/VaultView";
import { MarkdownModal } from "./components/MarkdownModal";

type NavTab = "beranda" | "skill" | "ide" | "vault";

const VALID_CATEGORIES = new Set<AchievementCategory>([
  "belajar",
  "kesehatan",
  "kebiasaan",
  "proyek",
  "sosial",
  "lainnya",
]);

function normalizeCategory(value: unknown): AchievementCategory {
  return typeof value === "string" && VALID_CATEGORIES.has(value as AchievementCategory)
    ? (value as AchievementCategory)
    : "lainnya";
}

function getNextSequence(items: Array<{ id: string }>, prefix: string): number {
  const nums = items
    .map((item) => parseInt(item.id.replace(`${prefix}-`, ""), 10))
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? Math.max(...nums) + 1 : 1;
}

function loadInitialState(): LearnLoopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LearnLoopState;
      if (parsed && Array.isArray(parsed.skillTree) && parsed.activeMission) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean demo state if localStorage is corrupted
  }
  const demo = createDemoState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
  } catch {
    // Ignore storage quota errors
  }
  return demo;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: "beranda", label: "Catatan Harian" },
  { id: "skill", label: "Tahapan & Misi" },
  { id: "ide", label: "Peta Ide" },
  { id: "vault", label: "Arsip Catatan" },
];

export default function App() {
  const [state, setState] = useState<LearnLoopState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>("beranda");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<MarkdownDocument | null>(null);

  const [isProcessingCheckpoint, setIsProcessingCheckpoint] = useState(false);
  const [isGeneratingMission, setIsGeneratingMission] = useState(false);
  const [isGeneratingGoalPlan, setIsGeneratingGoalPlan] = useState(false);
  const [convertingQuestionId, setConvertingQuestionId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 4500);
  };

  const handleResetDemo = () => {
    const fresh = createDemoState();
    setState(fresh);
    setHighlightedId(null);
    setErrorMessage(null);
    setActiveTab("beranda");
    showToast("Data demo dikembalikan ke kondisi awal.");
  };

  // Goal -> AI generates personalized Identity, Skill Tree (Level 0-3), and first Micro-Mission
  const handleUpdateGoalWithAI = async (newGoal: string): Promise<boolean> => {
    const trimmed = newGoal.trim();
    if (!trimmed) return false;
    setIsGeneratingGoalPlan(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/goal-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: trimmed }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Gagal menyusun rencana mikro dari tujuan baru.");
      }

      const today = getTodayISO();
      const nowStamp = Date.now();
      const nextQuesNum = getNextSequence(state.questions, "Q");
      const starterQuestion: QuestionNode | null = payload.starterQuestion
        ? {
            id: `Q-${String(nextQuesNum).padStart(4, "0")}`,
            question: payload.starterQuestion.question,
            context: payload.starterQuestion.context,
            status: "Terbuka",
            links: [],
            date: today,
          }
        : null;

      const fm = payload.firstMission;
      const newTree =
        Array.isArray(payload.skillTree) && payload.skillTree.length > 0
          ? payload.skillTree
          : state.skillTree;

      setState((prev) => ({
        ...prev,
        goal: payload.goal || trimmed,
        identity: payload.identity || prev.identity,
        lastActiveDate: today,
        skillTree: newTree,
        questions: starterQuestion ? [starterQuestion, ...prev.questions] : prev.questions,
        activeMission: {
          id: `MIS-${nowStamp}`,
          title: fm.title,
          concept: fm.concept,
          durationMinutes: fm.durationMinutes || 5,
          skillNodeId: newTree[0]?.id || "node-0",
          supportiveNote: fm.supportiveNote,
          steps: (fm.steps ?? []).slice(0, 3).map((stepText: string, i: number) => ({
            id: `step-${nowStamp}-${i}`,
            text: stepText,
            done: false,
          })),
          completed: false,
          createdAt: new Date().toISOString(),
        },
      }));

      showToast(
        `AI sudah menyiapkan tahapan belajar & misi kecil pertama untuk "${payload.goal || trimmed}".`
      );
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Maaf, AI belum bisa menyusun rencana saat ini. Coba lagi sebentar."
      );
      return false;
    } finally {
      setIsGeneratingGoalPlan(false);
    }
  };

  // A.1 Smart Checkpoint & Auto-Extractor ("Proses dengan AI")
  const handleProcessWithAI = async ({
    session,
    text,
    imageBase64,
    imageMimeType,
  }: {
    session: CheckpointSession;
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }): Promise<boolean> => {
    setIsProcessingCheckpoint(true);
    setErrorMessage(null);

    try {
      const activeSkill =
        state.skillTree.find((node) => node.status === "active") ?? state.skillTree[0];
      const nextStmtNum = getNextSequence(state.statements, "S");
      const nextQuesNum = getNextSequence(state.questions, "Q");
      const existingIds = [
        ...state.statements.map((s) => s.id),
        ...state.questions.map((q) => q.id),
      ];

      const response = await fetch("/api/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "analyze",
          session,
          reflectionText: text,
          imageBase64,
          imageMimeType,
          goal: state.goal,
          identity: state.identity,
          activeSkillTitle: activeSkill.title,
          nextStatementNumber: nextStmtNum,
          nextQuestionNumber: nextQuesNum,
          existingIds,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Gagal memproses checkpoint dengan Gemini AI.");
      }

      const aiData = payload.data ?? {};
      const today = getTodayISO();

      const newStatements: StatementNode[] = (aiData.statements ?? []).map(
        (
          item: {
            title: string;
            content: string;
            category: string;
            links?: string[];
          },
          idx: number
        ) => ({
          id: `S-${String(nextStmtNum + idx).padStart(4, "0")}`,
          title: item.title,
          content: item.content,
          category: normalizeCategory(item.category),
          links: Array.from(
            new Set((item.links ?? []).map((id) => id.replace(/[\[\]]/g, "")).filter(Boolean))
          ),
          date: today,
          source: `Checkpoint ${session}`,
        })
      );

      const newQuestions: QuestionNode[] = (aiData.questions ?? []).map(
        (item: { question: string; context: string; links?: string[] }, idx: number) => ({
          id: `Q-${String(nextQuesNum + idx).padStart(4, "0")}`,
          question: item.question,
          context: item.context,
          status: "Terbuka",
          links: Array.from(
            new Set((item.links ?? []).map((id) => id.replace(/[\[\]]/g, "")).filter(Boolean))
          ),
          date: today,
        })
      );

      const newLinkedIds = [
        ...newStatements.map((s) => s.id),
        ...newQuestions.map((q) => q.id),
      ];

      let nextAchNum = getNextSequence(state.achievements, "ACH");
      const newAchievements = (aiData.achievements ?? []).map(
        (item: { title: string; description: string; category: string }) => {
          const id = `ACH-${String(nextAchNum++).padStart(4, "0")}`;
          return {
            id,
            title: item.title,
            description: item.description,
            category: normalizeCategory(item.category),
            session,
            date: today,
            createdAt: new Date().toISOString(),
            linkedIds: newLinkedIds,
            hasImage: Boolean(imageBase64),
          };
        }
      );

      const nm = aiData.nextMission;
      const nowStamp = Date.now();
      const updatedMission = nm
        ? {
            id: `MIS-${nowStamp}`,
            title: nm.title,
            concept: nm.concept,
            durationMinutes: nm.durationMinutes || 5,
            skillNodeId: activeSkill.id,
            supportiveNote: nm.supportiveNote,
            steps: (nm.steps ?? []).slice(0, 3).map((stepText: string, i: number) => ({
              id: `step-${nowStamp}-${i}`,
              text: stepText,
              done: false,
            })),
            completed: false,
            createdAt: new Date().toISOString(),
          }
        : state.activeMission;

      setState((prev) => ({
        ...prev,
        lastActiveDate: today,
        achievements: [...newAchievements, ...prev.achievements],
        statements: [...newStatements, ...prev.statements],
        questions: [...newQuestions, ...prev.questions],
        activeMission: updatedMission,
      }));

      showToast(
        aiData.supportiveMessage ||
          `AI merangkum ${newAchievements.length} pencapaian dan menambahkan ${newLinkedIds.length} catatan ide baru.`
      );
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Maaf, AI sedang kesulitan memproses. Silakan coba lagi sebentar."
      );
      return false;
    } finally {
      setIsProcessingCheckpoint(false);
    }
  };

  // A.2 "Belum ada" -> Gentle 2-minute micro-mission
  const handleNotYet = async (session: CheckpointSession) => {
    setIsProcessingCheckpoint(true);
    setErrorMessage(null);

    try {
      const activeSkill =
        state.skillTree.find((node) => node.status === "active") ?? state.skillTree[0];

      const response = await fetch("/api/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "empty",
          session,
          goal: state.goal,
          identity: state.identity,
          activeSkillTitle: activeSkill.title,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Gagal menyiapkan misi mikro 2 menit.");
      }

      const nm = payload.nextMission;
      const nowStamp = Date.now();
      setState((prev) => ({
        ...prev,
        activeMission: {
          id: `MIS-${nowStamp}`,
          title: nm.title,
          concept: nm.concept,
          durationMinutes: 2,
          skillNodeId: activeSkill.id,
          supportiveNote: nm.supportiveNote,
          steps: (nm.steps ?? []).slice(0, 3).map((stepText: string, i: number) => ({
            id: `step-${nowStamp}-${i}`,
            text: stepText,
            done: false,
          })),
          completed: false,
          createdAt: new Date().toISOString(),
        },
      }));

      showToast("Tidak apa-apa! Misi ringan 2 menit sudah disiapkan untuk memulai pelan-pelan.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Maaf, misi 2 menit belum berhasil dibuat. Silakan coba lagi."
      );
    } finally {
      setIsProcessingCheckpoint(false);
    }
  };

  // B. Interactive Micro-Mission & Skill Tree
  const handleToggleStep = (stepId: string) => {
    setState((prev) => ({
      ...prev,
      activeMission: {
        ...prev.activeMission,
        steps: prev.activeMission.steps.map((step) =>
          step.id === stepId ? { ...step, done: !step.done } : step
        ),
      },
    }));
  };

  const handleCompleteMission = () => {
    if (state.activeMission.completed) return;

    const updatedTree = state.skillTree.map((node) => ({ ...node }));
    const activeIdx = updatedTree.findIndex((node) => node.status === "active");
    let unlockedTitle: string | null = null;

    if (activeIdx !== -1) {
      const current = updatedTree[activeIdx];
      current.missionsCompleted += 1;
      if (current.missionsCompleted >= current.missionsRequired) {
        current.status = "completed";
        if (activeIdx + 1 < updatedTree.length) {
          updatedTree[activeIdx + 1].status = "active";
          unlockedTitle = updatedTree[activeIdx + 1].title;
        }
      }
    }

    const today = getTodayISO();
    const nextAchNum = getNextSequence(state.achievements, "ACH");
    const hour = new Date().getHours();
    const currentSession: CheckpointSession =
      hour < 12 ? "pagi" : hour < 19 ? "siang" : "malam";

    const missionEntry = {
      id: `ACH-${String(nextAchNum).padStart(4, "0")}`,
      title: `Selesai Misi: ${state.activeMission.title}`,
      description: `Menyelesaikan misi mikro ${state.activeMission.durationMinutes} menit (${state.activeMission.concept}).`,
      category: "belajar" as AchievementCategory,
      session: currentSession,
      date: today,
      createdAt: new Date().toISOString(),
      linkedIds: state.activeMission.sourceQuestionId
        ? [state.activeMission.sourceQuestionId]
        : [],
    };

    setState((prev) => ({
      ...prev,
      lastActiveDate: today,
      skillTree: updatedTree,
      completedMissionCount: prev.completedMissionCount + 1,
      achievements: [missionEntry, ...prev.achievements],
      activeMission: {
        ...prev.activeMission,
        completed: true,
      },
    }));

    showToast(
      unlockedTitle
        ? `Misi selesai! Tahap baru "${unlockedTitle}" kini terbuka.`
        : "Misi selesai! Progres belajarmu bertambah."
    );
  };

  const handleGenerateNewMission = async () => {
    setIsGeneratingMission(true);
    setErrorMessage(null);

    try {
      const activeSkill =
        state.skillTree.find((node) => node.status === "active") ??
        state.skillTree[state.skillTree.length - 1];

      const response = await fetch("/api/mission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: state.goal,
          skillNodeTitle: `Level ${activeSkill.level}: ${activeSkill.title}`,
          skillNodeDescription: activeSkill.description,
          recentStatements: state.statements.slice(0, 3).map((s) => s.title),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Gagal membuat misi mikro baru.");
      }

      const m = payload.mission;
      const nowStamp = Date.now();
      setState((prev) => ({
        ...prev,
        activeMission: {
          id: `MIS-${nowStamp}`,
          title: m.title,
          concept: m.concept,
          durationMinutes: m.durationMinutes || 5,
          skillNodeId: activeSkill.id,
          supportiveNote: m.supportiveNote,
          steps: (m.steps ?? []).slice(0, 3).map((stepText: string, i: number) => ({
            id: `step-${nowStamp}-${i}`,
            text: stepText,
            done: false,
          })),
          completed: false,
          createdAt: new Date().toISOString(),
        },
      }));

      showToast(`Misi baru untuk "${activeSkill.title}" siap dikerjakan.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Maaf, misi baru belum berhasil dibuat. Silakan coba lagi."
      );
    } finally {
      setIsGeneratingMission(false);
    }
  };

  // C. Convert open Question -> 5-minute Micro-Mission
  const handleConvertQuestionToMission = async (question: QuestionNode) => {
    setConvertingQuestionId(question.id);
    setErrorMessage(null);

    try {
      const activeSkill =
        state.skillTree.find((node) => node.status === "active") ?? state.skillTree[0];

      const response = await fetch("/api/question-to-mission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          questionText: question.question,
          context: question.context,
          goal: state.goal,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Gagal mengubah pertanyaan menjadi misi mikro.");
      }

      const m = payload.mission;
      const nowStamp = Date.now();
      setState((prev) => ({
        ...prev,
        activeMission: {
          id: `MIS-${nowStamp}`,
          title: m.title,
          concept: m.concept,
          durationMinutes: 5,
          skillNodeId: activeSkill.id,
          sourceQuestionId: question.id,
          supportiveNote: m.supportiveNote,
          steps: (m.steps ?? []).slice(0, 3).map((stepText: string, i: number) => ({
            id: `step-${nowStamp}-${i}`,
            text: stepText,
            done: false,
          })),
          completed: false,
          createdAt: new Date().toISOString(),
        },
      }));

      setActiveTab("skill");
      showToast("Pertanyaan berhasil diubah menjadi misi singkat 5 menit.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Maaf, pertanyaan belum berhasil diubah jadi misi. Coba lagi."
      );
    } finally {
      setConvertingQuestionId(null);
    }
  };

  const handleToggleQuestionStatus = (questionId: string) => {
    setState((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === questionId
          ? { ...q, status: q.status === "Terbuka" ? "Terjawab" : "Terbuka" }
          : q
      ),
    }));
  };

  const navigateToIdeas = (id?: string) => {
    setActiveTab("ide");
    if (id) setHighlightedId(id);
  };

  return (
    <div className="bg-dot-canvas min-h-screen text-slate-900">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/88 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("beranda")}
            className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <BookMarked className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>LearnLoop AI</span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links (Desktop) */}
          <nav aria-label="Navigasi utama" className="hidden sm:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-600" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Reset Action */}
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Demo
          </button>
        </div>

        {/* Mobile Compact Nav Row */}
        <nav
          aria-label="Navigasi mobile"
          className="grid grid-cols-4 border-t border-slate-200/80 px-2 sm:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2.5 text-[11px] font-medium whitespace-nowrap ${
                  isActive ? "text-slate-900" : "text-slate-500"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-3 bottom-0 h-0.5 bg-indigo-600" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Centered Minimal Workspace */}
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-500 hover:text-rose-800"
                aria-label="Tutup galat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {toastMessage && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-emerald-600 hover:text-emerald-900"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === "beranda" && (
            <CheckpointView
              state={state}
              isProcessing={isProcessingCheckpoint}
              isUpdatingGoal={isGeneratingGoalPlan}
              onUpdateGoal={handleUpdateGoalWithAI}
              onProcessWithAI={handleProcessWithAI}
              onNotYet={handleNotYet}
              onPreviewMarkdown={setPreviewDoc}
              onNavigateToMissions={() => setActiveTab("skill")}
              onNavigateToIdeas={navigateToIdeas}
            />
          )}

          {activeTab === "skill" && (
            <SkillTreeView
              state={state}
              isGeneratingMission={isGeneratingMission}
              isUpdatingGoal={isGeneratingGoalPlan}
              onUpdateGoal={handleUpdateGoalWithAI}
              onToggleStep={handleToggleStep}
              onCompleteMission={handleCompleteMission}
              onGenerateNewMission={handleGenerateNewMission}
              onNavigateToIdeas={(id) => navigateToIdeas(id)}
            />
          )}

          {activeTab === "ide" && (
            <IdeaPanelView
              state={state}
              highlightedId={highlightedId}
              convertingQuestionId={convertingQuestionId}
              onHighlightId={setHighlightedId}
              onConvertQuestionToMission={handleConvertQuestionToMission}
              onToggleQuestionStatus={handleToggleQuestionStatus}
              onPreviewMarkdown={setPreviewDoc}
            />
          )}

          {activeTab === "vault" && (
            <VaultView state={state} onPreviewMarkdown={setPreviewDoc} />
          )}
        </div>
      </main>

      <MarkdownModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
