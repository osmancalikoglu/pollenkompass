"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "./icons";

/** Dashboard'a giriş yapınca kısa süreliğine görünüp nazikçe kaybolan karşılama mesajı. */
export default function WelcomeBanner({ name }: { name: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const isWelcomeShown = sessionStorage.getItem("isWelcomeShown") === "true";
    if (isWelcomeShown) return;
    const openHandle = requestAnimationFrame(() => {
      setOpen(true);
      sessionStorage.setItem("isWelcomeShown", "true");
    });
    const closeHandle = setTimeout(() => setOpen(false), 4200);
    return () => {
      cancelAnimationFrame(openHandle);
      clearTimeout(closeHandle);
    };
  }, []);

  return (
    <div className={`welcome-collapse mt-3 ${open ? "open" : ""}`}>
      <div>
        <div className="flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-navy-950">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-950/10">
            <CheckIcon size={13} />
          </span>
          <p className="text-[13.5px] font-semibold">Willkommen, {name}!</p>
        </div>
      </div>
    </div>
  );
}
