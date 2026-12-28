"use client";

import { ReactNode } from "react";

interface ContextCardProps {
  title: string;
  instruction: string;
  className?: string;
  children?: ReactNode;
  variant?: "default" | "compact" | "with-action";
}

export default function ContextCard({
  title,
  instruction,
  className = "",
  children,
  variant = "default",
}: ContextCardProps) {
  const padding =
    variant === "with-action"
      ? "px-5 py-6 sm:px-8 sm:py-7"
      : "px-5 py-5 sm:px-8 sm:py-6";

  return (
    <header
      className={`relative mb-4 overflow-hidden rounded-2xl border border-ink/10 bg-dark-900 text-center shadow-sm ${padding} ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-medical-cross opacity-70" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-600/40 to-transparent" />
      <h1 className="relative font-display text-2xl font-bold tracking-tight text-heading sm:text-3xl">
        {title}
      </h1>
      <p className="relative mx-auto mt-2 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-[15px]">
        {instruction}
      </p>
      {children && <div className="relative mt-4">{children}</div>}
    </header>
  );
}
