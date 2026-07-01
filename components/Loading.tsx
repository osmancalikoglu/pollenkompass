"use client";

export default function Loading({ pageLoading }: { pageLoading?: boolean }) {
  if (!pageLoading) return null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 bg-navy-950 py-24 text-cream-50">
      <div className="relative h-16 w-16 animate-[spin_1.6s_linear_infinite] motion-reduce:animate-none">
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(237,239,231,0.18)" strokeWidth="1.4" />
          <path d="M12 2c3 3.4 2.4 8.2 0 10-2.4-1.8-3-6.6 0-10z" fill="#D9A62E" />
          <path d="M12 22c3-3.4 2.4-8.2 0-10-2.4 1.8-3 6.6 0 10z" fill="#C1502E" />
        </svg>
      </div>
      <p className="font-display text-sm font-semibold tracking-wide text-cream-50/70">
        Pollenkompass wird geladen…
      </p>
    </div>
  );
}
