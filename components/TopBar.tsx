import { LogoMark } from "./icons";

export default function TopBar({
  title,
  brand,
  place,
  children,
}: {
  title?: string;
  brand?: boolean;
  place?: string;
  /** TopBar'ın mevcut satırının hemen altında açılıp kapanan içerik (örn. karşılama mesajı). */
  children?: React.ReactNode;
}) {
  return (
    <header
      className="sticky top-0 z-10 bg-navy-900 px-5 pb-4 text-cream-50"
      style={{ paddingTop: "calc(var(--safe-top) + 20px)" }}
    >
      <div className="flex items-center gap-2.5">
        {brand ? (
          <div className="flex items-center gap-2">
            <div className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-navy-950">
              <LogoMark size={14} />
            </div>
            <div>
              <div className="font-display text-base font-bold leading-none">Pollenkompass</div>
              {place && <div className="mt-0.5 font-mono text-[11px] text-cream-50/60">{place}</div>}
            </div>
          </div>
        ) : (
          <h2 className="font-display text-xl font-bold">{title}</h2>
        )}
      </div>
      {children}
    </header>
  );
}
