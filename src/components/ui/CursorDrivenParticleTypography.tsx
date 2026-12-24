"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface TextPart {
  text: string;
  color: string;
}

export interface CursorDrivenParticleTypographyProps {
  className?: string;
  text?: string;
  parts?: TextPart[];
  fontSize?: number;
  fontFamily?: string;
  particleSize?: number;
  particleDensity?: number;
  dispersionStrength?: number;
  returnSpeed?: number;
  color?: string;
}

class Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  dispersion: number;
  returnSpd: number;
  isAmbient: boolean;
  driftX: number;
  driftY: number;
  opacity: number;

  constructor(
    x: number,
    y: number,
    size: number,
    color: string,
    dispersion: number,
    returnSpd: number,
    isAmbient: boolean = false
  ) {
    this.x = x + (Math.random() - 0.5) * 10;
    this.y = y + (Math.random() - 0.5) * 10;
    this.originX = x;
    this.originY = y;
    this.vx = (Math.random() - 0.5) * 5;
    this.vy = (Math.random() - 0.5) * 5;
    this.size = size;
    this.color = color;
    this.dispersion = dispersion;
    this.returnSpd = returnSpd;
    this.isAmbient = isAmbient;
    this.driftX = (Math.random() - 0.5) * 0.2;
    this.driftY = (Math.random() - 0.5) * 0.2;
    this.opacity = isAmbient ? 0.2 + Math.random() * 0.5 : 1;
  }

  update(mouseX: number, mouseY: number, now: number) {
    const dx = mouseX - this.x;
    const dy = mouseY - this.y;
    const distSq = dx * dx + dy * dy;
    const interactionRadius = 120;

    if (
      distSq < interactionRadius * interactionRadius &&
      distSq > 0.01 &&
      mouseX !== -1000 &&
      mouseY !== -1000
    ) {
      const distance = Math.sqrt(distSq);
      const force = (interactionRadius - distance) / interactionRadius;
      const push = force * this.dispersion;
      this.vx -= (dx / distance) * push;
      this.vy -= (dy / distance) * push;
    }

    if (this.isAmbient) {
      this.vx = (this.vx + this.driftX) * 0.96;
      this.vy = (this.vy + this.driftY) * 0.96;

      const ox = this.x - this.originX;
      const oy = this.y - this.originY;
      if (ox * ox + oy * oy > 10000) {
        this.vx -= ox * 0.002;
        this.vy -= oy * 0.002;
      }

      if (Math.random() > 0.98) {
        this.driftX = (Math.random() - 0.5) * 0.2;
        this.driftY = (Math.random() - 0.5) * 0.2;
      }

      this.opacity = 0.3 + Math.abs(Math.sin(now * 0.001)) * 0.4;
      this.size = 0.8 + Math.abs(Math.sin(now * 0.002)) * 0.6;
    } else {
      this.vx = (this.vx + (this.originX - this.x) * this.returnSpd) * 0.85;
      this.vy = (this.vy + (this.originY - this.y) * this.returnSpd) * 0.85;

      const ox = this.x - this.originX;
      const oy = this.y - this.originY;
      if (ox * ox + oy * oy < 1 && Math.random() > 0.99) {
        this.vx += (Math.random() - 0.5) * 0.05;
        this.vy += (Math.random() - 0.5) * 0.05;
      }
    }

    this.x += this.vx;
    this.y += this.vy;
  }
}

export function CursorDrivenParticleTypography({
  className,
  text,
  parts,
  fontSize = 120,
  fontFamily = "Inter, sans-serif",
  particleSize = 1.5,
  particleDensity = 6,
  dispersionStrength = 15,
  returnSpeed = 0.08,
  color,
}: CursorDrivenParticleTypographyProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // Do NOT pass willReadFrequently on the display canvas — let it stay GPU-accelerated!
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number | null = null;
    let resizeTimer: number | null = null;
    let disposed = false;
    let isVisible = true;
    let isTabVisible = document.visibilityState === "visible";
    let particles: Particle[] = [];

    let mouseX = -1000;
    let mouseY = -1000;

    let containerWidth = 0;
    let containerHeight = 0;
    let canvasWidth = 0;
    let canvasHeight = 0;
    let buffer = 150;
    let lastInitWidth = 0;

    const init = () => {
      if (disposed || !container) return;

      const nextW = container.clientWidth;
      const nextH = container.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;

      containerWidth = nextW;
      containerHeight = nextH;
      lastInitWidth = nextW;

      const isMobile = nextW < 768;
      // Smaller overflow buffer & capped DPR on mobile keeps canvas RAM ~6x lower
      buffer = isMobile ? 56 : 150;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

      canvasWidth = containerWidth + buffer * 2;
      canvasHeight = containerHeight + buffer * 2;

      canvas.width = Math.round(canvasWidth * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      canvas.style.width = `${canvasWidth}px`;
      canvas.style.height = `${canvasHeight}px`;
      canvas.style.position = "absolute";
      canvas.style.left = `-${buffer}px`;
      canvas.style.top = `-${buffer}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const computedStyle = window.getComputedStyle(container);
      const textColor = color || computedStyle.color || "#000000";

      const offCanvas = document.createElement("canvas");
      offCanvas.width = canvas.width;
      offCanvas.height = canvas.height;
      const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
      if (!offCtx) return;

      offCtx.scale(dpr, dpr);
      let effectiveFontSize = fontSize;
      if (containerWidth < 480) effectiveFontSize = fontSize * 0.6;
      else if (containerWidth < 768) effectiveFontSize = fontSize * 0.8;

      offCtx.font = `bold ${effectiveFontSize}px ${fontFamily}`;
      offCtx.textBaseline = "middle";

      const rawParts: TextPart[] =
        parts || (text ? [{ text, color: textColor }] : []);

      const lines: { parts: TextPart[]; width: number }[] = [];
      let currentLineParts: TextPart[] = [];
      let currentLineWidth = 0;
      const maxWidth = containerWidth * 0.95;

      rawParts.forEach((part) => {
        const words = part.text.split(/(\s+)/);
        words.forEach((word) => {
          if (word === "") return;
          const wordWidth = offCtx.measureText(word).width;

          if (
            currentLineWidth + wordWidth > maxWidth &&
            currentLineParts.length > 0 &&
            word.trim() !== ""
          ) {
            lines.push({ parts: currentLineParts, width: currentLineWidth });
            currentLineParts = [];
            currentLineWidth = 0;
          }

          currentLineParts.push({ text: word, color: part.color });
          currentLineWidth += wordWidth;
        });
      });
      if (currentLineParts.length > 0) {
        lines.push({ parts: currentLineParts, width: currentLineWidth });
      }

      const lineHeight = effectiveFontSize * 1.1;
      const totalHeight = lines.length * lineHeight;
      const startY =
        (containerHeight - totalHeight) / 2 + effectiveFontSize / 2 + buffer;

      lines.forEach((line, lineIndex) => {
        let currentX = (containerWidth - line.width) / 2 + buffer;
        const currentY = startY + lineIndex * lineHeight;

        line.parts.forEach((part) => {
          offCtx.fillStyle = part.color;
          offCtx.fillText(part.text, currentX, currentY);
          currentX += offCtx.measureText(part.text).width;
        });
      });

      const textCoordinates = offCtx.getImageData(
        0,
        0,
        offCanvas.width,
        offCanvas.height
      );
      // Immediately release temporary offscreen backing store memory
      offCanvas.width = 0;
      offCanvas.height = 0;

      particles = [];
      const effectiveDensity = isMobile ? Math.max(particleDensity, 3.6) : particleDensity;
      const step = Math.max(1, Math.floor(effectiveDensity * dpr));

      for (let y = 0; y < textCoordinates.height; y += step) {
        for (let x = 0; x < textCoordinates.width; x += step) {
          const index = (y * textCoordinates.width + x) * 4;
          const alpha = textCoordinates.data[index + 3] || 0;

          if (alpha > 128) {
            const r = textCoordinates.data[index];
            const g = textCoordinates.data[index + 1];
            const b = textCoordinates.data[index + 2];
            particles.push(
              new Particle(
                x / dpr,
                y / dpr,
                particleSize,
                `rgb(${r},${g},${b})`,
                dispersionStrength,
                returnSpeed,
                false
              )
            );
          }
        }
      }

      const ambientCount = isMobile ? 28 : 60;
      const baseLen = particles.length;
      for (let i = 0; i < ambientCount; i++) {
        const randomBase = particles[Math.floor(Math.random() * baseLen)];
        if (randomBase) {
          particles.push(
            new Particle(
              randomBase.originX,
              randomBase.originY,
              particleSize * 0.8,
              randomBase.color,
              dispersionStrength,
              returnSpeed,
              true
            )
          );
        }
      }
    };

    const stopLoop = () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    };

    const animate = () => {
      if (disposed || !isVisible || !isTabVisible) {
        animationFrameId = null;
        return;
      }
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);
      const now = Date.now();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.update(mouseX, mouseY, now);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      animationFrameId = requestAnimationFrame(animate);
    };

    const startLoop = () => {
      if (disposed || !isVisible || !isTabVisible || animationFrameId !== null) return;
      animationFrameId = requestAnimationFrame(animate);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouseX = e.clientX - rect.left + buffer;
      mouseY = e.clientY - rect.top + buffer;
    };

    const handleMouseLeave = () => {
      mouseX = -1000;
      mouseY = -1000;
    };

    const handleVisibility = () => {
      isTabVisible = document.visibilityState === "visible";
      if (isTabVisible && isVisible) startLoop();
      else stopLoop();
    };

    const timeoutId = window.setTimeout(() => {
      init();
      startLoop();
    }, 80);

    // Ignore vertical-only resizes caused by Android Chrome address bar collapse during scrolling
    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width <= 0 || Math.abs(width - lastInitWidth) < 4) return;
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        init();
        startLoop();
      }, 150);
    });
    resizeObserver.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible && isTabVisible) startLoop();
        else stopLoop();
      },
      { rootMargin: "120px" }
    );
    io.observe(container);

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    canvas.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      disposed = true;
      window.clearTimeout(timeoutId);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      stopLoop();
      io.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [
    text,
    fontSize,
    fontFamily,
    particleSize,
    particleDensity,
    dispersionStrength,
    returnSpeed,
    color,
    parts,
    className,
  ]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "w-full h-full min-h-[400px] flex items-center justify-center relative touch-none overflow-visible",
        className
      )}
    >
      <canvas ref={canvasRef} className="block pointer-events-none" />
    </div>
  );
}
