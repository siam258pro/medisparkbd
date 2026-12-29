export const QA_ICON_KEYS = [
  "bone",
  "heart-pulse",
  "atom",
  "book-open",
  "brain",
  "stethoscope",
  "dna",
  "microscope",
  "flask-conical",
  "activity",
  "pill",
  "syringe",
] as const;

export type QaIconKey = (typeof QA_ICON_KEYS)[number];

export const QA_ICON_OPTIONS: Array<{ key: QaIconKey; label: string }> = [
  { key: "bone", label: "Bone / Anatomy" },
  { key: "heart-pulse", label: "Heart / Physiology" },
  { key: "atom", label: "Molecule / Biochemistry" },
  { key: "book-open", label: "Book / Guideline" },
  { key: "brain", label: "Brain / Neurology" },
  { key: "stethoscope", label: "Stethoscope / Medicine" },
  { key: "dna", label: "DNA / Genetics" },
  { key: "microscope", label: "Microscope / Lab" },
  { key: "flask-conical", label: "Flask / Chemistry" },
  { key: "activity", label: "Activity / Vitals" },
  { key: "pill", label: "Pill / Pharmacology" },
  { key: "syringe", label: "Syringe / Vaccines" },
];

export const DEFAULT_QA_ICON: QaIconKey = "stethoscope";

export function isQaIconKey(value: unknown): value is QaIconKey {
  return typeof value === "string" && (QA_ICON_KEYS as readonly string[]).includes(value);
}

/** Pick a meaningful Lucide icon key from the subject name. */
export function autoQaSubjectIcon(name: string): QaIconKey {
  const value = (name || "").toLowerCase();
  if (/(anatomy|skeletal|skeleton|bone|osteology|histology)/.test(value)) return "bone";
  if (/(physiolog|cardio|heart|circulat|vital)/.test(value)) return "heart-pulse";
  if (/(biochem|chem|molecul|metabol|enzyme|genetic)/.test(value)) return "atom";
  if (/(guideline|guide|instruction|manual|rule|help)/.test(value)) return "book-open";
  if (/(neuro|brain)/.test(value)) return "brain";
  if (/(microbio|microscope|patholog|lab)/.test(value)) return "microscope";
  if (/(pharma|drug|medicine|pill)/.test(value)) return "pill";
  if (/(immun|vaccin|syringe)/.test(value)) return "syringe";
  if (/(dna|gene)/.test(value)) return "dna";
  return DEFAULT_QA_ICON;
}
