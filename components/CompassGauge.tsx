"use client";

import { useEffect, useRef } from "react";

/** Ana ekrandaki "Rausgehen-Score" göstergesi — logodaki bükülmüş yaprak/iğne motifini tekrar eder. */
export default function CompassGauge({ score }: { score: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const r = 92;

    ctx.clearRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(35,41,31,0.10)";
    ctx.lineWidth = 8;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = r - 14;
      const outer = r - 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.strokeStyle = "rgba(35,41,31,0.22)";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    const angle = (50 - score) * 0.9 * (Math.PI / 180);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    function leaf(len: number, w1: number, w2: number, color: string, alpha: number) {
      ctx!.beginPath();
      ctx!.moveTo(0, -len);
      ctx!.bezierCurveTo(w1, -len * 0.55, w2, -len * 0.18, 0, 0);
      ctx!.bezierCurveTo(-w2, -len * 0.18, -w1, -len * 0.55, 0, -len);
      ctx!.closePath();
      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = color;
      ctx!.fill();
      ctx!.globalAlpha = 1;
    }

    leaf(74, 26, 10, "#D9A62E", 1);
    leaf(74, 15, 6, "#E8BE5C", 0.85);
    ctx.save();
    ctx.rotate(Math.PI);
    leaf(74, 26, 10, "#C1502E", 1);
    leaf(74, 15, 6, "#A83F22", 0.85);
    ctx.restore();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1B2A33";
    ctx.stroke();
  }, [score]);

  return <canvas ref={canvasRef} className="block" aria-hidden />;
}
