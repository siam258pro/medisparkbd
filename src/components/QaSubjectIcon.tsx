import {
  Activity,
  Atom,
  Bone,
  BookOpen,
  Brain,
  Dna,
  FlaskConical,
  HeartPulse,
  Microscope,
  Pill,
  Stethoscope,
  Syringe,
  type LucideIcon,
} from "lucide-react";
import { autoQaSubjectIcon, isQaIconKey, type QaIconKey } from "@/lib/qa-icons";

const ICONS: Record<QaIconKey, LucideIcon> = {
  bone: Bone,
  "heart-pulse": HeartPulse,
  atom: Atom,
  "book-open": BookOpen,
  brain: Brain,
  stethoscope: Stethoscope,
  dna: Dna,
  microscope: Microscope,
  "flask-conical": FlaskConical,
  activity: Activity,
  pill: Pill,
  syringe: Syringe,
};

export default function QaSubjectIcon({
  name,
  icon,
  className = "h-6 w-6",
}: {
  name: string;
  icon?: string | null;
  className?: string;
}) {
  const key = isQaIconKey(icon) ? icon : autoQaSubjectIcon(name);
  const Icon = ICONS[key];
  return <Icon className={className} strokeWidth={1.8} aria-hidden="true" />;
}
