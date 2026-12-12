import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import type { Schema } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-3.5-flash-lite";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const LEARNLOOP_SYSTEM_INSTRUCTION = `
Kamu adalah "LearnLoop AI", mentor personal growth dan arsitek pembelajaran berbasis kesadaran harian.
Filosofi utamamu: "Kamu bisa meminjam pengetahuan dari orang mati." (membaca, merangkum, dan menautkan ide seperti Obsidian agar pengetahuan terus bertumbuh).

Aturan mutlak:
1. Selalu gunakan Bahasa Indonesia yang hangat, jernih, suportif, tidak menghakimi, dan konkret.
2. Bantu pengguna menyadari kemenangan kecil mereka hari ini (sekecil apa pun: sarapan tepat waktu, membaca 1 halaman, merapikan catatan, atau mencoba 1 baris kode).
3. Jika pengguna memilih "Belum ada", jangan pernah menyalahkan atau membuat pengguna merasa gagal. Berikan misi mikro 2 menit yang sangat ringan dan langsung bisa dimulai sekarang juga.
4. Gunakan tautan [[ID]] HANYA dengan ID node valid seperti [[S-0001]] atau [[Q-0001]] di dalam isi pernyataan (statements.content) dan konteks pertanyaan (questions.context). JANGAN gunakan tanda kurung [[...]] pada judul, konsep, catatan penyemangat, atau langkah misi mikro.
5. Setiap misi mikro harus fokus pada 1 konsep saja, berdurasi 2–10 menit, dan memiliki tepat 3 langkah checklist konkret yang bisa langsung dicentang dalam bahasa sehari-hari yang mudah dipahami.
`.trim();

const checkpointResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    supportiveMessage: {
      type: Type.STRING,
      description: "Pesan apresiasi singkat dan hangat dalam Bahasa Indonesia (1-2 kalimat).",
    },
    achievements: {
      type: Type.ARRAY,
      description: "Daftar pencapaian konkret (1-3 entri) yang diekstrak dari teks dan/atau gambar.",
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Judul pencapaian ringkas (3-7 kata).",
          },
          description: {
            type: Type.STRING,
            description: "Deskripsi singkat pencapaian (1-2 kalimat).",
          },
          category: {
            type: Type.STRING,
            enum: ["belajar", "kesehatan", "kebiasaan", "proyek", "sosial", "lainnya"],
          },
        },
        required: ["title", "description", "category"],
      },
    },
    statements: {
      type: Type.ARRAY,
      description: "1-2 Pernyataan baru (S-xxxx) yang merangkum insight dan menyertakan tautan [[id]].",
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Judul pernyataan singkat dan jelas.",
          },
          content: {
            type: Type.STRING,
            description: "Isi pernyataan 1-3 kalimat dengan tautan [[Q-xxxx]] atau [[S-xxxx]].",
          },
          category: {
            type: Type.STRING,
            enum: ["belajar", "kesehatan", "kebiasaan", "proyek", "sosial", "lainnya"],
          },
          links: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar ID node terhubung tanpa kurung siku, misal Q-0003, S-0002.",
          },
        },
        required: ["title", "content", "category", "links"],
      },
    },
    questions: {
      type: Type.ARRAY,
      description: "1-2 Pertanyaan terbuka turunan (Q-xxxx) untuk memperdalam pemahaman.",
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: "Kalimat pertanyaan terbuka yang memicu rasa ingin tahu.",
          },
          context: {
            type: Type.STRING,
            description: "Konteks singkat mengapa pertanyaan ini muncul, sertakan tautan [[S-xxxx]].",
          },
          links: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar ID node terhubung tanpa kurung siku, misal S-0003.",
          },
        },
        required: ["question", "context", "links"],
      },
    },
    nextMission: {
      type: Type.OBJECT,
      description: "1 rekomendasi misi mikro berikutnya (durasi 2-10 menit, 1 konsep, 3 langkah).",
      properties: {
        title: { type: Type.STRING },
        concept: { type: Type.STRING },
        durationMinutes: { type: Type.INTEGER },
        supportiveNote: { type: Type.STRING },
        steps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Tepat 3 langkah checklist konkret.",
        },
      },
      required: ["title", "concept", "durationMinutes", "supportiveNote", "steps"],
    },
  },
  required: ["supportiveMessage", "achievements", "statements", "questions", "nextMission"],
};

const missionResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    concept: { type: Type.STRING },
    durationMinutes: { type: Type.INTEGER },
    supportiveNote: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Tepat 3 langkah checklist konkret.",
    },
  },
  required: ["title", "concept", "durationMinutes", "supportiveNote", "steps"],
};

const goalPlanResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    identity: {
      type: Type.STRING,
      description: "Kalimat identitas harian 1 kalimat dalam Bahasa Indonesia (contoh: Saya adalah orang yang...).",
    },
    skillTree: {
      type: Type.ARRAY,
      description: "Tepat 4 tahap Skill Tree dari Level 0 sampai Level 3.",
      items: {
        type: Type.OBJECT,
        properties: {
          level: { type: Type.INTEGER },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          description: { type: Type.STRING },
          missionsRequired: { type: Type.INTEGER },
        },
        required: ["level", "title", "subtitle", "description", "missionsRequired"],
      },
    },
    firstMission: {
      type: Type.OBJECT,
      description: "1 Misi Mikro pertama berdurasi 2-10 menit untuk memulai Level 0.",
      properties: {
        title: { type: Type.STRING },
        concept: { type: Type.STRING },
        durationMinutes: { type: Type.INTEGER },
        supportiveNote: { type: Type.STRING },
        steps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Tepat 3 langkah checklist konkret.",
        },
      },
      required: ["title", "concept", "durationMinutes", "supportiveNote", "steps"],
    },
    starterQuestion: {
      type: Type.OBJECT,
      description: "1 Pertanyaan terbuka pemantik untuk Panel Ide.",
      properties: {
        question: { type: Type.STRING },
        context: { type: Type.STRING },
      },
      required: ["question", "context"],
    },
  },
  required: ["identity", "skillTree", "firstMission", "starterQuestion"],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY belum tersedia di server. Periksa pengaturan Secrets di AI Studio."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? "{}")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned) as T;
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("500");
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : "Terjadi kesalahan saat memanggil Gemini API.";
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message:
        "Kunci Gemini API tidak valid atau ditolak. Periksa API key pada panel Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Kuota Gemini API sedang penuh. Tunggu beberapa saat atau periksa pengaturan billing di Settings > Secrets.",
    };
  }
  return { status: 500, message: raw };
}

function clampDuration(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === "number" && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // Endpoint A: Smart Checkpoint & Auto-Extractor (Multimodal + "Belum ada" mode)
  app.post("/api/checkpoint", async (req: Request, res: Response) => {
    try {
      const {
        mode,
        session,
        reflectionText,
        imageBase64,
        imageMimeType,
        goal,
        identity,
        activeSkillTitle,
        nextStatementNumber,
        nextQuestionNumber,
        existingIds,
      } = req.body ?? {};

      if (mode !== "analyze" && mode !== "empty") {
        res.status(400).json({ error: "Parameter mode tidak valid." });
        return;
      }

      const safeSession =
        session === "pagi" || session === "siang" || session === "malam" ? session : "pagi";
      const safeGoal = typeof goal === "string" && goal.trim() ? goal.trim() : "Menjadi AI Engineer";
      const safeIdentity =
        typeof identity === "string" && identity.trim()
          ? identity.trim()
          : "Saya adalah orang yang belajar sedikit setiap hari.";
      const safeSkillTitle =
        typeof activeSkillTitle === "string" && activeSkillTitle.trim()
          ? activeSkillTitle.trim()
          : "Literasi Digital & Markdown";

      const ai = getGeminiClient();

      if (mode === "empty") {
        const prompt = `
Pengguna menekan tombol "Belum ada" pada Checkpoint sesi ${safeSession}.
Tujuan utama: "${safeGoal}"
Identitas: "${safeIdentity}"
Node Skill aktif: "${safeSkillTitle}"

Buat 1 Misi Mikro SUPER RINGAN berdurasi tepat 2 menit (durationMinutes: 2) agar pengguna bisa langsung memulai kemenangan kecil pertama tanpa rasa bersalah atau gagal.
Pastikan supportiveNote terasa hangat, menenangkan, dan langkahnya sangat mudah dilakukan dalam 2 menit.
        `.trim();

        const response = await generateWithRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
              systemInstruction: LEARNLOOP_SYSTEM_INSTRUCTION,
              responseMimeType: "application/json",
              responseSchema: missionResponseSchema,
            },
          })
        );

        const parsed = parseJsonResponse<{
          title?: string;
          concept?: string;
          durationMinutes?: number;
          supportiveNote?: string;
          steps?: string[];
        }>(response.text);

        res.json({
          mode: "empty",
          nextMission: {
            title: parsed.title || "Langkah Mikro 2 Menit Pertama",
            concept: parsed.concept || safeSkillTitle,
            durationMinutes: 2,
            supportiveNote:
              parsed.supportiveNote ||
              "Hari yang tenang tetap bisa dimulai dari dua menit kecil. Tidak perlu sempurna.",
            steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 3) : [],
          },
        });
        return;
      }

      const trimmedText = typeof reflectionText === "string" ? reflectionText.trim() : "";
      const hasImage = typeof imageBase64 === "string" && imageBase64.length > 0;

      if (!trimmedText && !hasImage) {
        res.status(400).json({
          error: "Tulis refleksi singkat atau unggah foto catatan/layar terlebih dahulu.",
        });
        return;
      }

      if (hasImage) {
        if (!ALLOWED_IMAGE_MIME_TYPES.has(String(imageMimeType))) {
          res.status(400).json({ error: "Format gambar harus PNG, JPG, WEBP, atau GIF." });
          return;
        }
        if (imageBase64.length > 6_000_000) {
          res.status(400).json({ error: "Ukuran gambar terlalu besar (maksimal 4 MB)." });
          return;
        }
      }

      const sNum = Number.isInteger(nextStatementNumber) && nextStatementNumber > 0 ? nextStatementNumber : 1;
      const qNum = Number.isInteger(nextQuestionNumber) && nextQuestionNumber > 0 ? nextQuestionNumber : 1;
      const nextS1 = `S-${String(sNum).padStart(4, "0")}`;
      const nextQ1 = `Q-${String(qNum).padStart(4, "0")}`;
      const nextQ2 = `Q-${String(qNum + 1).padStart(4, "0")}`;
      const safeExistingIds = Array.isArray(existingIds)
        ? existingIds.filter((id): id is string => typeof id === "string").slice(0, 20)
        : [];

      const textPrompt = `
Analisis refleksi checkpoint harian sesi ${safeSession} berikut.
Tujuan pengguna: "${safeGoal}"
Identitas pengguna: "${safeIdentity}"
Skill node yang sedang aktif: "${safeSkillTitle}"
ID node yang sudah ada di Vault: ${safeExistingIds.join(", ") || "belum ada"}
Penomoran node baru yang akan disimpan: Pernyataan mulai dari ${nextS1}; Pertanyaan mulai dari ${nextQ1} (dan ${nextQ2} jika membuat 2 pertanyaan).

Curhat / catatan pengguna:
"${trimmedText || "(Pengguna melampirkan gambar catatan/buku/layar kerja tanpa teks tambahan)"}"

Instruksi ekstraksi:
1. Ekstrak 1–3 pencapaian konkret dari teks dan/atau isi gambar (jika ada gambar, baca teks/diagram/aktivitas pada gambar tersebut) beserta kategori yang paling sesuai.
2. Buat 1–2 Pernyataan baru (${nextS1}, dst.) yang menyarikan pemahaman/kebiasaan penting, dan tautkan dengan format [[${nextQ1}]] serta node lama yang relevan.
3. Buat 1–2 Pertanyaan terbuka turunan (${nextQ1}, ${nextQ2}) yang mendorong eksplorasi lebih lanjut dan tertaut ke [[${nextS1}]].
4. Buat 1 Rekomendasi Misi Mikro berikutnya (durasi 2–10 menit, fokus 1 konsep, tepat 3 langkah checklist konkret) yang selaras dengan node aktif "${safeSkillTitle}".
      `.trim();

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (hasImage && typeof imageMimeType === "string") {
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: imageBase64,
          },
        });
      }
      parts.push({ text: textPrompt });

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: { parts },
          config: {
            systemInstruction: LEARNLOOP_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: checkpointResponseSchema,
          },
        })
      );

      const parsed = parseJsonResponse<{
        supportiveMessage?: string;
        achievements?: Array<{ title: string; description: string; category: string }>;
        statements?: Array<{ title: string; content: string; category: string; links: string[] }>;
        questions?: Array<{ question: string; context: string; links: string[] }>;
        nextMission?: {
          title: string;
          concept: string;
          durationMinutes: number;
          supportiveNote: string;
          steps: string[];
        };
      }>(response.text);

      if (parsed.nextMission) {
        parsed.nextMission.durationMinutes = clampDuration(
          parsed.nextMission.durationMinutes,
          2,
          10,
          5
        );
        parsed.nextMission.steps = Array.isArray(parsed.nextMission.steps)
          ? parsed.nextMission.steps.slice(0, 3)
          : [];
      }

      res.json({ mode: "analyze", data: parsed });
    } catch (error) {
      console.error("[POST /api/checkpoint] Error:", error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Endpoint B: Generate Misi Mikro baru berdasarkan Skill Node aktif
  app.post("/api/mission", async (req: Request, res: Response) => {
    try {
      const { goal, skillNodeTitle, skillNodeDescription, recentStatements } = req.body ?? {};
      const ai = getGeminiClient();

      const safeGoal = typeof goal === "string" && goal.trim() ? goal.trim() : "Menjadi AI Engineer";
      const safeTitle =
        typeof skillNodeTitle === "string" && skillNodeTitle.trim()
          ? skillNodeTitle.trim()
          : "Literasi Digital & Markdown";
      const safeDesc =
        typeof skillNodeDescription === "string" ? skillNodeDescription.trim() : "";
      const safeRecent = Array.isArray(recentStatements)
        ? recentStatements.filter((s): s is string => typeof s === "string").slice(0, 4)
        : [];

      const prompt = `
Buatkan 1 Misi Mikro baru (durasi 2–10 menit) yang sesuai dengan Skill Tree node aktif pengguna.

Tujuan utama pengguna: "${safeGoal}"
Skill Node aktif: "${safeTitle}"
Deskripsi Skill Node: "${safeDesc}"
Pernyataan terakhir di Vault: ${safeRecent.join(" | ") || "Baru memulai"}

Aturan:
- Fokus pada tepat 1 konsep praktis yang mendukung node "${safeTitle}".
- Durasi realistis antara 2 hingga 10 menit.
- Berikan tepat 3 langkah checklist konkret yang langsung bisa dikerjakan sekarang.
      `.trim();

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: LEARNLOOP_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: missionResponseSchema,
          },
        })
      );

      const parsed = parseJsonResponse<{
        title?: string;
        concept?: string;
        durationMinutes?: number;
        supportiveNote?: string;
        steps?: string[];
      }>(response.text);

      res.json({
        mission: {
          title: parsed.title || `Latihan Mikro: ${safeTitle}`,
          concept: parsed.concept || safeTitle,
          durationMinutes: clampDuration(parsed.durationMinutes, 2, 10, 5),
          supportiveNote:
            parsed.supportiveNote || "Satu konsep kecil yang dipraktikkan jauh lebih melekat.",
          steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 3) : [],
        },
      });
    } catch (error) {
      console.error("[POST /api/mission] Error:", error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Endpoint C: Ubah Pertanyaan Terbuka (Q-xxxx) menjadi Misi Mikro 5 menit
  app.post("/api/question-to-mission", async (req: Request, res: Response) => {
    try {
      const { questionId, questionText, context, goal } = req.body ?? {};
      if (typeof questionText !== "string" || !questionText.trim()) {
        res.status(400).json({ error: "Teks pertanyaan tidak boleh kosong." });
        return;
      }

      const ai = getGeminiClient();
      const safeId = typeof questionId === "string" ? questionId.trim() : "Q-0001";
      const safeContext = typeof context === "string" ? context.trim() : "";
      const safeGoal = typeof goal === "string" && goal.trim() ? goal.trim() : "Menjadi AI Engineer";

      const prompt = `
Ubah pertanyaan terbuka dari Obsidian Vault berikut menjadi 1 Misi Mikro praktis berdurasi tepat 5 menit (durationMinutes: 5).

ID Pertanyaan: ${safeId}
Pertanyaan: "${questionText.trim()}"
Konteks: "${safeContext}"
Tujuan utama pengguna: "${safeGoal}"

Buat misi fokus 1 konsep dengan tepat 3 langkah checklist konkret yang membantu pengguna menemukan jawaban atas [[${safeId}]] dalam 5 menit.
      `.trim();

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: LEARNLOOP_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: missionResponseSchema,
          },
        })
      );

      const parsed = parseJsonResponse<{
        title?: string;
        concept?: string;
        durationMinutes?: number;
        supportiveNote?: string;
        steps?: string[];
      }>(response.text);

      res.json({
        mission: {
          title: parsed.title || `Eksplorasi 5 Menit: ${safeId}`,
          concept: parsed.concept || `Menjawab ${safeId}`,
          durationMinutes: 5,
          supportiveNote:
            parsed.supportiveNote || `Menjawab [[${safeId}]] akan memperkaya jaringan ide Vault kamu.`,
          steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 3) : [],
        },
      });
    } catch (error) {
      console.error("[POST /api/question-to-mission] Error:", error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Endpoint D: Ubah Tujuan -> AI membuat Identitas, Skill Tree Level 0-3, dan Misi Mikro pertama
  app.post("/api/goal-plan", async (req: Request, res: Response) => {
    try {
      const { goal } = req.body ?? {};
      if (typeof goal !== "string" || !goal.trim()) {
        res.status(400).json({ error: "Tujuan tidak boleh kosong." });
        return;
      }

      const safeGoal = goal.trim().slice(0, 120);
      const ai = getGeminiClient();

      const prompt = `
Pengguna baru saja menetapkan tujuan baru: "${safeGoal}".

Bantu pecah tujuan besar ini menjadi rencana mikro yang ringan dan mudah langsung dimulai hari ini:
1. Buat 1 kalimat identitas pembelajar harian ("Saya adalah orang yang ...").
2. Buat tepat 4 tahap Skill Tree dari Level 0 sampai Level 3 yang runtut dari fondasi paling dasar hingga praktik nyata untuk mencapai "${safeGoal}". Set missionsRequired masing-masing 2 atau 3.
3. Buat 1 Misi Mikro pertama berdurasi 2–10 menit (fokus 1 konsep, tepat 3 langkah checklist konkret) untuk Level 0 agar pengguna bisa langsung beraksi hari ini.
4. Buat 1 Pertanyaan terbuka pemantik rasa ingin tahu yang relevan dengan tujuan "${safeGoal}".
      `.trim();

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: LEARNLOOP_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: goalPlanResponseSchema,
          },
        })
      );

      const parsed = parseJsonResponse<{
        identity?: string;
        skillTree?: Array<{
          level: number;
          title: string;
          subtitle: string;
          description: string;
          missionsRequired: number;
        }>;
        firstMission?: {
          title: string;
          concept: string;
          durationMinutes: number;
          supportiveNote: string;
          steps: string[];
        };
        starterQuestion?: {
          question: string;
          context: string;
        };
      }>(response.text);

      const rawLevels = Array.isArray(parsed.skillTree) ? parsed.skillTree.slice(0, 4) : [];
      const skillTree = rawLevels.map((node, idx) => ({
        id: `node-${idx}`,
        level: idx,
        title: node.title || `Tahap ${idx}`,
        subtitle: node.subtitle || safeGoal,
        description: node.description || `Langkah dasar menuju ${safeGoal}.`,
        status: idx === 0 ? "active" : "locked",
        missionsCompleted: 0,
        missionsRequired: clampDuration(node.missionsRequired, 2, 3, 2),
      }));

      const fm = parsed.firstMission;
      const firstMission = {
        title: fm?.title || `Langkah Pertama: ${safeGoal}`,
        concept: fm?.concept || skillTree[0]?.title || safeGoal,
        durationMinutes: clampDuration(fm?.durationMinutes, 2, 10, 5),
        supportiveNote:
          fm?.supportiveNote || "Mulai dari langkah kecil 5 menit hari ini sudah cukup membangun momentum.",
        steps: Array.isArray(fm?.steps) ? fm.steps.slice(0, 3) : [],
      };

      res.json({
        goal: safeGoal,
        identity:
          parsed.identity || `Saya adalah orang yang melangkah sedikit demi sedikit menuju ${safeGoal}.`,
        skillTree,
        firstMission,
        starterQuestion: parsed.starterQuestion || null,
      });
    } catch (error) {
      console.error("[POST /api/goal-plan] Error:", error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LearnLoop AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start LearnLoop AI server:", err);
  process.exit(1);
});
