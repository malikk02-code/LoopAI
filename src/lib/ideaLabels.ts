import type { QuestionNode, StatementNode } from "../types/learnloop";

function parseOrderNumber(id: string): number {
  const num = parseInt(id.replace(/^[A-Za-z]+-/, ""), 10);
  return Number.isFinite(num) ? num : 1;
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getShortNodeBadge(id: string): string {
  const clean = id.replace(/[\[\]]/g, "");
  const num = parseOrderNumber(clean);
  if (clean.startsWith("Q-")) return `Pertanyaan #${num}`;
  if (clean.startsWith("S-")) return `Catatan #${num}`;
  return `Tautan #${num}`;
}

export function getGraphNodeLabel(id: string): string {
  const clean = id.replace(/[\[\]]/g, "");
  const num = parseOrderNumber(clean);
  if (clean.startsWith("Q-")) return `Tanya ${num}`;
  if (clean.startsWith("S-")) return `Ide ${num}`;
  return `${num}`;
}

export function resolveIdeaLabel(
  id: string,
  statements: StatementNode[],
  questions: QuestionNode[],
  maxLength = 34
): string {
  const clean = id.replace(/[\[\]]/g, "");
  const stmt = statements.find((s) => s.id === clean);
  if (stmt) return truncateText(stmt.title, maxLength);

  const ques = questions.find((q) => q.id === clean);
  if (ques) return truncateText(ques.question, maxLength);

  return getShortNodeBadge(clean);
}
