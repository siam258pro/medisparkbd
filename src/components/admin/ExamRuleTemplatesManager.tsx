"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminGate, inputClass, labelClass } from "@/components/admin/admin-ui";
import { AccessLoading } from "@/components/auth/AccessGuard";
import type { RuleTemplateKey } from "@/lib/exam-rule-templates";

type Rule = { id: number | null; title: string; text: string };

const TABS: Array<{ key: RuleTemplateKey; label: string; hint: string }> = [
  { key: "academic", label: "Academic", hint: "No negative marking, no second-timer." },
  { key: "medical", label: "Medical", hint: "Negative marking + second-timer penalty." },
  { key: "university", label: "Varsity", hint: "Negative marking, no second-timer." },
];

/**
 * Admin → Exam Rules — central rule contents for the 3 exam types.
 * Exam create only SELECTS Academic/Medical/Varsity; the texts live here.
 */
export default function ExamRuleTemplatesManager() {
  const gate = useAdminGate();
  const [tab, setTab] = useState<RuleTemplateKey>("academic");
  const [lang, setLang] = useState<"bangla" | "english">("bangla");
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftText, setDraftText] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    if (!gate.ready) return;
    setLoadError(false);
    setRules(null);
    setShowAdd(false);
    setEditingRule(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/exam-rule-templates?template=${tab}&lang=${lang}`, {
        cache: "no-store",
        headers: gate.headers,
      });
      const data = (await res.json()) as { rules?: Rule[] };
      if (!res.ok) throw new Error("load");
      setRules(data.rules ?? []);
    } catch {
      setLoadError(true);
    }
  }, [gate.ready, gate.headers, tab, lang]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  function startAdd() {
    setEditingRule(null);
    setDraftTitle("");
    setDraftText("");
    setShowAdd(true);
    setError(null);
  }

  function startEdit(rule: Rule) {
    setEditingRule(rule);
    setDraftTitle(rule.title);
    setDraftText(rule.text);
    setShowAdd(true);
    setError(null);
  }

  async function saveRule() {
    if (!draftText.trim()) {
      setError("Rule text is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/exam-rule-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ template: tab, lang, id: editingRule?.id ?? undefined, title: draftTitle.trim(), text: draftText.trim() }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; rules?: Rule[] } | null;
      if (!res.ok || !data) {
        setError(data?.error ?? "Failed to save the rule.");
        return;
      }
      setRules(data.rules ?? []);
      setShowAdd(false);
      setEditingRule(null);
      setDraftTitle("");
      setDraftText("");
    } finally {
      setBusy(false);
    }
  }

  async function removeRule(id: number) {
    if (!window.confirm("Delete this rule?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/exam-rule-templates", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ template: tab, lang, id }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; rules?: Rule[] } | null;
      if (!res.ok || !data?.rules) {
        setError(data?.error ?? "Failed to delete the rule.");
        return;
      }
      setRules(data.rules);
    } catch {
      setError("Failed to delete the rule.");
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, direction: -1 | 1) {
    if (!rules) return;
    const target = index + direction;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules];
    [next[index], next[target]] = [next[target], next[index]];
    const ids = next.map((r) => r.id).filter((id): id is number => id !== null);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/exam-rule-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ template: tab, lang, order: ids }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; rules?: Rule[] } | null;
      if (!res.ok || !data?.rules) {
        setError(data?.error ?? "Failed to reorder rules.");
        return;
      }
      setRules(data.rules);
    } catch {
      setError("Failed to reorder rules.");
    } finally {
      setBusy(false);
    }
  }

  if (!gate.ready) {
    return (
      <section className="mx-auto max-w-4xl px-3 py-10 sm:px-6">
        <AccessLoading label="অ্যাডমিন চেক হচ্ছে…" />
      </section>
    );
  }
  if (gate.denied) {
    return (
      <section className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8">
          <p className="text-lg font-extrabold text-red-600">অ্যাডমিন লগইন লাগবে</p>
        </div>
      </section>
    );
  }

  const active = TABS.find((t) => t.key === tab)!;

  return (
    <section className="mx-auto max-w-4xl px-3 py-6 sm:px-6 sm:py-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#d61532] admin-dark:text-[#f4a3ae]">Admin · Exams</p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#111113] sm:text-3xl admin-dark:text-white">Exam Rules</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 admin-dark:text-[#a1a1aa]">
          ৩ ধরনের পরীক্ষার নিয়ম এখান থেকে বদলান। Exam create-এর সময় শুধু type সিলেক্ট করা হয় — লেখা আসে এখান থেকে।
        </p>
      </header>

      <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-neutral-200 p-1.5 admin-dark:border-zinc-700">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${
              tab === t.key
                ? "bg-primary-600 text-white shadow"
                : "text-slate-500 hover:bg-slate-100 admin-dark:text-slate-300 admin-dark:hover:bg-zinc-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">{active.label}: {active.hint}</p>

      <div className="mt-3 flex gap-2">
        {(["bangla", "english"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm font-extrabold transition ${
              lang === l
                ? "border-primary-600 bg-primary-600 text-white shadow"
                : "border-neutral-200 text-slate-500 hover:bg-slate-100 admin-dark:border-zinc-700 admin-dark:text-slate-300 admin-dark:hover:bg-zinc-800"
            }`}
          >
            {l === "bangla" ? "বাংলা" : "English"}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">
        {lang === "bangla" ? "Bangla Version-এর student-রা এই নিয়মগুলো দেখবে।" : "English Version-এর student-রা এই নিয়মগুলো দেখবে।"}
      </p>

      <div className="mt-4 rounded-2xl border border-neutral-200 p-4 admin-dark:border-zinc-700">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-extrabold uppercase tracking-wide text-[#111113] admin-dark:text-zinc-100">
            {active.label} Rules ({lang === "bangla" ? "বাংলা" : "English"})
          </h4>
          {!showAdd && (
            <button
              type="button"
              onClick={startAdd}
              className="shrink-0 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-bold text-primary-600 transition hover:border-primary-500 admin-dark:border-zinc-700"
            >
              + Add Rule
            </button>
          )}
        </div>

        {rules === null && !loadError && <p className="mt-4 text-xs text-slate-500">Loading rules…</p>}
        {busy && rules !== null && <p className="mt-2 text-xs text-slate-500">Saving…</p>}
        {error && !showAdd && <p className="mt-2 text-xs font-semibold text-red-500">{error}</p>}
        {loadError && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-red-500">Something went wrong.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-2 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-bold admin-dark:border-zinc-700"
            >
              Try Again
            </button>
          </div>
        )}
        {rules !== null && !loadError && rules.length === 0 && !showAdd && (
          <p className="mt-4 rounded-xl border border-dashed border-neutral-200 p-4 text-center text-xs text-slate-500 admin-dark:border-zinc-700">
            No rules yet — add the first one.
          </p>
        )}
        {rules !== null && rules.length > 0 && (
          <ul className="mt-4 space-y-2">
            {rules.map((rule, index) => (
              <li key={rule.id ?? index} className="flex items-start justify-between gap-3 rounded-xl border border-neutral-200 p-3 admin-dark:border-zinc-700">
                <div className="min-w-0 flex-1">
                  {rule.title && <p className="text-xs font-bold text-[#111113] admin-dark:text-zinc-100">{index + 1}. {rule.title}</p>}
                  <p className="text-xs leading-relaxed text-slate-500 admin-dark:text-slate-400">
                    {rule.title ? "" : `${index + 1}. `}{rule.text}
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="flex flex-col gap-0.5">
                    <button type="button" disabled={busy || index === 0} aria-label={`Move rule ${index + 1} up`} onClick={() => void move(index, -1)} className="rounded border border-neutral-200 px-1.5 text-[10px] text-slate-500 disabled:opacity-30 admin-dark:border-zinc-700">↑</button>
                    <button type="button" disabled={busy || index === rules.length - 1} aria-label={`Move rule ${index + 1} down`} onClick={() => void move(index, 1)} className="rounded border border-neutral-200 px-1.5 text-[10px] text-slate-500 disabled:opacity-30 admin-dark:border-zinc-700">↓</button>
                  </span>
                  <button type="button" disabled={busy} onClick={() => startEdit(rule)} className="rounded-lg border border-neutral-200 px-2 py-1 text-[11px] font-bold text-zinc-600 disabled:opacity-40 admin-dark:border-zinc-700 admin-dark:text-zinc-300">Edit</button>
                  <button type="button" disabled={busy} aria-label="Delete rule" onClick={() => rule.id !== null && void removeRule(rule.id)} className="rounded-lg border border-red-200 px-2 py-1 text-[11px] font-bold text-red-500 disabled:opacity-40 admin-dark:border-red-900">✕</button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {showAdd && (
          <div className="mt-4 space-y-3 rounded-xl border border-primary-500/40 bg-primary-500/5 p-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-primary-600">{editingRule ? "Edit Rule" : "New Rule"}</p>
            <div>
              <label className={`${labelClass} mb-1 block`} htmlFor={`tpl-rule-title-${tab}`}>Title (optional)</label>
              <input id={`tpl-rule-title-${tab}`} className={inputClass} value={draftTitle} placeholder="e.g. Negative Marking" onChange={(e) => setDraftTitle(e.target.value)} />
            </div>
            <div>
              <label className={`${labelClass} mb-1 block`} htmlFor={`tpl-rule-text-${tab}`}>Rule Text</label>
              <textarea id={`tpl-rule-text-${tab}`} className={`${inputClass} min-h-[70px]`} value={draftText} placeholder="Each wrong answer deducts 0.25 marks…" onChange={(e) => setDraftText(e.target.value)} />
            </div>
            {error && <p className="text-xs font-semibold text-red-500">{error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void saveRule()} className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-700 disabled:opacity-50">
                {busy ? "Saving…" : editingRule ? "Update Rule" : "Add Rule"}
              </button>
              <button type="button" onClick={() => { setShowAdd(false); setEditingRule(null); setError(null); }} className="rounded-lg border border-neutral-200 px-4 py-2 text-xs font-bold text-zinc-600 admin-dark:border-zinc-700 admin-dark:text-zinc-300">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
