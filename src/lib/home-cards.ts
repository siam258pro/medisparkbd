import { query, exec, isMysqlConfigured } from "@/lib/mysql";

/**
 * MySQL-backed homepage info cards:
 *  - section "why"     → Why MediSpark benefit cards
 *  - section "success" → Our Success statistic cards
 * Admin manages them from Admin → Home Control (+ Add Card); the Main
 * Website homepage renders whatever is active here.
 */

export const HOME_CARD_SECTIONS = ["why", "success"] as const;

export type HomeCardSection = (typeof HOME_CARD_SECTIONS)[number];

export const WHY_ICONS = [
  "users",
  "book",
  "exam",
  "chat",
  "document",
  "chart",
  "gift",
] as const;

export const SUCCESS_ICONS = [
  "graduation",
  "exam",
  "users",
  "target",
  "trophy",
  "chart",
] as const;

export type HomeCard = {
  key: string;
  section: HomeCardSection;
  title: string;
  description: string;
  value: string | null;
  icon: string;
  order: number;
  isActive: boolean;
};

export const WHY_CARD_DEFINITIONS = [
  {
    key: "students-guided",
    title: "Students Guided",
    description:
      "এরও অধিক শিক্ষার্থী আমাদের সাথে যুক্ত হয়ে তাদের স্বপ্ন পূরণের পথে এগিয়ে যাচ্ছে।",
    icon: "users",
  },
  {
    key: "structured-courses",
    title: "Structured Courses",
    description:
      "পরিকল্পিতভাবে সাজানো কোর্সের মাধ্যমে প্রতিটি বিষয় ধাপে ধাপে শিখতে পারবে।",
    icon: "book",
  },
  {
    key: "study-materials",
    title: "Study Materials",
    description:
      "প্রয়োজনীয় notes, study materials ও resources এক জায়গা থেকে পেতে পারবে।",
    icon: "document",
  },
  {
    key: "live-practice-exams",
    title: "Live & Practice Exams",
    description:
      "Live ও Practice Exam-এর মাধ্যমে নিয়মিত পরীক্ষা দিয়ে তোমার প্রস্তুতি আরও শক্তিশালী করতে পারবে।",
    icon: "exam",
  },
  {
    key: "expert-q-a-support",
    title: "Expert Q&A Support",
    description:
      "যেকোনো প্রশ্ন করে expert guidance-এর মাধ্যমে তোমার confusion দূর করতে পারবে।",
    icon: "chat",
  },
  {
    key: "track-your-progress",
    title: "Track Your Progress",
    description:
      "তোমার learning progress ও exam performance সহজেই দেখতে পারবে।",
    icon: "chart",
  },
  {
    key: "win-a-gift",
    title: "Win a Gift",
    description:
      "তোমাদের উৎসাহিত করতে বিভিন্ন পরীক্ষায় ভালো ফলাফল করলে আমরা আকর্ষণীয় gift দিয়ে থাকি।",
    icon: "gift",
  },
] as const;

const SEED_SUCCESS_CARDS: Array<
  Omit<HomeCard, "key" | "section" | "isActive">
> = [
  {
    title: "Students Guided",
    description: "Students preparing for HSC and medical admission.",
    value: "500+",
    icon: "users",
    order: 1,
  },
  {
    title: "Model Exams",
    description: "Chapter-wise and full model tests across all subjects.",
    value: "40+",
    icon: "exam",
    order: 2,
  },
  {
    title: "Answered Questions",
    description: "Questions resolved by mentors in the Q&A section.",
    value: "200+",
    icon: "graduation",
    order: 3,
  },
  {
    title: "Success Rate",
    description: "Students reporting improved exam preparation.",
    value: "90%",
    icon: "trophy",
    order: 4,
  },
];

type CardRow = {
  card_key: string;
  section: string;
  title: string;
  description: string;
  value: string | null;
  icon: string;
  sort_order: number;
  is_active: number;
};

function mapCard(row: CardRow): HomeCard {
  return {
    key: row.card_key,
    section: row.section === "success" ? "success" : "why",
    title: row.title,
    description: row.description,
    value: row.value ?? null,
    icon: row.icon,
    order: Number(row.sort_order) || 0,
    isActive: row.is_active === 1,
  };
}

async function ensureTable(): Promise<void> {
  await exec(
    `CREATE TABLE IF NOT EXISTS home_cards (
      card_key VARCHAR(64) NOT NULL,
      section VARCHAR(16) NOT NULL DEFAULT 'why',
      title VARCHAR(120) NOT NULL,
      description VARCHAR(255) NOT NULL DEFAULT '',
      value VARCHAR(64) NULL,
      icon VARCHAR(32) NOT NULL DEFAULT 'book',
      sort_order INT NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      UNIQUE KEY uq_home_cards_pk (card_key),
      KEY idx_home_cards_section (section)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
}

let ensureHomeCardsPromise: Promise<void> | null = null;

async function initializeHomeCards(): Promise<void> {
  await ensureTable();
  const rows = await query<{ total: number }[]>(
    "SELECT COUNT(*) AS total FROM home_cards",
  );
  if ((rows[0]?.total ?? 0) === 0) {
    for (const card of SEED_SUCCESS_CARDS) {
      await exec(
        `INSERT IGNORE INTO home_cards
          (card_key, section, title, description, value, icon, sort_order, is_active)
         VALUES (?, 'success', ?, ?, ?, ?, ?, 1)`,
        [slugify(card.title), card.title, card.description, card.value, card.icon, card.order],
      );
    }
  }

  // Keep the Why MediSpark section locked to the seven canonical benefits.
  // Insert missing cards with their defaults, preserve admin-edited text/icons
  // on existing rows, and drop retired or extra "why" cards.
  const keys = WHY_CARD_DEFINITIONS.map((card) => card.key);
  const placeholders = keys.map(() => "?").join(", ");
  await exec(
    `DELETE FROM home_cards WHERE section = 'why' AND card_key NOT IN (${placeholders})`,
    keys,
  );
  for (let index = 0; index < WHY_CARD_DEFINITIONS.length; index += 1) {
    const card = WHY_CARD_DEFINITIONS[index];
    await exec(
      `INSERT INTO home_cards
        (card_key, section, title, description, value, icon, sort_order, is_active)
       VALUES (?, 'why', ?, ?, NULL, ?, ?, 1)
       ON DUPLICATE KEY UPDATE section = 'why', sort_order = VALUES(sort_order)`,
      [card.key, card.title, card.description, card.icon, index + 1],
    );
  }
}

/** Create the table, seed defaults, and keep the Why section canonical. */
export async function ensureHomeCards(): Promise<void> {
  if (!ensureHomeCardsPromise) {
    ensureHomeCardsPromise = initializeHomeCards().catch((error) => {
      ensureHomeCardsPromise = null;
      throw error;
    });
  }
  return ensureHomeCardsPromise;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Cards for one section; activeOnly for the website render. */
export async function fetchHomeCards(
  section: HomeCardSection,
  activeOnly = false,
): Promise<HomeCard[]> {
  if (!isMysqlConfigured) return [];
  try {
    await ensureHomeCards();
    const rows = await query<CardRow[]>(
      `SELECT card_key, section, title, description, value, icon, sort_order, is_active
       FROM home_cards WHERE section = ? ${activeOnly ? "AND is_active = 1" : ""}
       ORDER BY sort_order ASC, title ASC`,
      [section],
    );
    return rows.map(mapCard);
  } catch {
    return [];
  }
}

export type HomeCardInput = {
  section: HomeCardSection;
  title: string;
  description?: string;
  value?: string | null;
  icon?: string;
};

/** Add a new card to a section. */
export async function addHomeCard(input: HomeCardInput): Promise<void> {
  await ensureHomeCards();
  const existing = await fetchHomeCards(input.section);
  const base = slugify(input.title) || `card-${Date.now().toString(36)}`;
  let key = base;
  let suffix = 2;
  while (existing.some((card) => card.key === key)) {
    key = `${base}-${suffix++}`;
  }
  const maxOrder = existing.reduce((max, card) => Math.max(max, card.order), 0);
  await exec(
    `INSERT INTO home_cards
      (card_key, section, title, description, value, icon, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      key,
      input.section,
      input.title,
      input.description?.trim() || "",
      input.value?.trim() || null,
      input.icon ?? "book",
      maxOrder + 1,
    ],
  );
}

export async function updateHomeCard(
  key: string,
  updates: Partial<{
    title: string;
    description: string;
    value: string | null;
    icon: string;
    order: number;
    isActive: boolean;
  }>,
): Promise<boolean> {
  await ensureHomeCards();
  const sets: string[] = [];
  const params: unknown[] = [];
  if (updates.title !== undefined) {
    sets.push("title = ?");
    params.push(updates.title);
  }
  if (updates.description !== undefined) {
    sets.push("description = ?");
    params.push(updates.description);
  }
  if (updates.value !== undefined) {
    sets.push("value = ?");
    params.push(updates.value && updates.value.trim() ? updates.value.trim() : null);
  }
  if (updates.icon !== undefined) {
    sets.push("icon = ?");
    params.push(updates.icon);
  }
  if (updates.order !== undefined) {
    sets.push("sort_order = ?");
    params.push(updates.order);
  }
  if (updates.isActive !== undefined) {
    sets.push("is_active = ?");
    params.push(updates.isActive ? 1 : 0);
  }
  if (sets.length === 0) return false;
  params.push(key);
  const result = await exec(
    `UPDATE home_cards SET ${sets.join(", ")} WHERE card_key = ?`,
    params,
  );
  return result.affectedRows > 0;
}

export async function deleteHomeCard(key: string): Promise<boolean> {
  await ensureHomeCards();
  const result = await exec("DELETE FROM home_cards WHERE card_key = ?", [key]);
  return result.affectedRows > 0;
}
