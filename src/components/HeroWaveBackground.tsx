import React, { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';

interface HeroWaveBackgroundProps {
  trackingRef?: React.RefObject<HTMLElement | null>;
}


export const HeroWaveBackground: React.FC<HeroWaveBackgroundProps> = ({ trackingRef }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLS = 56;
    const ROWS = 32;
    const COUNT = COLS * ROWS;

    const offsetX = new Float32Array(COUNT);
    const offsetY = new Float32Array(COUNT);
    const screenX = new Float32Array(COUNT);
    const screenY = new Float32Array(COUNT);
    const nodeEnergy = new Float32Array(COUNT);
    const nodeScale = new Float32Array(COUNT);

    // Ambient circuit pulse packets traveling across grid rows/cols
    const pulses = Array.from({ length: 10 }, (_, i) => ({
      horizontal: i % 2 === 0,
      line: Math.floor((i * 7) % (i % 2 === 0 ? ROWS : COLS)),
      pos: (i * 0.17) % 1,
      speed: 0.18 + (i % 4) * 0.06,
    }));

    let width = 0;
    let height = 0;
    let dpr = 1;

    const pointer = {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      active: false,
      strength: 0,
      normX: 0,
      normY: 0,
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!pointer.active) {
        pointer.x = width * 0.65;
        pointer.y = height * 0.45;
        pointer.targetX = pointer.x;
        pointer.targetY = pointer.y;
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (inside) {
        pointer.targetX = e.clientX - rect.left;
        pointer.targetY = e.clientY - rect.top;
        pointer.normX = pointer.targetX / Math.max(1, width) - 0.5;
        pointer.normY = pointer.targetY / Math.max(1, height) - 0.5;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const targetEl = trackingRef?.current ?? window;
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    targetEl.addEventListener('pointerleave', handlePointerLeave as EventListener);

    let rafId = 0;
    let lastNow = performance.now();
    const startTime = lastNow;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;
      const t = (now - startTime) * 0.001;

      if (!pointer.active) {
        // Gentle idle focal drift before/after cursor interaction
        pointer.targetX = width * (0.5 + Math.cos(t * 0.35) * 0.22);
        pointer.targetY = height * (0.48 + Math.sin(t * 0.45) * 0.16);
        pointer.normX += (0 - pointer.normX) * 0.04;
        pointer.normY += (0 - pointer.normY) * 0.04;
      }

      pointer.x += (pointer.targetX - pointer.x) * 0.16;
      pointer.y += (pointer.targetY - pointer.y) * 0.16;
      const targetStrength = pointer.active ? 1 : 0.35;
      pointer.strength += (targetStrength - pointer.strength) * 0.08;

      ctx.clearRect(0, 0, width, height);

      const isDark = themeRef.current === 'dark';
      const cx = width * 0.5;
      const cy = height * 0.5;

      // Wide 3D plane covering the entire hero viewport
      const spreadX = Math.max(width * 1.45, 1180);
      const spreadZ = Math.max(height * 1.35, 820);
      const fov = 760;
      const camZ = 760;

      // Perspective tilt + cursor-reactive 3D parallax
      const pitch = 0.54 + pointer.normY * 0.14;
      const yaw = pointer.normX * 0.16;
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const interactRadius = Math.max(145, Math.min(width, height) * 0.28);

      let nearestIdx = -1;
      let nearestDist = Infinity;

      for (let r = 0; r < ROWS; r++) {
        const v = (r / (ROWS - 1)) * 2 - 1;
        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c;
          const u = (c / (COLS - 1)) * 2 - 1;

          const wx = u * spreadX * 0.55;
          const wz = v * spreadZ * 0.58;

          const wave1 = Math.sin(u * 2.9 + t * 0.7 + v * 1.4) * 34;
          const wave2 = Math.cos(v * 3.3 - t * 0.55 + u * 1.5) * 26;
          const wy = wave1 + wave2;

          // 3D rotation
          const x1 = wx * cosY - wz * sinY;
          const z1 = wx * sinY + wz * cosY;
          const y2 = wy * cosP - z1 * sinP;
          const z2 = wy * sinP + z1 * cosP;

          const depth = z2 + camZ;
          if (depth <= 90) {
            screenX[idx] = -9999;
            nodeEnergy[idx] = 0;
            continue;
          }

          const persp = fov / (fov + depth);
          const baseX = cx + x1 * persp;
          const baseY = cy + y2 * persp;

          // Radial 3D cursor repulsion + energy ripple
          const dx = baseX - pointer.x;
          const dy = baseY - pointer.y;
          const dist = Math.hypot(dx, dy);

          let targetDx = 0;
          let targetDy = 0;
          let energy = 0;

          if (dist < interactRadius) {
            const p = 1 - dist / interactRadius;
            const angle = dist > 0.001 ? Math.atan2(dy, dx) : idx * 0.618;
            const push = Math.pow(p, 1.3) * interactRadius * 0.34 * pointer.strength;
            targetDx = Math.cos(angle) * push;
            targetDy = Math.sin(angle) * push - p * 12 * pointer.strength;
            energy = Math.pow(p, 1.1) * pointer.strength;
          }

          offsetX[idx] += (targetDx - offsetX[idx]) * 0.18;
          offsetY[idx] += (targetDy - offsetY[idx]) * 0.18;

          const sx = baseX + offsetX[idx];
          const sy = baseY + offsetY[idx];

          screenX[idx] = sx;
          screenY[idx] = sy;
          nodeEnergy[idx] = energy;
          nodeScale[idx] = persp;

          if (dist < nearestDist) {
            nearestDist = dist;
            nearestIdx = idx;
          }
        }
      }

      // 1) Draw subtle 3D grid circuit lines & cursor-activated circuit traces
      ctx.lineWidth = 1;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c;
          const sx = screenX[idx];
          const sy = screenY[idx];
          if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

          const e0 = nodeEnergy[idx];

          // Horizontal trace
          if (c + 1 < COLS) {
            const rightIdx = idx + 1;
            const rx = screenX[rightIdx];
            const ry = screenY[rightIdx];
            if (rx > -40 && rx < width + 40) {
              const e = Math.max(e0, nodeEnergy[rightIdx]);
              if (e > 0.06) {
                ctx.strokeStyle = isDark
                  ? `rgba(56, 189, 248, ${(e * 0.55).toFixed(3)})`
                  : `rgba(37, 99, 235, ${(e * 0.36).toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(rx, ry);
                ctx.stroke();
              }
            }
          }

          // Vertical depth trace
          if (r + 1 < ROWS) {
            const downIdx = idx + COLS;
            const dx2 = screenX[downIdx];
            const dy2 = screenY[downIdx];
            if (dx2 > -40 && dx2 < width + 40) {
              const e = Math.max(e0, nodeEnergy[downIdx]);
              if (e > 0.06) {
                ctx.strokeStyle = isDark
                  ? `rgba(99, 102, 241, ${(e * 0.45).toFixed(3)})`
                  : `rgba(6, 182, 212, ${(e * 0.34).toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(dx2, dy2);
                ctx.stroke();
              }
            }
          }
        }
      }

      // 2) Ambient "circuit flash" pulses gliding along grid lines
      for (const pulse of pulses) {
        pulse.pos += pulse.speed * dt;
        if (pulse.pos > 1) {
          pulse.pos -= 1;
          pulse.line = Math.floor(Math.random() * (pulse.horizontal ? ROWS : COLS));
        }

        const maxSteps = pulse.horizontal ? COLS - 1 : ROWS - 1;
        const fIndex = pulse.pos * maxSteps;
        const seg = Math.floor(fIndex);
        const frac = fIndex - seg;

        const idxA = pulse.horizontal ? pulse.line * COLS + seg : seg * COLS + pulse.line;
        const idxB = pulse.horizontal ? idxA + 1 : idxA + COLS;

        if (screenX[idxA] > -20 && screenX[idxB] > -20) {
          const px = screenX[idxA] + (screenX[idxB] - screenX[idxA]) * frac;
          const py = screenY[idxA] + (screenY[idxB] - screenY[idxA]) * frac;

          // Subtle trailing flash segment
          ctx.strokeStyle = isDark ? 'rgba(34, 211, 238, 0.55)' : 'rgba(37, 99, 235, 0.38)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(screenX[idxA], screenY[idxA]);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.fillStyle = isDark ? 'rgba(224, 242, 254, 0.9)' : 'rgba(6, 182, 212, 0.8)';
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3) Render the 3D dot matrix across the full hero
      for (let i = 0; i < COUNT; i++) {
        const sx = screenX[i];
        const sy = screenY[i];
        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

        const persp = nodeScale[i];
        const energy = nodeEnergy[i];

        // Soft vignette only near extreme edges
        const edgeX = 1 - Math.pow(Math.abs(sx / Math.max(1, width) - 0.5) * 2, 3.2);
        const edgeY = 1 - Math.pow(Math.abs(sy / Math.max(1, height) - 0.5) * 2, 3.2);
        const edgeMask = Math.max(0, Math.min(1, edgeX * edgeY));
        if (edgeMask < 0.03) continue;

        const size = (1.05 + energy * 1.85) * Math.max(0.55, Math.min(1.3, persp * 1.25));
        const baseAlpha = isDark ? 0.24 : 0.2;
        const alpha = Math.min(0.9, edgeMask * (baseAlpha + energy * 0.65));

        if (isDark) {
          const rCol = Math.round(148 - energy * 92);
          const gCol = Math.round(197 + energy * 24);
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, 255, ${alpha.toFixed(3)})`;
        } else {
          const rCol = Math.round(59 - energy * 45);
          const gCol = Math.round(130 + energy * 52);
          const bCol = Math.round(246 - energy * 24);
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4) Tech HUD rays, tracking brackets, and live coordinates around cursor
      if (pointer.active && pointer.strength > 0.15) {
        const hudAlpha = pointer.strength;
        const anchorX = nearestIdx >= 0 ? screenX[nearestIdx] : pointer.x;
        const anchorY = nearestIdx >= 0 ? screenY[nearestIdx] : pointer.y;

        // Orthogonal scanning rays
        const rayGradX = ctx.createLinearGradient(0, pointer.y, width, pointer.y);
        rayGradX.addColorStop(0, 'transparent');
        rayGradX.addColorStop(
          Math.max(0.01, Math.min(0.99, pointer.x / Math.max(1, width))),
          isDark ? `rgba(34, 211, 238, ${(0.28 * hudAlpha).toFixed(3)})` : `rgba(37, 99, 235, ${(0.2 * hudAlpha).toFixed(3)})`
        );
        rayGradX.addColorStop(1, 'transparent');

        ctx.strokeStyle = rayGradX;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, pointer.y);
        ctx.lineTo(width, pointer.y);
        ctx.stroke();

        const rayGradY = ctx.createLinearGradient(pointer.x, 0, pointer.x, height);
        rayGradY.addColorStop(0, 'transparent');
        rayGradY.addColorStop(
          Math.max(0.01, Math.min(0.99, pointer.y / Math.max(1, height))),
          isDark ? `rgba(59, 130, 246, ${(0.26 * hudAlpha).toFixed(3)})` : `rgba(6, 182, 212, ${(0.2 * hudAlpha).toFixed(3)})`
        );
        rayGradY.addColorStop(1, 'transparent');

        ctx.strokeStyle = rayGradY;
        ctx.beginPath();
        ctx.moveTo(pointer.x, 0);
        ctx.lineTo(pointer.x, height);
        ctx.stroke();

        // Corner-bracket tracking box snapped around nearest 3D matrix node
        const boxHalf = 18;
        const corner = 6;
        ctx.strokeStyle = isDark
          ? `rgba(34, 211, 238, ${(0.75 * hudAlpha).toFixed(3)})`
          : `rgba(37, 99, 235, ${(0.65 * hudAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.4;

        ctx.beginPath();
        // Top-left
        ctx.moveTo(anchorX - boxHalf, anchorY - boxHalf + corner);
        ctx.lineTo(anchorX - boxHalf, anchorY - boxHalf);
        ctx.lineTo(anchorX - boxHalf + corner, anchorY - boxHalf);
        // Top-right
        ctx.moveTo(anchorX + boxHalf - corner, anchorY - boxHalf);
        ctx.lineTo(anchorX + boxHalf, anchorY - boxHalf);
        ctx.lineTo(anchorX + boxHalf, anchorY - boxHalf + corner);
        // Bottom-right
        ctx.moveTo(anchorX + boxHalf, anchorY + boxHalf - corner);
        ctx.lineTo(anchorX + boxHalf, anchorY + boxHalf);
        ctx.lineTo(anchorX + boxHalf - corner, anchorY + boxHalf);
        // Bottom-left
        ctx.moveTo(anchorX - boxHalf + corner, anchorY + boxHalf);
        ctx.lineTo(anchorX - boxHalf, anchorY + boxHalf);
        ctx.lineTo(anchorX - boxHalf, anchorY + boxHalf - corner);
        ctx.stroke();

        // Live 3D coordinates readout
        const coordText = `X:${String(Math.round(pointer.x)).padStart(4, '0')} Y:${String(Math.round(pointer.y)).padStart(4, '0')}`;
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = isDark
          ? `rgba(103, 232, 249, ${(0.8 * hudAlpha).toFixed(3)})`
          : `rgba(30, 64, 175, ${(0.65 * hudAlpha).toFixed(3)})`;
        ctx.fillText(coordText, anchorX + boxHalf + 8, anchorY - boxHalf + 10);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      targetEl.removeEventListener('pointerleave', handlePointerLeave as EventListener);
    };
  }, [trackingRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};
