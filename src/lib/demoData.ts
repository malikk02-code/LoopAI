import type { LearnLoopState } from "../types/learnloop";

export const STORAGE_KEY = "learnloop_ai_state_v1";

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createDemoState(): LearnLoopState {
  const today = getTodayISO();

  return {
    goal: "Menjadi AI Engineer",
    identity: "Saya adalah orang yang belajar sedikit setiap hari.",
    streak: 4,
    lastActiveDate: today,
    achievements: [
      {
        id: "ACH-0001",
        title: "Sarapan tepat waktu",
        description:
          "Memulai pagi dengan sarapan bergizi sebelum membuka laptop agar energi dan fokus belajar tetap stabil.",
        category: "kesehatan",
        session: "pagi",
        date: today,
        createdAt: `${today}T07:15:00`,
        linkedIds: ["S-0001"],
      },
      {
        id: "ACH-0002",
        title: "Membaca dasar neural network",
        description:
          "Mempelajari konsep perceptron, bobot (weights), bias, dan fungsi aktivasi selama sesi belajar pagi.",
        category: "belajar",
        session: "pagi",
        date: today,
        createdAt: `${today}T08:30:00`,
        linkedIds: ["S-0002", "Q-0001", "Q-0002"],
      },
    ],
    statements: [
      {
        id: "S-0001",
        title: "Stabilitas energi pagi menjaga konsistensi belajar",
        content:
          "Sarapan tepat waktu membantu menjaga fokus kognitif sebelum mempelajari materi teknis yang padat. Kebiasaan kecil ini menopang sesi belajar di [[S-0002]] dan membuka ruang berpikir untuk [[Q-0001]].",
        category: "kesehatan",
        links: ["S-0002", "Q-0001"],
        date: today,
        source: "Checkpoint Pagi",
      },
      {
        id: "S-0002",
        title: "Perceptron adalah blok penyusun dasar neural network",
        content:
          "Neural network mengalikan input dengan bobot, menambahkan bias, lalu melewatkannya ke fungsi aktivasi. Pemahaman ini langsung memunculkan [[Q-0001]] dan [[Q-0002]], serta ditopang kebiasaan pagi [[S-0001]].",
        category: "belajar",
        links: ["Q-0001", "Q-0002", "S-0001"],
        date: today,
        source: "Membaca dasar neural network",
      },
    ],
    questions: [
      {
        id: "Q-0001",
        question:
          "Mengapa fungsi aktivasi non-linear (seperti ReLU) wajib ada di neural network?",
        context:
          "Muncul saat merangkum perceptron pada [[S-0002]]. Jika semua layer hanya linear, apakah seluruh jaringan bisa disederhanakan menjadi satu persamaan saja?",
        status: "Terbuka",
        links: ["S-0002", "S-0001"],
        date: today,
      },
      {
        id: "Q-0002",
        question:
          "Bagaimana catatan Markdown dengan YAML frontmatter dan wikilinks mempercepat review konsep AI?",
        context:
          "Terhubung dengan [[S-0002]] agar pengetahuan yang dipinjam dari buku dan paper tidak hilang, melainkan membentuk jaringan ide permanen.",
        status: "Terbuka",
        links: ["S-0002"],
        date: today,
      },
    ],
    skillTree: [
      {
        id: "node-0",
        level: 0,
        title: "Fondasi Diri",
        subtitle: "Kesadaran Harian & Kebiasaan Mikro",
        description:
          "Membangun identitas pembelajar harian, mengenali kemajuan kecil, dan menjaga ritme energi fisik.",
        status: "completed",
        missionsCompleted: 2,
        missionsRequired: 2,
      },
      {
        id: "node-1",
        level: 1,
        title: "Literasi Digital & Markdown",
        subtitle: "Second Brain & Tautan Ide Obsidian",
        description:
          "Menyusun catatan ringkas dalam format Markdown yang rapi dan saling terhubung antar ide.",
        status: "active",
        missionsCompleted: 1,
        missionsRequired: 2,
      },
      {
        id: "node-2",
        level: 2,
        title: "Berpikir Komputasional",
        subtitle: "Dekomposisi, Pola, & Algoritma",
        description:
          "Memecah masalah kompleks menjadi langkah logis terstruktur sebelum menulis satu baris kode pun.",
        status: "locked",
        missionsCompleted: 0,
        missionsRequired: 3,
      },
      {
        id: "node-3",
        level: 3,
        title: "Python",
        subtitle: "Bahasa Utama AI Engineer",
        description:
          "Menguasai sintaks dasar Python, struktur data, dan manipulasi vektor sebagai pintu masuk Machine Learning.",
        status: "locked",
        missionsCompleted: 0,
        missionsRequired: 3,
      },
    ],
    activeMission: {
      id: "MIS-0001",
      title: "Ringkas Konsep ReLU ke 1 Catatan Atomic Markdown",
      concept: "Literasi Digital & Markdown · Atomic Notes",
      durationMinutes: 5,
      skillNodeId: "node-1",
      sourceQuestionId: "Q-0002",
      supportiveNote:
        "Satu catatan ringkas yang saling tertaut bernilai lebih tinggi daripada puluhan halaman yang cepat terlupa.",
      steps: [
        {
          id: "step-1",
          text: "Tulis 1 definisi singkat mengapa fungsi aktivasi non-linear diperlukan (maksimal 2 kalimat).",
          done: false,
        },
        {
          id: "step-2",
          text: "Sertakan YAML frontmatter sederhana (tipe, tanggal, kategori) di bagian paling atas catatan.",
          done: false,
        },
        {
          id: "step-3",
          text: "Hubungkan catatan tersebut ke [[S-0002]] agar kedua ide saling terhubung.",
          done: false,
        },
      ],
      completed: false,
      createdAt: `${today}T08:45:00`,
    },
    completedMissionCount: 3,
  };
}
