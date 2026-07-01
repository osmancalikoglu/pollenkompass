"use client";

import { useEffect } from "react";

/** iOS'ta pinch/edge-swipe jestlerinin sızmasına karşı ekstra güvenlik — viewport meta'nın üstüne. */
export default function NativeShell() {
  useEffect(() => {
    const preventGesture = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", preventGesture);
    return () => document.removeEventListener("gesturestart", preventGesture);
  }, []);

  return null;
}
