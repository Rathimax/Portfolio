'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import * as THREE from 'three';
import { ArrowUpRight, ExternalLink, Github } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface WarpCarouselProject {
  id: string | number;
  legacyId?: number;
  title: string;
  description: string;
  image: string;
  tags: string[];
  githubUrl?: string;
  liveUrl?: string;
  accentHex?: string;
  altHex?: string;
}

interface WarpCarouselProps {
  projects: WarpCarouselProject[];
  onExplore: (project: WarpCarouselProject, cardEl: HTMLDivElement | null) => void;
  className?: string;
}

interface AccentPalette {
  /** Primary glow RGB triplet e.g. "56, 189, 248" */
  glow: string;
  /** Secondary prism/rim RGB triplet */
  rim: string;
  /** Secondary vibrant gradient stop hex for card aura */
  altHex: string;
  /** Primary hex accent */
  hex: string;
}

const PROJECT_ACCENTS: Record<number, AccentPalette> = {
  11: { glow: '34, 211, 238', rim: '59, 130, 246', hex: '#22d3ee', altHex: '#1d4ed8' }, // DockFlow AI
  1: { glow: '212, 119, 107', rim: '34, 211, 238', hex: '#d4776b', altHex: '#0ea5e9' }, // Portfolio Website
  2: { glow: '168, 85, 247', rim: '236, 72, 153', hex: '#a855f7', altHex: '#ec4899' }, // ThinkAI Chatbot
  3: { glow: '14, 165, 233', rim: '244, 114, 182', hex: '#0ea5e9', altHex: '#6366f1' }, // City Guard
  4: { glow: '56, 189, 248', rim: '34, 211, 238', hex: '#38bdf8', altHex: '#0284c7' }, // Weather Forecast v3
  5: { glow: '139, 92, 246', rim: '34, 211, 238', hex: '#8b5cf6', altHex: '#c026d3' }, // Space Shooter
  6: { glow: '245, 158, 11', rim: '239, 68, 68', hex: '#f59e0b', altHex: '#b45309' }, // Beige & Beans Cafe
  7: { glow: '249, 115, 22', rim: '16, 185, 129', hex: '#f97316', altHex: '#10b981' }, // FitTrack
  8: { glow: '20, 184, 166', rim: '99, 102, 241', hex: '#14b8a6', altHex: '#6366f1' }, // Habit Tracker iOS
};

const DEFAULT_ACCENT: AccentPalette = {
  glow: '212, 119, 107',
  rim: '34, 211, 238',
  hex: '#d4776b',
  altHex: '#0ea5e9',
};

function wrapMod(value: number, count: number): number {
  return ((value % count) + count) % count;
}

function shortestDiff(index: number, position: number, count: number): number {
  let diff = wrapMod(index - position, count);
  if (diff > count / 2) diff -= count;
  return diff;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexToRgbTriplet(hex: string | undefined, fallback: string): string {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, "");
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function resolveProjectAccent(project: WarpCarouselProject): AccentPalette {
  const numericKey =
    typeof project.id === "number"
      ? project.id
      : typeof project.legacyId === "number"
      ? project.legacyId
      : undefined;
  const base =
    (numericKey !== undefined ? PROJECT_ACCENTS[numericKey] : undefined) ??
    DEFAULT_ACCENT;
  if (project.accentHex || project.altHex) {
    const hex = project.accentHex || base.hex;
    const altHex = project.altHex || base.altHex;
    return {
      hex,
      altHex,
      glow: hexToRgbTriplet(hex, base.glow),
      rim: hexToRgbTriplet(altHex, base.rim),
    };
  }
  return base;
}

function rgbTripletToVec3(triplet: string): THREE.Vector3 {
  const parts = triplet.split(',').map((n) => parseFloat(n.trim()) / 255);
  return new THREE.Vector3(parts[0] ?? 0.2, parts[1] ?? 0.8, parts[2] ?? 1.0);
}

// ── GLSL Shaders: Wide-Lens Hyperbolic Warp + RGB Light Bending + Mirrored Backs ──
const VERTEX_SHADER = /* glsl */ `
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uCardX;
  uniform float uCardW;
  uniform float uCardH;
  uniform float uPadScale;
  uniform float uRotY;
  uniform float uVelWarp;
  uniform float uReduced;

  varying vec2 vUv;
  varying float vWarp;
  varying float vCorner;
  varying float vSignedNx;
  varying float vIsBack;
  varying float vOuterSide;

  void main() {
    vUv = uv;

    // Scale unit plane directly into CSS pixel space inside the vertex shader
    // (mesh itself keeps scale = 1 so uCardX stays in exact pixel coordinates!)
    vec3 local = vec3(
      position.x * uCardW * uPadScale,
      position.y * uCardH * uPadScale,
      0.0
    );

    // 3D rotation around card Y axis (turns gracefully into mirrored prism back when exiting)
    float cosR = cos(uRotY);
    float sinR = sin(uRotY);
    float rx = local.x * cosR;
    float rz = local.x * sinR;

    // Full 3D perspective during mid-gap flip, smoothly flattening once seated on the
    // center or side wings so the inner vertical edge stays 100% razor-straight (no ">" bow!)
    float midTurn = abs(sinR);
    float persp = 1.0 / (1.0 + (rz * midTurn) / (uCardW * 4.4));
    vec2 pos = vec2(uCardX + rx * persp, local.y * persp);

    // Normalized horizontal viewport coordinate (-1 left edge .. +1 right edge)
    float nx = pos.x / max(uHalfW, 1.0);
    float absNx = abs(nx);

    // Keep the inner 50% of each visible side card completely FLAT and STRAIGHT
    // (absNx <= 0.80), then bend only the outer 50% into the concave trumpet flare (0.80 -> 0.99)
    float rawZone = smoothstep(0.80, 0.99, absNx);
    float trumpet = rawZone * rawZone * (3.0 - 2.0 * rawZone);

    // Velocity kick amplifies the flare dynamically on brisk flicks
    float velBoost = 1.0 + abs(uVelWarp) * 0.28;
    float warpAmt = uReduced > 0.5 ? 0.0 : clamp(trumpet * velBoost, 0.0, 1.15);

    // Symmetric top/bottom trumpet flare (no horizontal waistPinch, so inner edge never bows!)
    float yNorm = clamp((uv.y - 0.5) * uPadScale * 2.0, -1.0, 1.0);
    float targetHalfH = uHalfH * 0.78;
    float maxStretchY = max(1.0, targetHalfH / max(uCardH * 0.5, 1.0));
    float stretchY = mix(1.0, maxStretchY, clamp(warpAmt, 0.0, 1.0));
    pos.y *= stretchY;

    // Very subtle outward sweep strictly in the flared outer shoulder (absNx > 0.70)
    float curveSign = nx >= 0.0 ? 1.0 : -1.0;
    float cornerY = abs(yNorm);
    pos.x += curveSign * (rawZone * rawZone) * (uHalfW * 0.06) * (uReduced > 0.5 ? 0.0 : 1.0);

    vWarp = clamp(warpAmt, 0.0, 1.0);
    vCorner = smoothstep(0.32, 1.0, cornerY) * vWarp;
    vSignedNx = nx;
    vIsBack = cosR < 0.0 ? 1.0 : 0.0;
    vOuterSide = smoothstep(0.0, 1.0, rawZone);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform vec3 uRim;
  uniform float uPadScale;
  uniform float uOpacity;
  uniform float uFocus;
  uniform float uChromaActive;
  uniform float uVelWarp;
  uniform float uTime;

  varying vec2 vUv;
  varying float vWarp;
  varying float vCorner;
  varying float vSignedNx;
  varying float vIsBack;
  varying float vOuterSide;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  // Smooth spectral weight curve across visible wavelengths (0 = red .. 1 = violet)
  // Using explicit squares instead of pow(negative, 2.0) to avoid NaN in Safari/Metal GLSL
  vec3 spectralWeight(float t) {
    float rD = (t - 0.18) * 3.3;
    float gD = (t - 0.50) * 3.2;
    float bD = (t - 0.82) * 3.3;
    return vec3(exp(-(rD * rD)), exp(-(gD * gD)), exp(-(bD * bD)));
  }

  void main() {
    // Remap oversized quad UV to card UV [0, 1] inside padded glow canvas
    vec2 cardUv = (vUv - 0.5) * uPadScale + 0.5;

    // Rounded-rectangle SDF in card UV space (curves smoothly with vertex shader)
    vec2 centered = cardUv - 0.5;
    float cornerR = 0.088;
    float sdf = sdRoundBox(centered, vec2(0.5), cornerR);

    // Crisp anti-aliased silhouette mask
    float aa = max(fwidth(sdf), 0.0028);
    float bodyMask = 1.0 - smoothstep(-aa, aa, sdf);

    // Vertex-space cos(uRotY) < 0 already mirrors the side card horizontally
    float edgeSign = vSignedNx >= 0.0 ? 1.0 : -1.0;

    // Subtle curved-glass barrel UV pull (keeps artwork readable & natural, zero harsh smear!)
    // Guard pow() base away from 0 to avoid NaN in Safari/Metal GLSL
    vec2 refractedUv = cardUv;
    float radial = dot(centered, centered);
    float safeWarp = max(vWarp, 0.0);
    float safeCorner = max(vCorner, 0.0);
    float bendPull = safeWarp * pow(safeWarp + 1e-6, 0.3) * 0.14;
    refractedUv.x = clamp(mix(cardUv.x, edgeSign > 0.0 ? 0.88 : 0.12, smoothstep(0.35, 1.0, safeWarp) * 0.10), 0.002, 0.998);
    refractedUv.y = clamp(0.5 + centered.y * (1.0 - radial * bendPull * 0.55), 0.002, 0.998);

    // Refined 9-band continuous optical dispersion (tight physical spread = silky glass refraction,
    // zero discrete rainbow double/ghost copies of text!)
    float chromaSpread = (safeWarp * 0.018 + safeCorner * 0.022 + abs(uVelWarp) * 0.008 * safeWarp);
    vec2 dispDir = normalize(vec2(edgeSign * 1.0, centered.y * 1.45));

    vec3 outCol;
    float outsideOnly = 1.0 - bodyMask;
    float haloAlpha = 0.0;

    // Uniform-only branch: prevents divergent texture2D() mipmap derivatives across 2x2 pixel quads
    // (which caused a 1px vertical seam where the card starts bending in Safari/Metal)
    if (uChromaActive < 0.5) {
      // Razor-sharp single tap on centered flat hero card — true un-dulled image colors!
      vec3 texColor = texture2D(uMap, clamp(cardUv, 0.002, 0.998)).rgb;
      outCol = texColor * bodyMask;
    } else {
      vec3 acc = vec3(0.0);
      vec3 wSum = vec3(0.0);
      for (int s = 0; s < 9; s++) {
        float t = float(s) / 8.0;
        float shift = (t - 0.5) * 2.0;
        vec2 sUv = clamp(refractedUv + dispDir * (shift * chromaSpread), 0.002, 0.998);
        vec3 sCol = texture2D(uMap, sUv).rgb;
        vec3 w = spectralWeight(t);
        acc += sCol * w;
        wSum += w;
      }
      vec3 texColor = acc / max(wSum, vec3(0.001));

      // Preserve natural image brightness & contrast (zero dull dark multiply or milky tint!)
      outCol = texColor * bodyMask;

      // Dynamic edge-sampled light bending: pull the actual color right from the card's
      // own border pixels instead of hardcoded fixed neon cyan/magenta!
      float warpHalo = smoothstep(0.08, 0.45, safeWarp);
      vec3 edgeC = texture2D(uMap, clamp(cardUv, 0.02, 0.98)).rgb;
      vec3 edgeL = texture2D(uMap, clamp(cardUv + vec2(-0.028, 0.0), 0.02, 0.98)).rgb;
      vec3 edgeR = texture2D(uMap, clamp(cardUv + vec2(0.028, 0.0), 0.02, 0.98)).rgb;
      vec3 edgeSample = edgeC * 0.5 + (edgeL + edgeR) * 0.25;

      // Gently enrich chroma so the refracted card color reads like real edge-lit glass
      float edgeLuma = dot(edgeSample, vec3(0.299, 0.587, 0.114));
      vec3 dynamicLight = clamp(mix(vec3(edgeLuma), edgeSample, 1.38), 0.0, 1.0);

      // Gate emission by pixel brightness/chroma so dark/black corners stay clean (zero gray shadow!)
      float edgeValue = max(dynamicLight.r, max(dynamicLight.g, dynamicLight.b));
      float emitPower = smoothstep(0.08, 0.36, edgeValue);

      // Subtle inner specular lip matched to the card's own color
      float innerRim = (1.0 - smoothstep(0.0, 0.016 + safeCorner * 0.010, abs(sdf))) * bodyMask;
      vec3 rimTint = mix(dynamicLight, vec3(1.0), 0.22);
      outCol += rimTint * innerRim * (safeWarp * 0.42 * emitPower);

      // Smooth outer light bleed fading to alpha = 0 strictly before the quad edge (sdf = 0.095)
      float edgeFadeOut = 1.0 - smoothstep(0.030, 0.095, max(sdf, 0.0));
      float outerFalloff = exp(-max(sdf, 0.0) * 32.0) * (safeWarp * 0.85 + safeCorner * 0.40) * warpHalo * edgeFadeOut * emitPower;

      // Straight-alpha output: keep raw dynamicLight RGB so low-alpha fade never darkens to gray
      outCol += dynamicLight * outsideOnly;
      haloAlpha = clamp(outerFalloff * 0.78, 0.0, 0.78) * outsideOnly;
    }

    // Gentle safety feather at the very outer quad border so top/bottom edges never show a hard line
    float quadMargin = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float safetyFeather = smoothstep(0.0, 0.04, quadMargin);
    float finalAlpha = clamp(bodyMask + haloAlpha, 0.0, 1.0) * uOpacity * safetyFeather;

    if (finalAlpha < 0.01) discard;
    gl_FragColor = vec4(outCol, finalAlpha);
  }
`;

// ── Draw crisp offscreen HTML5 Canvas card texture for WebGL ──
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawProjectTexture(
  canvas: HTMLCanvasElement,
  project: WarpCarouselProject,
  index: number,
  accent: AccentPalette,
  img: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Logical 512x676 design space scaled smoothly to the high-DPI canvas backing store
  const W = 512;
  const H = 676;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / W, canvas.height / H);

  // Vibrant base gradient (visible during image load & shines through prism warps!)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#09090f');
  bg.addColorStop(0.5, accent.hex);
  bg.addColorStop(1, accent.altHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Draw cover-fitted screenshot if loaded
  if (img && img.complete && img.naturalWidth > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = W / H;
    let dw = W;
    let dh = H;
    let dx = 0;
    let dy = 0;
    if (imgRatio > boxRatio) {
      dw = H * imgRatio;
      dx = (W - dw) * 0.5;
    } else {
      dh = W / imgRatio;
      dy = (H - dh) * 0.5;
    }
    try {
      ctx.drawImage(img, dx, dy, dw, dh);
    } catch {
      // Ignore rare CORS taint and leave rich gradient artwork
    }
  } else {
    // Stylized luminous orb fallback so loading cards still look extraordinary
    const orb = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.42, W * 0.52);
    orb.addColorStop(0, 'rgba(255,255,255,0.42)');
    orb.addColorStop(0.4, `rgba(${accent.glow},0.48)`);
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, W, H);
  }

  // Keep images bright, clean & true-to-life — only a subtle bottom scrim for readable white title
  const botWash = ctx.createLinearGradient(0, H * 0.66, 0, H);
  botWash.addColorStop(0, 'rgba(6, 8, 16, 0)');
  botWash.addColorStop(0.55, 'rgba(6, 8, 16, 0.48)');
  botWash.addColorStop(1, 'rgba(6, 8, 16, 0.82)');
  ctx.fillStyle = botWash;
  ctx.fillRect(0, H * 0.66, W, H * 0.34);

  // Top-left index pill — unified with portfolio coral (#D4776B) & Cloud Dancer (#F0EEE9)
  const labelIdx = String(index + 1).padStart(2, '0');
  ctx.save();
  roundRectPath(ctx, 28, 28, 92, 42, 21);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 119, 107, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Signature portfolio coral dot
  ctx.beginPath();
  ctx.arc(54, 49, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#D4776B';
  ctx.shadowColor = 'rgba(212, 119, 107, 0.75)';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#F0EEE9';
  ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(labelIdx, 69, 50);
  ctx.restore();

  // Top-right primary tag pill
  const tagText = project.tags[0] ?? 'Project';
  ctx.save();
  ctx.font = '600 18px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const tagW = Math.min(240, ctx.measureText(tagText).width + 38);
  roundRectPath(ctx, W - 28 - tagW, 28, tagW, 42, 21);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(tagText, W - 28 - tagW / 2, 50);
  ctx.restore();

  // Bottom project title (auto-wrapped to 2 lines cleanly)
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const maxTextW = W - 64;
  const words = project.title.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  for (const word of words) {
    const test = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(test).width > maxTextW && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);
  const displayLines = lines.slice(0, 2);

  const bottomAnchor = H - 90;
  displayLines.forEach((line, li) => {
    const yPos = bottomAnchor - (displayLines.length - 1 - li) * 44;
    ctx.fillText(line, 32, yPos);
  });

  // Clean white accent bar matching the portfolio theme
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  roundRectPath(ctx, 32, H - 70, W - 64, 5, 2.5);
  ctx.fill();

  // Subtle "TAP TO EXPLORE" caption matching the clean white theme
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '700 17px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('TAP TO EXPLORE  ↗', 32, H - 36);
  ctx.restore();
  ctx.restore();
}

export function WarpCarousel({
  projects,
  onExplore,
  className = '',
}: WarpCarouselProps) {
  const count = projects.length;
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const centerProxyRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [liveMessage, setLiveMessage] = useState('');
  const [webglFailed, setWebglFailed] = useState(false);
  const [stageWidth, setStageWidth] = useState(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, 1023) : 402
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Continuous physics state stored in refs to avoid per-frame React re-renders
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const velRef = useRef(0);
  const draggingRef = useRef(false);
  const axisLockRef = useRef<'none' | 'x' | 'y'>('none');
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startPosRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const movedDistRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const activeIndexRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const stageWidthRef = useRef(stageWidth);
  const wasJustSettledRef = useRef(true);

  const accents = useMemo(
    () => projects.map((p) => resolveProjectAccent(p)),
    [projects]
  );

  // Responsive dimensions with generous headroom for the dramatic top/bottom trumpet flare (~+41px each way)
  const cardWidth = clamp(Math.round(stageWidth * 0.46), 166, 240);
  const cardHeight = Math.round(cardWidth * 1.34);
  const stageHeight = Math.max(cardHeight + 176, 424);

  const cardWidthRef = useRef(cardWidth);
  const cardHeightRef = useRef(cardHeight);
  const stageHeightRef = useRef(stageHeight);
  cardWidthRef.current = cardWidth;
  cardHeightRef.current = cardHeight;
  stageHeightRef.current = stageHeight;

  // Track reduced-motion preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      reducedMotionRef.current = mq.matches;
      setPrefersReducedMotion(mq.matches);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Measure carousel stage width dynamically
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateWidth = (w: number) => {
      if (w > 0) {
        stageWidthRef.current = w;
        setStageWidth(w);
      }
    };
    updateWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keep a single render-request trigger ref so buttons/drags wake the WebGL loop cleanly
  const wakeRef = useRef<() => void>(() => {});

  // ── Initialize Three.js WebGL Warp Shader Scene ──
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || count === 0) return;

    const isMobileViewport = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        // Card silhouettes are already SDF anti-aliased in the fragment shader,
        // so disabling MSAA on mobile cuts GPU memory bandwidth dramatically.
        antialias: !isMobileViewport,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.75 : 2));

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-200, 200, 175, -175, -1000, 1000);
    camera.position.z = 500;

    // Padding factor gives room outside rounded corners for chromatic glow bloom
    const PAD_SCALE = 1.24;
    // High mesh subdivision keeps steep glass S-curves silky smooth with zero faceting
    const geometry = new THREE.PlaneGeometry(1, 1, 64, 48);

    const textures: THREE.CanvasTexture[] = [];
    const materials: THREE.ShaderMaterial[] = [];
    const meshes: THREE.Mesh[] = [];
    const offscreenCanvases: HTMLCanvasElement[] = [];

    let disposed = false;

    const syncViewport = () => {
      const w = Math.max(240, stageWidthRef.current);
      const h = Math.max(300, stageHeightRef.current);
      renderer.setSize(w, h, false);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    };
    syncViewport();

    const texW = isMobileViewport ? 512 : 768;
    const texH = isMobileViewport ? 676 : 1014;
    const anisoLimit = isMobileViewport ? 2 : 4;

    for (let i = 0; i < count; i++) {
      const project = projects[i];
      const accent = accents[i];

      // 512x676 on mobile (~56% less GPU VRAM, still >2.7x supersampled for ~185px cards!)
      const texCanvas = document.createElement('canvas');
      texCanvas.width = texW;
      texCanvas.height = texH;
      drawProjectTexture(texCanvas, project, i, accent, null);
      offscreenCanvases.push(texCanvas);

      const texture = new THREE.CanvasTexture(texCanvas);
      // Keep raw sRGB bytes in ShaderMaterial (no linear decode) since ShaderMaterial
      // writes directly to the sRGB display buffer without #include <colorspace_fragment>.
      // Prevents the x^2.2 dark gamma crush so project photos match their original brightness 1:1!
      texture.colorSpace = THREE.NoColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = Math.min(anisoLimit, maxAniso);
      texture.needsUpdate = true;
      textures.push(texture);

      // Load actual screenshot asynchronously and hot-update texture
      const img = new Image();
      if (/^https?:\/\//i.test(project.image)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (disposed) return;
        drawProjectTexture(texCanvas, project, i, accent, img);
        texture.needsUpdate = true;
        wakeRef.current();
      };
      img.src = project.image;

      const mat = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: texture },
          uAccent: { value: rgbTripletToVec3(accent.glow) },
          uRim: { value: rgbTripletToVec3(accent.rim) },
          uPadScale: { value: PAD_SCALE },
          uHalfW: { value: stageWidthRef.current / 2 },
          uHalfH: { value: stageHeightRef.current / 2 },
          uCardX: { value: 0 },
          uCardW: { value: cardWidthRef.current },
          uCardH: { value: cardHeightRef.current },
          uRotY: { value: 0 },
          uVelWarp: { value: 0 },
          uReduced: { value: reducedMotionRef.current ? 1.0 : 0.0 },
          uOpacity: { value: 1 },
          uFocus: { value: i === 0 ? 1 : 0 },
          uChromaActive: { value: i === 0 ? 0 : 1 },
          uTime: { value: 0 },
        },
      });
      materials.push(mat);

      const mesh = new THREE.Mesh(geometry, mat);
      mesh.frustumCulled = false;
      meshes.push(mesh);
      scene.add(mesh);
    }

    let rafId: number | null = null;
    let prevTime = performance.now();

    const updateScene = (now: number) => {
      const halfW = stageWidthRef.current / 2;
      const halfH = stageHeightRef.current / 2;
      const cW = cardWidthRef.current;
      const cH = cardHeightRef.current;
      const reduced = reducedMotionRef.current;

      // Sync renderer if container resized
      const curW = Math.max(240, stageWidthRef.current);
      const curH = Math.max(300, stageHeightRef.current);
      if (
        Math.abs(camera.right - curW / 2) > 0.5 ||
        Math.abs(camera.top - curH / 2) > 0.5
      ) {
        syncViewport();
      }

      const pos = posRef.current;
      const velWarp = reduced ? 0 : clamp(velRef.current * 0.62, -1, 1);

      // Wide horizontal spacing so center card floats completely isolated with ~28px open gaps
      // while ~80px bent, mirrored, prism-flared wings hug BOTH screen edges!
      const spacingX = halfW * 1.01;

      for (let i = 0; i < count; i++) {
        const mesh = meshes[i];
        const mat = materials[i];
        const diff = shortestDiff(i, pos, count);
        const absDiff = Math.abs(diff);

        if (absDiff > 1.75) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;

        // Place cards cleanly with generous spacing in exact CSS pixels
        const cardX = diff * spacingX;

        // Keep unit mesh scale — vertex shader converts to exact CSS pixels so uCardX is never scaled!
        mesh.scale.set(1, 1, 1);
        // Strict painter's order so center hero always renders crisply in front
        mesh.renderOrder = Math.round(100 - absDiff * 30);

        // Continuous smoothstep rotation curve (ZERO angle jump!) so the card turns
        // gracefully through 90° in the open gap to reveal its mirrored glass back
        let dynamicRotY = 0;
        if (!reduced) {
          const t = clamp(absDiff, 0, 1);
          const eased = t * t * (3 - 2 * t);
          const sign = diff >= 0 ? 1 : -1;
          dynamicRotY = sign * eased * Math.PI * 0.86 + velWarp * -0.10 * (1 - t * 0.45);
        }

        const focus = clamp(1 - absDiff * 1.6, 0, 1);
        const opacity =
          absDiff <= 1.18
            ? 1
            : clamp(1 - (absDiff - 1.18) / 0.56, 0, 1);

        const u = mat.uniforms;
        const chromaActive =
          !reduced && (absDiff > 0.02 || Math.abs(cardX) + cW * 0.72 > halfW * 0.78);
        u.uHalfW.value = halfW;
        u.uHalfH.value = halfH;
        u.uCardX.value = cardX;
        u.uCardW.value = cW;
        u.uCardH.value = cH;
        u.uRotY.value = dynamicRotY;
        u.uVelWarp.value = velWarp;
        u.uReduced.value = reduced ? 1.0 : 0.0;
        u.uOpacity.value = opacity;
        u.uFocus.value = focus;
        u.uChromaActive.value = chromaActive ? 1.0 : 0.0;
        u.uTime.value = now * 0.001;
      }

      renderer.render(scene, camera);

      const nearest = wrapMod(Math.round(pos), count);
      if (nearest !== activeIndexRef.current) {
        activeIndexRef.current = nearest;
        setActiveIndex(nearest);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      if (draggingRef.current) {
        updateScene(now);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (reducedMotionRef.current) {
        posRef.current = targetRef.current;
        velRef.current = 0;
        updateScene(now);
        rafId = null;
        if (!wasJustSettledRef.current) {
          wasJustSettledRef.current = true;
          const idx = wrapMod(Math.round(posRef.current), count);
          const proj = projects[idx];
          if (proj) setLiveMessage(`Slide ${idx + 1} of ${count}: ${proj.title}`);
        }
        return;
      }

      // Deliberate, silky-slow critically damped spring (~1.1s settle) so the
      // 3D card flip and spectral glass bending read effortlessly in motion
      const stiffness = 38;
      const damping = 12.2;
      const displacement = targetRef.current - posRef.current;
      const accel = displacement * stiffness - velRef.current * damping;

      velRef.current += accel * dt;
      posRef.current += velRef.current * dt;

      updateScene(now);

      if (Math.abs(displacement) < 0.0012 && Math.abs(velRef.current) < 0.0018) {
        posRef.current = targetRef.current;
        velRef.current = 0;
        updateScene(now);
        rafId = null;
        if (!wasJustSettledRef.current) {
          wasJustSettledRef.current = true;
          const idx = wrapMod(Math.round(posRef.current), count);
          const proj = projects[idx];
          if (proj) setLiveMessage(`Slide ${idx + 1} of ${count}: ${proj.title}`);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    let contextLost = false;
    let isInViewport = true;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setWebglFailed(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      setWebglFailed(false);
      syncViewport();
      textures.forEach((t) => {
        t.needsUpdate = true;
      });
      updateScene(performance.now());
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    const io = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries.some((entry) => entry.isIntersecting);
        const becameVisible = nextVisible && !isInViewport;
        isInViewport = nextVisible;
        if (becameVisible && !disposed && !contextLost) {
          updateScene(performance.now());
        } else if (!isInViewport && rafId !== null && !draggingRef.current) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
      { rootMargin: '180px' }
    );
    if (stageRef.current) io.observe(stageRef.current);

    const wake = () => {
      if (disposed || contextLost || !isInViewport || rafId !== null) return;
      prevTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    // Initial synchronous paint
    updateScene(performance.now());

    return () => {
      disposed = true;
      io.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (rafId !== null) cancelAnimationFrame(rafId);
      wakeRef.current = () => {};
      textures.forEach((t) => t.dispose());
      offscreenCanvases.forEach((c) => {
        c.width = 0;
        c.height = 0;
      });
      materials.forEach((m) => m.dispose());
      geometry.dispose();
      renderer.dispose();
    };
  }, [accents, count, projects]);

  // Redraw WebGL frame when viewport resizes or reduced motion changes
  useEffect(() => {
    wakeRef.current();
  }, [stageWidth, cardWidth, cardHeight, stageHeight, prefersReducedMotion]);

  const animateTo = useCallback((nextTarget: number) => {
    wasJustSettledRef.current = false;
    targetRef.current = nextTarget;
    wakeRef.current();
  }, []);

  const stepBy = useCallback(
    (delta: number) => {
      animateTo(Math.round(targetRef.current) + delta);
    },
    [animateTo]
  );

  const goToIndex = useCallback(
    (index: number) => {
      const diff = shortestDiff(index, posRef.current, count);
      animateTo(posRef.current + diff);
    },
    [animateTo, count]
  );

  // Pointer drag handlers with horizontal intent lock so vertical page scroll stays native
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a')) return;

    draggingRef.current = true;
    axisLockRef.current = 'none';
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    startPosRef.current = posRef.current;
    movedDistRef.current = 0;
    velRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;
    movedDistRef.current = Math.max(movedDistRef.current, Math.hypot(dx, dy));

    if (axisLockRef.current === 'none') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        axisLockRef.current = 'y';
        draggingRef.current = false;
        pointerIdRef.current = null;
        return;
      }
      axisLockRef.current = 'x';
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unavailable
      }
    }

    if (axisLockRef.current !== 'x') return;

    const now = performance.now();
    const dt = Math.max(0.008, (now - lastTimeRef.current) / 1000);
    const dragFactor = 1 / clamp(stageWidthRef.current * 0.65, 220, 380);
    const nextPos = startPosRef.current - dx * dragFactor;
    const instantVel = (-(e.clientX - lastXRef.current) * dragFactor) / dt;

    velRef.current = velRef.current * 0.42 + instantVel * 0.58;
    posRef.current = nextPos;
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
    wasJustSettledRef.current = false;
    wakeRef.current();
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    if (axisLockRef.current === 'x') {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }

    const wasHorizontal = axisLockRef.current === 'x';
    draggingRef.current = false;
    axisLockRef.current = 'none';
    pointerIdRef.current = null;

    if (wasHorizontal) {
      const projected = reducedMotionRef.current
        ? posRef.current
        : posRef.current + clamp(velRef.current * 0.24, -2.1, 2.1);
      animateTo(Math.round(projected));
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (movedDistRef.current > 8) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a')) return;

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = e.clientX - (rect.left + rect.width / 2);

    if (Math.abs(relX) <= cardWidthRef.current * 0.54) {
      onExplore(projects[activeIndexRef.current], centerProxyRef.current);
    } else if (relX < 0) {
      stepBy(-1);
    } else {
      stepBy(1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select')) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBy(1);
    }
  };

  if (count === 0) return null;

  const activeProject = projects[activeIndex] ?? projects[0];
  const activeAccent = accents[activeIndex] ?? DEFAULT_ACCENT;

  return (
    <div
      className={`relative w-full select-none overflow-x-clip pb-16 pt-2 ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="Projects Warp Carousel"
    >
      {/* Interactive Wide-Lens WebGL Warp Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label="Project slides"
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleStageClick}
        className="relative mx-auto w-full cursor-grab touch-pan-y overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-adaptive active:cursor-grabbing"
        style={{ height: `${stageHeight}px` }}
      >
        {/* Invisible proxy box matching the active centered card rect for ProjectExpandModal origin */}
        <div
          ref={centerProxyRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[22px]"
          style={{ width: `${cardWidth}px`, height: `${cardHeight}px` }}
        />

        {/* Real-time WebGL Shader Canvas */}
        {!webglFailed ? (
          <canvas
            ref={canvasRef}
            className="relative z-10 block h-full w-full"
            aria-hidden="true"
          />
        ) : (
          /* Graceful non-WebGL fallback */
          <div className="relative z-10 flex h-full w-full items-center justify-center px-6">
            <div
              className="relative overflow-hidden rounded-[22px] bg-zinc-950 shadow-2xl"
              style={{ width: `${cardWidth}px`, height: `${cardHeight}px` }}
            >
              <img
                src={activeProject.image}
                alt={activeProject.title}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              <div className="relative z-10 flex h-full flex-col justify-end p-4 text-white">
                <h3 className="text-lg font-bold">{activeProject.title}</h3>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pill Marker Row (uncluttered even on 320px screens, >=24px tap targets) */}
      <nav
        aria-label="Choose a project"
        className="relative z-10 mx-auto mt-2 flex max-w-[360px] items-center justify-center gap-0.5 px-4"
      >
        {projects.map((project, index) => {
          const isCurrent = index === activeIndex;
          return (
            <button
              key={project.id}
              type="button"
              onClick={() => goToIndex(index)}
              aria-label={`Go to project ${index + 1}: ${project.title}`}
              aria-current={isCurrent ? 'true' : undefined}
              className="group flex h-7 min-w-[26px] touch-manipulation items-center justify-center rounded-full p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-coral-adaptive"
            >
              <span
                className={`block h-1 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-4 bg-coral-adaptive/85'
                    : 'w-1 bg-coral-adaptive/25 group-hover:bg-coral-adaptive/50'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Active Project Info & Quick Actions Dock — fixed height frosted glass */}
      <div className="relative z-10 mx-auto mt-2 max-w-[420px] px-4 text-center">
        <div className="h-[188px] overflow-hidden rounded-[24px] border border-white/65 bg-white/30 p-4 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/15 dark:bg-zinc-950/35 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeProject.id}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' }}
              className="flex h-full flex-col items-center"
            >
              {/* Header: clean centered project title (single line, never wraps) */}
              <div className="flex w-full min-w-0 items-center justify-center">
                <span className="truncate text-xs font-bold uppercase tracking-[0.12em] text-foreground/85 dark:text-white/85">
                  {activeProject.title}
                </span>
              </div>

              {/* Description: fixed 2-line slot so height stays identical across every project */}
              <div className="mt-2.5 flex h-[36px] w-full items-center justify-center px-1">
                <p className="line-clamp-2 text-xs leading-[1.45] text-foreground/75 dark:text-white/75">
                  {activeProject.description}
                </p>
              </div>

              {/* Tags: single crisp non-wrapping row */}
              <div className="mt-2.5 flex h-[22px] w-full flex-nowrap items-center justify-center gap-1.5 overflow-hidden">
                {activeProject.tags.slice(0, 3).map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="shrink-0 whitespace-nowrap border border-foreground/10 bg-white/45 px-2.5 py-0.5 text-[10px] font-medium text-foreground/80 backdrop-blur-sm dark:border-white/15 dark:bg-white/10 dark:text-white/85"
                  >
                    {tag}
                  </Badge>
                ))}
              </div>

              {/* Action bar: pinned to bottom for rock-steady vertical rhythm */}
              <div className="mt-auto flex flex-nowrap items-center justify-center gap-2 pt-3">
                <Button
                  type="button"
                  size="sm"
                  className="h-9 shrink-0 rounded-full bg-foreground px-4 text-xs font-semibold text-background transition-transform active:scale-95"
                  onClick={() => onExplore(activeProject, centerProxyRef.current)}
                >
                  Explore
                  <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                </Button>

                {activeProject.githubUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 rounded-full border-foreground/15 bg-white/45 px-3.5 text-xs font-medium backdrop-blur-sm transition-transform active:scale-95 dark:border-white/15 dark:bg-white/10"
                    asChild
                  >
                    <a
                      href={activeProject.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Github className="mr-1.5 h-3.5 w-3.5" />
                      Code
                    </a>
                  </Button>
                )}

                {activeProject.liveUrl && activeProject.title !== 'Portfolio Website' && (
                  <Button
                    size="sm"
                    className="h-9 shrink-0 rounded-full bg-coral px-3.5 text-xs font-semibold text-black transition-all hover:bg-coral-deep active:scale-95"
                    asChild
                  >
                    <a
                      href={activeProject.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                      Live
                    </a>
                  </Button>
                )}

                {activeProject.liveUrl && activeProject.title === 'Portfolio Website' && (
                  <span className="inline-flex h-9 shrink-0 whitespace-nowrap items-center rounded-full border border-coral-adaptive/30 bg-coral-adaptive/10 px-3 text-[11px] font-medium text-coral-adaptive">
                    Currently viewing
                  </span>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Visually hidden polite live region announcing settled slide changes */}
      <p className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </p>
    </div>
  );
}

export default WarpCarousel;
