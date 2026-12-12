export type CheckpointSession = "pagi" | "siang" | "malam";

export type AchievementCategory =
  | "belajar"
  | "kesehatan"
  | "kebiasaan"
  | "proyek"
  | "sosial"
  | "lainnya";

export type SkillStatus = "completed" | "active" | "locked";

export interface AchievementEntry {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  session: CheckpointSession;
  date: string;
  createdAt: string;
  linkedIds: string[];
  hasImage?: boolean;
}

export interface StatementNode {
  id: string; // e.g., S-0001
  title: string;
  content: string;
  category: AchievementCategory;
  links: string[]; // e.g., ["Q-0001", "S-0002"]
  date: string;
  source?: string;
}

export interface QuestionNode {
  id: string; // e.g., Q-0001
  question: string;
  context: string;
  status: "Terbuka" | "Terjawab";
  links: string[]; // e.g., ["S-0001"]
  date: string;
}

export interface MissionStep {
  id: string;
  text: string;
  done: boolean;
}

export interface MicroMission {
  id: string;
  title: string;
  concept: string;
  durationMinutes: number;
  skillNodeId: string;
  sourceQuestionId?: string;
  supportiveNote?: string;
  steps: MissionStep[];
  completed: boolean;
  createdAt: string;
}

export interface SkillNode {
  id: string;
  level: number;
  title: string;
  subtitle: string;
  description: string;
  status: SkillStatus;
  missionsCompleted: number;
  missionsRequired: number;
}

export interface LearnLoopState {
  goal: string;
  identity: string;
  streak: number;
  lastActiveDate: string;
  achievements: AchievementEntry[];
  statements: StatementNode[];
  questions: QuestionNode[];
  skillTree: SkillNode[];
  activeMission: MicroMission;
  completedMissionCount: number;
}

export interface MarkdownDocument {
  id: string;
  filename: string;
  title: string;
  type: "checkpoint" | "pencapaian" | "pernyataan" | "pertanyaan";
  subtitle: string;
  content: string;
}
