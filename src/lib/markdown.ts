import type {
  AchievementEntry,
  CheckpointSession,
  LearnLoopState,
  MarkdownDocument,
  QuestionNode,
  StatementNode,
} from "../types/learnloop";

export const SESSION_LABELS: Record<CheckpointSession, string> = {
  pagi: "Pagi (06.00-12.00)",
  siang: "Siang/Sore (13.00-18.00)",
  malam: "Malam (19.00-24.00)",
};

function formatYamlLinks(links: string[]): string {
  const unique = Array.from(new Set(links.map((id) => id.replace(/[\[\]]/g, "")).filter(Boolean)));
  if (unique.length === 0) return "[]";
  return `[${unique.map((id) => `"[[${id}]]"`).join(", ")}]`;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40) || "catatan"
  );
}

export function achievementToMarkdown(entry: AchievementEntry): MarkdownDocument {
  const uniqueLinks = Array.from(new Set(entry.linkedIds));
  const content = `---
tipe: pencapaian
id: ${entry.id}
tanggal: ${entry.date}
sesi: "${SESSION_LABELS[entry.session]}"
kategori: ${entry.category}
tautan: ${formatYamlLinks(uniqueLinks)}
---

# ${entry.title}

${entry.description}

## Tautan Vault
${uniqueLinks.length > 0 ? uniqueLinks.map((id) => `- [[${id}]]`).join("\n") : "- Belum ada tautan ide"}

> Dicatat dengan **LearnLoop AI** — *Kamu bisa meminjam pengetahuan dari orang mati.*
`;

  return {
    id: entry.id,
    filename: `${entry.date}-${entry.id.toLowerCase()}.md`,
    title: entry.title,
    type: "pencapaian",
    subtitle: `${SESSION_LABELS[entry.session]} · ${entry.category}`,
    content,
  };
}

export function sessionCheckpointToMarkdown(
  session: CheckpointSession,
  entries: AchievementEntry[],
  date: string
): MarkdownDocument {
  const allLinks = entries.flatMap((e) => e.linkedIds);
  const categories = Array.from(new Set(entries.map((e) => e.category)));

  const content = `---
tipe: checkpoint
tanggal: ${date}
sesi: "${SESSION_LABELS[session]}"
kategori: [${categories.join(", ")}]
tautan: ${formatYamlLinks(allLinks)}
---

# Checkpoint ${SESSION_LABELS[session]} — ${date}

**Refleksi Harian:**
> "Sejak terakhir kali, apa satu hal yang membuat kamu sedikit lebih baik dari sebelumnya?"

## Pencapaian Tercatat (${entries.length})
${
  entries.length > 0
    ? entries
        .map(
          (entry) =>
            `### ${entry.title}\n- **Kategori:** ${entry.category}\n- **Catatan:** ${entry.description}\n- **Tautan:** ${
              entry.linkedIds.length > 0
                ? entry.linkedIds.map((l) => `[[${l}]]`).join(", ")
                : "-"
            }`
        )
        .join("\n\n")
    : "_Belum ada pencapaian tercatat pada sesi ini._"
}
`;

  return {
    id: `CP-${session}-${date}`,
    filename: `checkpoint-${session}-${date}.md`,
    title: `Catatan ${SESSION_LABELS[session]}`,
    type: "checkpoint",
    subtitle: `${entries.length} catatan · ${date}`,
    content,
  };
}

export function statementToMarkdown(statement: StatementNode): MarkdownDocument {
  const uniqueLinks = Array.from(new Set(statement.links));
  const content = `---
tipe: pernyataan
id: ${statement.id}
tanggal: ${statement.date}
sesi: "${statement.source || "Panel Ide"}"
kategori: ${statement.category}
tautan: ${formatYamlLinks(uniqueLinks)}
---

# ${statement.id}: ${statement.title}

${statement.content}

## Tautan Terkait
${uniqueLinks.length > 0 ? uniqueLinks.map((id) => `- [[${id}]]`).join("\n") : "- Tidak ada"}
`;

  return {
    id: statement.id,
    filename: `${statement.id}-${slugify(statement.title)}.md`,
    title: statement.title,
    type: "pernyataan",
    subtitle: `Pernyataan · ${statement.category}`,
    content,
  };
}

export function questionToMarkdown(question: QuestionNode): MarkdownDocument {
  const uniqueLinks = Array.from(new Set(question.links));
  const content = `---
tipe: pertanyaan
id: ${question.id}
tanggal: ${question.date}
sesi: "Panel Ide"
kategori: belajar
status: ${question.status}
tautan: ${formatYamlLinks(uniqueLinks)}
---

# ${question.id}: ${question.question}

## Konteks
${question.context}

## Tautan Terkait
${uniqueLinks.length > 0 ? uniqueLinks.map((id) => `- [[${id}]]`).join("\n") : "- Tidak ada"}
`;

  return {
    id: question.id,
    filename: `${question.id}.md`,
    title: question.question,
    type: "pertanyaan",
    subtitle: `Pertanyaan · ${question.status}`,
    content,
  };
}

export function buildAllMarkdownDocuments(state: LearnLoopState): MarkdownDocument[] {
  const docs: MarkdownDocument[] = [];
  const sessions: CheckpointSession[] = ["pagi", "siang", "malam"];

  for (const s of sessions) {
    const entries = state.achievements.filter((a) => a.session === s);
    if (entries.length > 0) {
      docs.push(sessionCheckpointToMarkdown(s, entries, state.lastActiveDate));
    }
  }

  for (const entry of state.achievements) {
    docs.push(achievementToMarkdown(entry));
  }

  for (const stmt of state.statements) {
    docs.push(statementToMarkdown(stmt));
  }

  for (const q of state.questions) {
    docs.push(questionToMarkdown(q));
  }

  return docs;
}

export function downloadMarkdownFile(doc: MarkdownDocument): void {
  const blob = new Blob([doc.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = doc.filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
