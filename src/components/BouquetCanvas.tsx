import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  buildBouquetPoints,
  buildDriftingPetals,
  generateButterflyTemplate,
} from '../bouquet/geometry';
import { ASCII_RAMPS, PALETTES } from '../bouquet/palettes';
import { BouquetSettings } from '../bouquet/types';

export interface BouquetCanvasHandle {
  resetView: () => void;
  exportSnapshot: () => void;
}

interface BouquetCanvasProps {
  settings: BouquetSettings;
  reducedMotion: boolean;
}

const DEFAULT_PITCH = 0.26;
const DEFAULT_ZOOM = 1.0;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const BouquetCanvas = forwardRef<BouquetCanvasHandle, BouquetCanvasProps>(
  function BouquetCanvas({ settings, reducedMotion }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const settingsRef = useRef(settings);
    const reducedRef = useRef(reducedMotion);

    settingsRef.current = settings;
    reducedRef.current = reducedMotion;

    // Camera / interaction state stored in refs for 60fps zero-rerender loop
    const camRef = useRef({
      yaw: 0.25,
      pitch: DEFAULT_PITCH,
      targetPitch: DEFAULT_PITCH,
      velYaw: 0,
      velPitch: 0,
      zoom: DEFAULT_ZOOM,
      targetZoom: DEFAULT_ZOOM,
      isDragging: false,
      lastX: 0,
      lastY: 0,
    });

    const palette = PALETTES[settings.palette];
    const points = useMemo(() => buildBouquetPoints(palette), [palette]);
    const butterflyTemplate = useMemo(() => generateButterflyTemplate(), []);
    const petals = useMemo(() => buildDriftingPetals(30), []);

    const pointsRef = useRef(points);
    const paletteRef = useRef(palette);
    pointsRef.current = points;
    paletteRef.current = palette;

    useImperativeHandle(ref, () => ({
      resetView() {
        camRef.current.targetPitch = DEFAULT_PITCH;
        camRef.current.targetZoom = DEFAULT_ZOOM;
        camRef.current.velYaw = 0;
        camRef.current.velPitch = 0;
      },
      exportSnapshot() {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `buket-ascii-${settingsRef.current.palette}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      let width = 0;
      let height = 0;
      let dpr = 1;

      // Pre-allocated grid z-buffers resized on viewport/charSize change
      let gridCols = 0;
      let gridRows = 0;
      let zBuf = new Float32Array(0);
      let rBuf = new Uint8Array(0);
      let gBuf = new Uint8Array(0);
      let bBuf = new Uint8Array(0);
      let chBuf = new Uint16Array(0);
      let glowBuf = new Uint8Array(0); // 1 = butterfly/highlight

      const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      };

      const ensureGrid = (cols: number, rows: number) => {
        if (cols === gridCols && rows === gridRows) return;
        gridCols = cols;
        gridRows = rows;
        const total = cols * rows;
        zBuf = new Float32Array(total);
        rBuf = new Uint8Array(total);
        gBuf = new Uint8Array(total);
        bBuf = new Uint8Array(total);
        chBuf = new Uint16Array(total);
        glowBuf = new Uint8Array(total);
      };

      resize();
      window.addEventListener('resize', resize);

      // Pointer drag & wheel zoom handlers
      const onPointerDown = (e: PointerEvent) => {
        camRef.current.isDragging = true;
        camRef.current.lastX = e.clientX;
        camRef.current.lastY = e.clientY;
        camRef.current.velYaw = 0;
        camRef.current.velPitch = 0;
        canvas.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!camRef.current.isDragging) return;
        const dx = e.clientX - camRef.current.lastX;
        const dy = e.clientY - camRef.current.lastY;
        camRef.current.lastX = e.clientX;
        camRef.current.lastY = e.clientY;

        const dYaw = dx * 0.0075;
        const dPitch = dy * 0.0065;
        camRef.current.yaw += dYaw;
        camRef.current.targetPitch = clamp(
          camRef.current.targetPitch + dPitch,
          -0.65,
          1.12,
        );
        camRef.current.velYaw = dYaw;
        camRef.current.velPitch = dPitch;
      };

      const onPointerUp = (e: PointerEvent) => {
        camRef.current.isDragging = false;
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = -e.deltaY * 0.0022;
        camRef.current.targetZoom = clamp(
          camRef.current.targetZoom + delta,
          0.62,
          1.85,
        );
      };

      const onDoubleClick = () => {
        camRef.current.targetPitch = DEFAULT_PITCH;
        camRef.current.targetZoom = DEFAULT_ZOOM;
        camRef.current.velYaw = 0;
        camRef.current.velPitch = 0;
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('dblclick', onDoubleClick);

      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;

      // Normalized 3-point lighting vectors in view space
      const kLen = Math.hypot(0.55, 0.72, 0.65);
      const lx = 0.55 / kLen;
      const ly = 0.72 / kLen;
      const lz = 0.65 / kLen;

      const fLen = Math.hypot(-0.7, 0.2, 0.5);
      const fx = -0.7 / fLen;
      const fy = 0.2 / fLen;
      const fz = 0.5 / fLen;

      const render = (now: number) => {
        const dt = Math.min((now - lastTime) * 0.001, 0.05);
        lastTime = now;

        const cfg = settingsRef.current;
        const pal = paletteRef.current;
        const pts = pointsRef.current;
        const ramp = ASCII_RAMPS[cfg.ramp].chars;
        const rampMax = ramp.length - 1;
        const motionScale = reducedRef.current ? 0.25 : 1;

        elapsed += dt * motionScale;

        // Smooth camera physics
        const cam = camRef.current;
        if (!cam.isDragging) {
          if (cfg.autoRotate) {
            cam.yaw += dt * cfg.rotationSpeed * motionScale;
          }
          cam.yaw += cam.velYaw;
          cam.velYaw *= 0.92;
          cam.velPitch *= 0.9;
        }
        cam.pitch += (cam.targetPitch - cam.pitch) * 0.14;
        cam.zoom += (cam.targetZoom - cam.zoom) * 0.14;

        const charSize = cfg.charSize;
        const cellW = Math.max(4.5, charSize * 0.68);
        const cellH = Math.max(6.5, charSize * 1.02);
        const cols = Math.ceil(width / cellW);
        const rows = Math.ceil(height / cellH);
        ensureGrid(cols, rows);

        zBuf.fill(-1e9);
        glowBuf.fill(0);

        const cosY = Math.cos(cam.yaw);
        const sinY = Math.sin(cam.yaw);
        const cosP = Math.cos(cam.pitch);
        const sinP = Math.sin(cam.pitch);

        const scale = Math.min(width, height) * 0.215 * cam.zoom;
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const cameraDist = 5.4;

        // Subtle organic vertical breathing sway
        const breathY = Math.sin(elapsed * 0.9) * 0.035;

        // Rasterize bouquet point cloud into ASCII Z-buffer
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];

          // Rotate position
          const x1 = p.x * cosY - p.z * sinY;
          const z1 = p.x * sinY + p.z * cosY;
          const y1 = p.y + breathY;

          const y2 = y1 * cosP - z1 * sinP;
          const z2 = y1 * sinP + z1 * cosP;

          const denom = cameraDist - z2;
          if (denom <= 0.6) continue;
          const fov = cameraDist / denom;

          const sx = centerX + x1 * scale * fov;
          const sy = centerY - y2 * scale * fov;

          const gx = (sx / cellW) | 0;
          const gy = (sy / cellH) | 0;
          if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;

          const idx = gy * cols + gx;
          if (z2 <= zBuf[idx]) continue;

          // Rotate normal for 3-point shading
          const nx1 = p.nx * cosY - p.nz * sinY;
          const nz1 = p.nx * sinY + p.nz * cosY;
          const ny1 = p.ny;
          const ny2 = ny1 * cosP - nz1 * sinP;
          const nz2 = ny1 * sinP + nz1 * cosP;

          const keyDot = Math.max(0, nx1 * lx + ny2 * ly + nz2 * lz);
          const fillDot = Math.max(0, nx1 * fx + ny2 * fy + nz2 * fz);
          // Rim lighting when normal is grazing away from camera
          const rim = Math.pow(1 - Math.abs(nz2), 2.2) * 0.42;

          // Ambient + key + fill + rim + gentle depth attenuation
          const depthFade = clamp((fov - 0.52) * 1.15, 0.32, 1.18);
          let lum = (0.24 + keyDot * 0.68 + fillDot * 0.24 + rim) * depthFade;
          if (p.kind === 'stamen' || p.kind === 'filler') {
            lum = Math.max(lum, 0.72);
          } else if (p.kind === 'ribbon') {
            // Satin specular highlight
            const spec = Math.pow(Math.max(0, nz2 * 0.7 + ny2 * 0.5), 6) * 0.42;
            lum += spec;
          }

          lum = clamp(lum, 0.08, 1.0);
          const charIdx = Math.min(rampMax, Math.max(1, (lum * rampMax) | 0));
          const shade = 0.42 + lum * 0.76;

          zBuf[idx] = z2;
          chBuf[idx] = charIdx;
          rBuf[idx] = Math.min(255, (p.r * shade) | 0);
          gBuf[idx] = Math.min(255, (p.g * shade) | 0);
          bBuf[idx] = Math.min(255, (p.b * shade) | 0);
          glowBuf[idx] = p.kind === 'stamen' ? 2 : 0;
        }

        // Rasterize drifting ambient petals into the same 3D Z-buffer
        if (cfg.showPetals) {
          for (let i = 0; i < petals.length; i++) {
            const pt = petals[i];
            const pyRaw = ((pt.y - elapsed * pt.speedY + 2.1) % 4.4 + 4.4) % 4.4 - 2.1;
            const px =
              Math.cos(pt.angle + elapsed * 0.22) * pt.radius +
              Math.sin(elapsed * pt.swayFreq + pt.phase) * pt.swayAmp;
            const pz =
              Math.sin(pt.angle + elapsed * 0.22) * pt.radius +
              Math.cos(elapsed * pt.swayFreq * 0.8 + pt.phase) * pt.swayAmp;

            const x1 = px * cosY - pz * sinY;
            const z1 = px * sinY + pz * cosY;
            const y2 = pyRaw * cosP - z1 * sinP;
            const z2 = pyRaw * sinP + z1 * cosP;

            const denom = cameraDist - z2;
            if (denom <= 0.6) continue;
            const fov = cameraDist / denom;
            const sx = centerX + x1 * scale * fov;
            const sy = centerY - y2 * scale * fov;
            const gx = (sx / cellW) | 0;
            const gy = (sy / cellH) | 0;
            if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;

            const idx = gy * cols + gx;
            if (z2 <= zBuf[idx]) continue;

            const alphaShade = clamp(0.62 + Math.sin(elapsed * 2 + pt.phase) * 0.28, 0.3, 1.0);
            zBuf[idx] = z2;
            chBuf[idx] = Math.min(rampMax, Math.max(1, (rampMax * 0.45) | 0));
            const baseCol = pt.isBlue ? pal.butterflyCore : pal.paperLight;
            rBuf[idx] = Math.min(255, (baseCol.r * alphaShade) | 0);
            gBuf[idx] = Math.min(255, (baseCol.g * alphaShade) | 0);
            bBuf[idx] = Math.min(255, (baseCol.b * alphaShade) | 0);
            glowBuf[idx] = pt.isBlue ? 1 : 0;
          }
        }

        // Rasterize two sculpted Blue Morpho butterflies orbiting in 3D
        const butterflyGlowList: Array<{ sx: number; sy: number; ch: string; color: string }> = [];
        if (cfg.showButterflies) {
          const butterflies = [
            { orbitR: 1.95, yBase: 1.82, speed: 0.62, flapHz: 12.5, bScale: 1.15, phase: 0.4, tilt: 0.28 },
            { orbitR: 2.38, yBase: 1.15, speed: -0.46, flapHz: 10.8, bScale: 0.78, phase: 2.9, tilt: -0.22 },
          ];

          for (const bf of butterflies) {
            const ang = elapsed * bf.speed + bf.phase;
            const bx = Math.sin(ang) * bf.orbitR;
            const bz = Math.cos(ang * 1.0) * (bf.orbitR * 0.76);
            const by = bf.yBase + Math.sin(elapsed * 1.45 + bf.phase) * 0.36;

            // Heading tangent so butterfly faces along its flight path
            const vx = Math.cos(ang) * bf.orbitR * bf.speed;
            const vz = -Math.sin(ang) * (bf.orbitR * 0.76) * bf.speed;
            const heading = Math.atan2(vx, vz);
            const cosH = Math.cos(heading);
            const sinH = Math.sin(heading);

            const flap = Math.sin(elapsed * bf.flapHz + bf.phase) * 0.92 + 0.12;
            const cosF = Math.cos(flap);
            const sinF = Math.sin(flap);
            const iridescent = 0.72 + 0.28 * Math.abs(Math.sin(flap));

            for (let i = 0; i < butterflyTemplate.length; i++) {
              const w = butterflyTemplate[i];
              // Articulated wing flap around body axis
              const lx = w.wx * bf.bScale * cosF;
              const lz = Math.abs(w.wx) * bf.bScale * sinF * 0.88;
              const ly = w.wy * bf.bScale + Math.sin(bf.tilt) * lx * 0.25;

              // Orient wing along heading
              const wx = bx + lx * cosH - lz * sinH;
              const wz = bz + lx * sinH + lz * cosH;
              const wy = by + ly;

              // Rotate by camera yaw & pitch
              const x1 = wx * cosY - wz * sinY;
              const z1 = wx * sinY + wz * cosY;
              const y2 = (wy + breathY) * cosP - z1 * sinP;
              const z2 = (wy + breathY) * sinP + z1 * cosP;

              const denom = cameraDist - z2;
              if (denom <= 0.6) continue;
              const fov = cameraDist / denom;
              const sx = centerX + x1 * scale * fov;
              const sy = centerY - y2 * scale * fov;
              const gx = (sx / cellW) | 0;
              const gy = (sy / cellH) | 0;
              if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;

              const idx = gy * cols + gx;
              if (z2 <= zBuf[idx]) continue;

              const baseCol =
                w.colorType === 'border'
                  ? pal.butterflyBorder
                  : w.colorType === 'edge'
                    ? pal.butterflyEdge
                    : pal.butterflyCore;

              const rr = Math.min(255, (baseCol.r * iridescent) | 0);
              const gg = Math.min(255, (baseCol.g * iridescent) | 0);
              const bb = Math.min(255, (baseCol.b * iridescent) | 0);
              const chIdx =
                w.colorType === 'border'
                  ? Math.max(1, (rampMax * 0.48) | 0)
                  : w.colorType === 'edge'
                    ? Math.max(1, (rampMax * 0.78) | 0)
                    : rampMax;

              zBuf[idx] = z2;
              chBuf[idx] = chIdx;
              rBuf[idx] = rr;
              gBuf[idx] = gg;
              bBuf[idx] = bb;
              glowBuf[idx] = w.colorType === 'border' ? 0 : 1;

              if (cfg.showGlow && w.colorType === 'core') {
                butterflyGlowList.push({
                  sx: (gx + 0.5) * cellW,
                  sy: (gy + 0.5) * cellH,
                  ch: ramp[chIdx],
                  color: `rgb(${rr},${gg},${bb})`,
                });
              }
            }
          }
        }

        // Paint obsidian background + delicate radial aura matching bouquet palette
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#050507';
        ctx.fillRect(0, 0, width, height);

        if (cfg.showGlow) {
          const glowR = Math.min(width, height) * 0.52;
          const grad = ctx.createRadialGradient(
            centerX,
            centerY - height * 0.04,
            glowR * 0.04,
            centerX,
            centerY,
            glowR,
          );
          grad.addColorStop(0, pal.bgGlow);
          grad.addColorStop(0.55, 'rgba(18, 12, 22, 0.06)');
          grad.addColorStop(1, 'rgba(5, 5, 7, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }

        // Draw crisp ASCII character matrix
        ctx.font = `600 ${charSize}px "IBM Plex Mono", "Courier New", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        let lastStyle = '';
        for (let gy = 0; gy < rows; gy++) {
          const rowOff = gy * cols;
          const py = (gy + 0.5) * cellH;
          for (let gx = 0; gx < cols; gx++) {
            const idx = rowOff + gx;
            if (zBuf[idx] <= -1e8) continue;

            const style = `rgb(${rBuf[idx]},${gBuf[idx]},${bBuf[idx]})`;
            if (style !== lastStyle) {
              ctx.fillStyle = style;
              lastStyle = style;
            }
            ctx.fillText(ramp[chBuf[idx]], (gx + 0.5) * cellW, py);
          }
        }

        // Fast targeted luminous bloom for iridescent blue butterfly wings only
        if (cfg.showGlow && butterflyGlowList.length > 0) {
          ctx.save();
          ctx.shadowBlur = 12;
          ctx.shadowColor = `rgb(${pal.butterflyCore.r},${pal.butterflyCore.g},${pal.butterflyCore.b})`;
          ctx.globalAlpha = 0.55;
          for (let i = 0; i < butterflyGlowList.length; i++) {
            const g = butterflyGlowList[i];
            ctx.fillStyle = g.color;
            ctx.fillText(g.ch, g.sx, g.sy);
          }
          ctx.restore();
        }

        ctx.restore();
        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('dblclick', onDoubleClick);
      };
    }, [butterflyTemplate, petals]);

    return (
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
        aria-label="Kanvas animasi buket bunga 3D berbasis karakter ASCII"
      />
    );
  },
);
