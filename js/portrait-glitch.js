/* ==========================================================================
   INTERACTIVE B&W PORTRAIT GLITCH & PIXEL-SORT ENGINE
   Swiss Editorial Monochrome Aesthetic (#161616 ink on #ffffff)
   - Keeps the face region 100% sharp, untouched, and recognizable
   - Adds pixel-sorted monochrome streaks, vertical crown needles, scanline
     slices, and floating ASCII/micro-code fragments strictly on outer zones
     (left/right hair, crown edge, lower denim jacket)
   - Desktop: fluid hover/pointer reactivity with spring recovery + click pulse
   - Mobile / Touch: autonomous gentle wave animation (no hover required)
   - Respects prefers-reduced-motion
   ========================================================================== */

(function () {
  'use strict';

  const GLYPHS = '01/:-=+#*[]·x.';

  class PortraitGlitchEngine {
    constructor(canvas, img, wrap) {
      this.canvas = canvas;
      this.img = img;
      this.wrap = wrap;
      this.ctx = canvas.getContext('2d', { alpha: true });

      // Extra horizontal/top bleed so streaks & ASCII glyphs escape the silhouette
      this.bleedX = 0.24; // fraction of image width per side
      this.bleedTop = 0.1; // fraction of image height on top
      this.bleedBottom = 0.04;

      // Offscreen cached portrait buffer (grayscale, crisp)
      this.srcCanvas = document.createElement('canvas');
      this.srcCtx = this.srcCanvas.getContext('2d', { willReadFrequently: true });
      this.srcW = 0;
      this.srcH = 0;

      // Precomputed outer-zone features sampled directly from portrait alpha/luma
      this.hStreaks = []; // horizontal pixel-sort & scanline streaks (hair edges & jacket)
      this.vNeedles = []; // vertical pixel-sort needles (crown & top edge)
      this.glyphs = []; // floating monochrome ASCII / micro-code fragments
      this.slices = []; // thin horizontal glitch bands on outer shoulders / jacket

      // Interaction state
      this.pointer = {
        inside: false,
        x: 0.5, // normalized in full bleed canvas [0..1]
        y: 0.5,
        vx: 0,
        vy: 0,
        energy: 0
      };
      this.pulse = 0; // click / tap impulse [0..1]
      this.time = 0;
      this.lastTs = 0;
      this.isVisible = true;
      this.isReady = false;
      this.rafId = null;

      this.isCoarse =
        window.matchMedia('(hover: none), (pointer: coarse)').matches ||
        window.innerWidth <= 820;
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Smooth face protection ellipse in normalized image coords (0..1)
      // Protects forehead, eyebrows, eyes, nose, cheeks, lips, and central beard
      this.faceZone = {
        cx: 0.43,
        cy: 0.37,
        rx: 0.195,
        ry: 0.245,
        rot: -0.14 // slight tilt matching head angle
      };

      this.init();
    }

    init() {
      this.bindEvents();
      if (this.img.complete && this.img.naturalWidth > 0) {
        this.prepareSource();
      } else {
        this.img.addEventListener('load', () => this.prepareSource(), { once: true });
      }
    }

    // Returns 0 inside the protected face, ramping smoothly to 1 outside it
    faceMaskFactor(u, v) {
      const dx = u - this.faceZone.cx;
      const dy = v - this.faceZone.cy;
      const cosR = Math.cos(this.faceZone.rot);
      const sinR = Math.sin(this.faceZone.rot);
      const rx = (dx * cosR - dy * sinR) / this.faceZone.rx;
      const ry = (dx * sinR + dy * cosR) / this.faceZone.ry;
      const dist = Math.hypot(rx, ry);
      if (dist <= 0.92) return 0; // strictly untouched
      if (dist >= 1.32) return 1; // full outer zone effect
      const t = (dist - 0.92) / 0.4;
      return t * t * (3 - 2 * t); // smoothstep
    }

    // Deterministic pseudo-random helper for stable artistic composition
    rand(seed) {
      const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    prepareSource() {
      const natW = this.img.naturalWidth;
      const natH = this.img.naturalHeight;
      if (!natW || !natH) return;

      // Internal working resolution (crisp on Retina, fast for sampling)
      const targetW = this.isCoarse ? 520 : 720;
      const scale = targetW / natW;
      this.srcW = Math.round(natW * scale);
      this.srcH = Math.round(natH * scale);

      this.srcCanvas.width = this.srcW;
      this.srcCanvas.height = this.srcH;
      this.srcCtx.clearRect(0, 0, this.srcW, this.srcH);
      this.srcCtx.drawImage(this.img, 0, 0, this.srcW, this.srcH);

      let imgData = null;
      try {
        imgData = this.srcCtx.getImageData(0, 0, this.srcW, this.srcH).data;
      } catch (_err) {
        // Fallback if opened directly from file:// (tainted canvas)
        return;
      }
      this.sampleFeatures(imgData, this.srcW, this.srcH);
      this.resizeCanvas();

      // Mark wrap as enhanced so CSS reveals canvas seamlessly over fallback img
      this.wrap.classList.add('is-glitch-ready');
      this.isReady = true;

      if (this.reducedMotion) {
        this.renderFrame(0);
      } else {
        this.start();
      }
    }

    getPixel(data, w, x, y) {
      const idx = (y * w + x) * 4;
      return {
        r: data[idx],
        g: data[idx + 1],
        b: data[idx + 2],
        a: data[idx + 3]
      };
    }

    sampleFeatures(data, w, h) {
      this.hStreaks = [];
      this.vNeedles = [];
      this.glyphs = [];
      this.slices = [];

      const rowStep = this.isCoarse ? 6 : 4;
      let seed = 1;

      // 1. Scan silhouette edges per row for horizontal pixel-sort & scanline streaks
      for (let y = Math.floor(h * 0.06); y < h - 4; y += rowStep) {
        let leftEdge = -1;
        let rightEdge = -1;

        for (let x = 2; x < w - 2; x += 2) {
          const p = this.getPixel(data, w, x, y);
          if (p.a > 120) {
            if (leftEdge === -1) leftEdge = x;
            rightEdge = x;
          }
        }
        if (leftEdge === -1) continue;

        const v = y / h;
        const uLeft = leftEdge / w;
        const uRight = rightEdge / w;

        // Left hair & left jacket edge streaks extending outward to the left
        const maskL = this.faceMaskFactor(uLeft, v);
        if (maskL > 0.35 && this.rand(seed++) < (v > 0.68 ? 0.58 : 0.72)) {
          const p = this.getPixel(data, w, Math.min(w - 1, leftEdge + 4), y);
          const luma = Math.round(0.299 * p.r + 0.587 * p.g + 0.114 * p.b);
          this.hStreaks.push({
            u: uLeft,
            v,
            dir: -1,
            baseLen: 0.02 + this.rand(seed++) * (v > 0.68 ? 0.08 : 0.12),
            thickness: 1 + Math.floor(this.rand(seed++) * (v > 0.68 ? 2.4 : 1.9)),
            alpha: 0.22 + this.rand(seed++) * 0.56,
            gray: Math.min(115, Math.max(20, Math.round(luma * 0.65))),
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.7 + this.rand(seed++) * 1.4,
            mask: maskL
          });
        }

        // Right hair & right denim shoulder edge streaks extending outward to the right
        const maskR = this.faceMaskFactor(uRight, v);
        if (maskR > 0.35 && v > 0.22 && this.rand(seed++) < (v > 0.65 ? 0.55 : 0.66)) {
          const p = this.getPixel(data, w, Math.max(0, rightEdge - 4), y);
          const luma = Math.round(0.299 * p.r + 0.587 * p.g + 0.114 * p.b);
          this.hStreaks.push({
            u: uRight,
            v,
            dir: 1,
            baseLen: 0.018 + this.rand(seed++) * (v > 0.65 ? 0.085 : 0.095),
            thickness: 1 + Math.floor(this.rand(seed++) * 2.1),
            alpha: 0.18 + this.rand(seed++) * 0.48,
            gray: Math.min(125, Math.max(22, Math.round(luma * 0.68))),
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.6 + this.rand(seed++) * 1.3,
            mask: maskR
          });
        }

        // Floating ASCII micro-glyphs near outer hair & jacket edges
        if (maskL > 0.5 && this.rand(seed++) < 0.36) {
          this.glyphs.push({
            u: uLeft - (0.01 + this.rand(seed++) * 0.12),
            v,
            dir: -1,
            charIdx: Math.floor(this.rand(seed++) * GLYPHS.length),
            size: 8 + this.rand(seed++) * 4.5,
            alpha: 0.25 + this.rand(seed++) * 0.5,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.9 + this.rand(seed++) * 1.8
          });
        }
        if (maskR > 0.5 && v > 0.28 && this.rand(seed++) < 0.3) {
          this.glyphs.push({
            u: uRight + (0.012 + this.rand(seed++) * 0.11),
            v,
            dir: 1,
            charIdx: Math.floor(this.rand(seed++) * GLYPHS.length),
            size: 8 + this.rand(seed++) * 4.2,
            alpha: 0.22 + this.rand(seed++) * 0.45,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.8 + this.rand(seed++) * 1.7
          });
        }
      }

      // 2. Scan top crown silhouette for crisp vertical pixel-sort needles (like ref #2)
      const colStep = this.isCoarse ? 8 : 5;
      for (let x = Math.floor(w * 0.12); x < Math.floor(w * 0.56); x += colStep) {
        let topEdge = -1;
        for (let y = 2; y < Math.floor(h * 0.38); y += 2) {
          const p = this.getPixel(data, w, x, y);
          if (p.a > 120) {
            topEdge = y;
            break;
          }
        }
        if (topEdge === -1) continue;

        const u = x / w;
        const v = topEdge / h;
        const mask = this.faceMaskFactor(u, v);
        if (mask < 0.3) continue;

        if (this.rand(seed++) < 0.72) {
          this.vNeedles.push({
            u,
            v,
            baseLen: 0.018 + this.rand(seed++) * 0.072,
            width: this.rand(seed++) > 0.65 ? 1.8 : 1.0,
            alpha: 0.24 + this.rand(seed++) * 0.54,
            gray: 22 + Math.floor(this.rand(seed++) * 60),
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.8 + this.rand(seed++) * 1.5,
            mask
          });
        }
      }

      // 3. Curated internal scanline glitch slices ONLY in lower jacket & far outer hair
      const sliceCount = this.isCoarse ? 14 : 22;
      for (let i = 0; i < sliceCount; i++) {
        const isJacket = i < sliceCount * 0.65;
        const v = isJacket
          ? 0.7 + this.rand(seed++) * 0.26
          : 0.18 + this.rand(seed++) * 0.44;
        const uStart = isJacket
          ? this.rand(seed++) * 0.82
          : this.rand(seed++) < 0.62
            ? 0.02 + this.rand(seed++) * 0.14
            : 0.64 + this.rand(seed++) * 0.14;
        const sliceW = isJacket
          ? 0.08 + this.rand(seed++) * 0.22
          : 0.05 + this.rand(seed++) * 0.1;
        const sliceH = 0.004 + this.rand(seed++) * 0.012;

        // Guarantee zero overlap with the face safe zone
        const centerU = uStart + sliceW * 0.5;
        if (this.faceMaskFactor(centerU, v) < 0.82) continue;

        this.slices.push({
          u: uStart,
          v,
          w: sliceW,
          h: sliceH,
          dir: this.rand(seed++) > 0.5 ? 1 : -1,
          phase: this.rand(seed++) * Math.PI * 2,
          speed: 0.9 + this.rand(seed++) * 1.9,
          maxShift: isJacket ? 0.028 : 0.024
        });
      }
    }

    resizeCanvas() {
      const rect = this.wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * (1 + this.bleedX * 2));
      const ch = Math.round(rect.height * (1 + this.bleedTop + this.bleedBottom));

      this.cssW = cw;
      this.cssH = ch;
      this.imgRect = {
        x: rect.width * this.bleedX,
        y: rect.height * this.bleedTop,
        w: rect.width,
        h: rect.height
      };

      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      this.canvas.style.width = `${cw}px`;
      this.canvas.style.height = `${ch}px`;
      this.canvas.style.left = `${-rect.width * this.bleedX}px`;
      this.canvas.style.top = `${-rect.height * this.bleedTop}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    bindEvents() {
      const hero = document.getElementById('home') || this.wrap;

      window.addEventListener(
        'pointermove',
        (e) => {
          if (this.isCoarse || !this.isVisible || !this.isReady) return;
          const rect = this.canvas.getBoundingClientRect();
          const insideWrap =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;

          this.pointer.inside = insideWrap;
          if (insideWrap) {
            const nx = (e.clientX - rect.left) / rect.width;
            const ny = (e.clientY - rect.top) / rect.height;
            this.pointer.vx = nx - this.pointer.x;
            this.pointer.vy = ny - this.pointer.y;
            this.pointer.x = nx;
            this.pointer.y = ny;
            this.pointer.energy = Math.min(1, this.pointer.energy + 0.32);
          }
        },
        { passive: true }
      );

      hero.addEventListener('pointerdown', (e) => {
        if (this.reducedMotion || !this.isReady) return;
        const rect = this.canvas.getBoundingClientRect();
        if (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        ) {
          this.pointer.x = (e.clientX - rect.left) / rect.width;
          this.pointer.y = (e.clientY - rect.top) / rect.height;
          this.pulse = 1;
        }
      });

      document.addEventListener('pointerleave', () => {
        this.pointer.inside = false;
      });

      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this.isCoarse =
            window.matchMedia('(hover: none), (pointer: coarse)').matches ||
            window.innerWidth <= 820;
          this.resizeCanvas();
          if (this.reducedMotion && this.isReady) this.renderFrame(0);
        }, 120);
      });

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries) => {
            this.isVisible = entries[0].isIntersecting;
          },
          { threshold: 0.01 }
        );
        io.observe(hero);
      }
    }

    // Computes local reactivity [0..1] for any normalized point (u, v) on the portrait
    localEnergy(u, v, t) {
      const ix = (this.imgRect.x + u * this.imgRect.w) / this.cssW;
      const iy = (this.imgRect.y + v * this.imgRect.h) / this.cssH;

      let energy = 0;

      // Ambient breathing wave so the portrait always feels subtly alive
      const ambient = 0.22 + 0.14 * Math.sin(t * 1.15 + v * 6.5 + u * 3.0);
      energy += ambient;

      if (this.isCoarse) {
        // Mobile autonomous traveling wave (sweeps around hair -> crown -> shoulders)
        const waveAngle = t * 0.85;
        const focusU = 0.5 + Math.cos(waveAngle) * 0.42;
        const focusV = 0.46 + Math.sin(waveAngle * 0.7) * 0.34;
        const d = Math.hypot(u - focusU, v - focusV);
        energy += Math.max(0, 1 - d / 0.48) * 0.68;
      } else if (this.pointer.inside && this.pointer.energy > 0.02) {
        // Desktop localized hover distortion
        const d = Math.hypot(ix - this.pointer.x, iy - this.pointer.y);
        const radius = 0.28;
        if (d < radius) {
          const f = 1 - d / radius;
          energy += f * f * (0.95 + this.pointer.energy * 0.45);
        }
      }

      // Tap / click glitch pulse
      if (this.pulse > 0.02) {
        energy += this.pulse * 0.85;
      }

      return Math.min(1.5, energy);
    }

    renderFrame(t) {
      if (!this.srcW || !this.imgRect) return;
      const ctx = this.ctx;
      const ir = this.imgRect;

      ctx.clearRect(0, 0, this.cssW, this.cssH);

      // 1. Base portrait drawn razor-sharp (face is 100% preserved)
      ctx.drawImage(this.srcCanvas, ir.x, ir.y, ir.w, ir.h);

      // 2. Outer-zone horizontal glitch slices (strictly outside face mask)
      for (let i = 0; i < this.slices.length; i++) {
        const s = this.slices[i];
        const e = this.localEnergy(s.u + s.w * 0.5, s.v, t);
        const trigger = Math.sin(t * s.speed * 2.2 + s.phase);
        if (trigger < 0.25 && e < 0.65 && this.pulse < 0.15) continue;

        const shiftStrength = Math.max(0, (e - 0.18) * 1.15);
        const shiftPx = s.dir * s.maxShift * ir.w * shiftStrength * (0.5 + 0.5 * trigger);
        if (Math.abs(shiftPx) < 1) continue;

        const sx = Math.round(s.u * this.srcW);
        const sy = Math.round(s.v * this.srcH);
        const sw = Math.min(this.srcW - sx, Math.round(s.w * this.srcW));
        const sh = Math.max(2, Math.round(s.h * this.srcH));

        const dx = ir.x + s.u * ir.w + shiftPx;
        const dy = ir.y + s.v * ir.h;
        const dw = s.w * ir.w;
        const dh = Math.max(2, s.h * ir.h);

        // Subtle crisp white/black cutout seam then shifted slice
        ctx.clearRect(ir.x + s.u * ir.w, dy, dw, dh);
        ctx.drawImage(this.srcCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
      }

      // 3. Horizontal pixel-sort / monochrome ink streaks extending from hair & jacket
      for (let i = 0; i < this.hStreaks.length; i++) {
        const st = this.hStreaks[i];
        const e = this.localEnergy(st.u, st.v, t);
        const wave = 0.62 + 0.38 * Math.sin(t * st.speed + st.phase);
        const len = st.baseLen * ir.w * wave * (0.35 + e * 0.92) * st.mask;
        if (len < 3) continue;

        const x0 = ir.x + st.u * ir.w;
        const y0 = ir.y + st.v * ir.h;
        const x1 = x0 + st.dir * len;
        const alpha = Math.min(0.88, st.alpha * (0.45 + e * 0.6) * st.mask);

        const grad = ctx.createLinearGradient(x0, y0, x1, y0);
        grad.addColorStop(0, `rgba(${st.gray}, ${st.gray}, ${st.gray}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(${st.gray}, ${st.gray}, ${st.gray}, ${(alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${st.gray}, ${st.gray}, ${st.gray}, 0)`);

        ctx.fillStyle = grad;
        ctx.fillRect(Math.min(x0, x1), y0 - st.thickness * 0.5, Math.abs(len), st.thickness);

        // Crisp dot/pixel cap on active streaks
        if (e > 0.58 && (i % 3 === 0)) {
          ctx.fillStyle = `rgba(22, 22, 22, ${(alpha * 0.85).toFixed(3)})`;
          ctx.fillRect(x1 - st.dir * 2, y0 - st.thickness * 0.5, 2, st.thickness);
        }
      }

      // 4. Vertical crown pixel-sort needles (rising gently off top hair)
      for (let i = 0; i < this.vNeedles.length; i++) {
        const nd = this.vNeedles[i];
        const e = this.localEnergy(nd.u, nd.v, t);
        const wave = 0.55 + 0.45 * Math.cos(t * nd.speed * 1.2 + nd.phase);
        const len = nd.baseLen * ir.h * wave * (0.38 + e * 0.95) * nd.mask;
        if (len < 3) continue;

        const x0 = ir.x + nd.u * ir.w;
        const y0 = ir.y + nd.v * ir.h + 2;
        const y1 = y0 - len;
        const alpha = Math.min(0.84, nd.alpha * (0.45 + e * 0.6) * nd.mask);

        const grad = ctx.createLinearGradient(x0, y0, x0, y1);
        grad.addColorStop(0, `rgba(${nd.gray}, ${nd.gray}, ${nd.gray}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(${nd.gray}, ${nd.gray}, ${nd.gray}, ${(alpha * 0.38).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${nd.gray}, ${nd.gray}, ${nd.gray}, 0)`);

        ctx.fillStyle = grad;
        ctx.fillRect(x0 - nd.width * 0.5, y1, nd.width, len);
      }

      // 5. Floating monochrome ASCII / micro-code fragments around the silhouette
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.glyphs.length; i++) {
        const g = this.glyphs[i];
        const e = this.localEnergy(g.u, g.v, t);
        const osc = Math.sin(t * g.speed + g.phase);
        const driftX = g.dir * (osc * 4 + e * 14);
        const driftY = Math.cos(t * g.speed * 0.7 + g.phase) * 2.5;

        const x = ir.x + g.u * ir.w + driftX;
        const y = ir.y + g.v * ir.h + driftY;
        const alpha = Math.min(0.82, g.alpha * (0.28 + e * 0.65) * (0.55 + 0.45 * Math.abs(osc)));
        if (alpha < 0.08) continue;

        // Subtle character scramble when energy is high (hover or mobile wave)
        const scramble = e > 0.55 ? Math.floor(t * 9 + i * 3) : 0;
        const ch = GLYPHS[(g.charIdx + scramble) % GLYPHS.length];

        ctx.font = `600 ${g.size.toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = `rgba(22, 22, 22, ${alpha.toFixed(3)})`;
        ctx.fillText(ch, x, y);
      }
    }

    tick(ts) {
      const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
      this.lastTs = ts;

      if (this.isVisible && this.isReady) {
        this.time += dt;
        this.pointer.energy *= this.pointer.inside ? 0.96 : 0.9;
        this.pulse *= 0.88;
        this.renderFrame(this.time);
      }

      this.rafId = requestAnimationFrame((next) => this.tick(next));
    }

    start() {
      if (!this.rafId) {
        this.rafId = requestAnimationFrame((ts) => this.tick(ts));
      }
    }
  }

  /* ========================================================================
     TITLE GLITCH ENGINE (PORT / FOLIO behind portrait)
     Shares exact monochrome B&W pixel-sort, vertical needle, scanline slice
     & floating ASCII micro-code language so Hero feels 100% unified.
     ======================================================================== */
  class TitleGlitchEngine {
    constructor(canvas, lockup, titleEl) {
      this.canvas = canvas;
      this.lockup = lockup;
      this.titleEl = titleEl;
      this.leftEl = titleEl.querySelector('.hero-word-left');
      this.rightEl = titleEl.querySelector('.hero-word-right');
      this.ctx = canvas.getContext('2d', { alpha: true });

      this.srcCanvas = document.createElement('canvas');
      this.srcCtx = this.srcCanvas.getContext('2d', { willReadFrequently: true });
      this.cssW = 0;
      this.cssH = 0;
      this.srcW = 0;
      this.srcH = 0;
      this.padX = 48;
      this.padY = 38;

      this.hStreaks = [];
      this.vNeedles = [];
      this.glyphs = [];
      this.slices = [];

      this.pointer = {
        inside: false,
        x: 0.5,
        y: 0.5,
        energy: 0
      };
      this.pulse = 0;
      this.time = 0;
      this.lastTs = 0;
      this.isVisible = true;
      this.isReady = false;
      this.rafId = null;

      this.isCoarse =
        window.matchMedia('(hover: none), (pointer: coarse)').matches ||
        window.innerWidth <= 820;
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.init();
    }

    rand(seed) {
      const s = Math.sin(seed * 191.3 + 419.7) * 43758.5453;
      return s - Math.floor(s);
    }

    init() {
      this.bindEvents();
      const buildWhenReady = () => {
        this.rebuild();
        if (this.reducedMotion) {
          this.renderFrame(0);
        } else {
          this.start();
        }
      };

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(buildWhenReady);
      } else {
        setTimeout(buildWhenReady, 180);
      }
    }

    bindEvents() {
      const hero = document.getElementById('home') || this.lockup;

      window.addEventListener(
        'pointermove',
        (e) => {
          if (this.isCoarse || !this.isVisible || !this.isReady) return;
          const rect = this.canvas.getBoundingClientRect();
          const inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;

          this.pointer.inside = inside;
          if (inside) {
            this.pointer.x = (e.clientX - rect.left) / rect.width;
            this.pointer.y = (e.clientY - rect.top) / rect.height;
            this.pointer.energy = Math.min(1, this.pointer.energy + 0.3);
          }
        },
        { passive: true }
      );

      hero.addEventListener('pointerdown', (e) => {
        if (this.reducedMotion || !this.isReady) return;
        const rect = this.canvas.getBoundingClientRect();
        if (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        ) {
          this.pointer.x = (e.clientX - rect.left) / rect.width;
          this.pointer.y = (e.clientY - rect.top) / rect.height;
          this.pulse = 1;
        }
      });

      document.addEventListener('pointerleave', () => {
        this.pointer.inside = false;
      });

      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this.isCoarse =
            window.matchMedia('(hover: none), (pointer: coarse)').matches ||
            window.innerWidth <= 820;
          this.rebuild();
          if (this.reducedMotion && this.isReady) this.renderFrame(0);
        }, 140);
      });

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries) => {
            this.isVisible = entries[0].isIntersecting;
          },
          { threshold: 0.01 }
        );
        io.observe(hero);
      }
    }

    rebuild() {
      if (!this.leftEl || !this.rightEl) return;
      const lockRect = this.lockup.getBoundingClientRect();
      const titleRect = this.titleEl.getBoundingClientRect();
      if (!titleRect.width || !titleRect.height) return;

      this.padX = this.isCoarse ? 26 : 64;
      this.padY = this.isCoarse ? 24 : 44;

      this.cssW = Math.round(titleRect.width + this.padX * 2);
      this.cssH = Math.round(titleRect.height + this.padY * 2);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.cssW * dpr);
      this.canvas.height = Math.round(this.cssH * dpr);
      this.canvas.style.width = `${this.cssW}px`;
      this.canvas.style.height = `${this.cssH}px`;
      this.canvas.style.left = `${Math.round(titleRect.left - lockRect.left - this.padX)}px`;
      this.canvas.style.top = `${Math.round(titleRect.top - lockRect.top - this.padY)}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Offscreen rasterization of PORT & FOLIO at exact DOM positions
      const sampleScale = this.isCoarse ? 1 : 1;
      this.srcW = Math.max(1, Math.round(this.cssW * sampleScale));
      this.srcH = Math.max(1, Math.round(this.cssH * sampleScale));
      this.srcCanvas.width = this.srcW;
      this.srcCanvas.height = this.srcH;

      const sctx = this.srcCtx;
      sctx.setTransform(sampleScale, 0, 0, sampleScale, 0, 0);
      sctx.clearRect(0, 0, this.cssW, this.cssH);

      const cs = window.getComputedStyle(this.titleEl);
      sctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      sctx.fillStyle = cs.color || '#161616';
      sctx.textBaseline = 'middle';
      sctx.textAlign = 'left';
      if ('letterSpacing' in sctx) {
        sctx.letterSpacing = cs.letterSpacing;
      }

      const leftRect = this.leftEl.getBoundingClientRect();
      const rightRect = this.rightEl.getBoundingClientRect();
      const originX = titleRect.left - this.padX;
      const originY = titleRect.top - this.padY;

      // Measure visual vertical center accurately using actualBoundingBox
      const drawWord = (word, rect) => {
        const m = sctx.measureText(word);
        const x = rect.left - originX;
        const centerY = rect.top - originY + rect.height * 0.5;
        const offset =
          typeof m.actualBoundingBoxAscent === 'number' &&
          typeof m.actualBoundingBoxDescent === 'number'
            ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * 0.5
            : 0;
        // textBaseline='alphabetic' gives pixel-accurate match with measureText
        sctx.textBaseline = 'alphabetic';
        sctx.fillText(word, x, centerY + offset);
      };

      drawWord(this.leftEl.textContent.trim(), leftRect);
      drawWord(this.rightEl.textContent.trim(), rightRect);

      const imgData = sctx.getImageData(0, 0, this.srcW, this.srcH).data;
      this.sampleFeatures(imgData, this.srcW, this.srcH);

      this.lockup.classList.add('is-title-glitch-ready');
      this.isReady = true;
    }

    sampleFeatures(data, w, h) {
      this.hStreaks = [];
      this.vNeedles = [];
      this.glyphs = [];
      this.slices = [];

      let seed = 101;
      const rowStep = this.isCoarse ? 5 : 4;

      // 1. Horizontal edge streaks from outer left/right edges of PORT & FOLIO
      for (let y = 2; y < h - 2; y += rowStep) {
        let leftEdge = -1;
        let rightEdge = -1;
        for (let x = 2; x < w - 2; x += 2) {
          if (data[(y * w + x) * 4 + 3] > 140) {
            if (leftEdge === -1) leftEdge = x;
            rightEdge = x;
          }
        }
        if (leftEdge === -1) continue;

        const v = y / h;
        const uLeft = leftEdge / w;
        const uRight = rightEdge / w;

        // Left outer streaks radiating off the "P"
        if (this.rand(seed++) < 0.72) {
          this.hStreaks.push({
            u: uLeft,
            v,
            dir: -1,
            baseLen: 10 + this.rand(seed++) * (this.isCoarse ? 20 : 48),
            thickness: this.rand(seed++) > 0.6 ? 2 : 1,
            alpha: 0.22 + this.rand(seed++) * 0.5,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.75 + this.rand(seed++) * 1.4
          });
        }

        // Right outer streaks radiating off the "O"
        if (this.rand(seed++) < 0.72) {
          this.hStreaks.push({
            u: uRight,
            v,
            dir: 1,
            baseLen: 10 + this.rand(seed++) * (this.isCoarse ? 20 : 48),
            thickness: this.rand(seed++) > 0.6 ? 2 : 1,
            alpha: 0.22 + this.rand(seed++) * 0.5,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.75 + this.rand(seed++) * 1.4
          });
        }

        // Floating ASCII glyphs along outer left/right flanks
        if (this.rand(seed++) < (this.isCoarse ? 0.22 : 0.34)) {
          this.glyphs.push({
            u: uLeft - (12 + this.rand(seed++) * (this.isCoarse ? 14 : 38)) / w,
            v,
            dir: -1,
            charIdx: Math.floor(this.rand(seed++) * GLYPHS.length),
            size: this.isCoarse ? 7.5 + this.rand(seed++) * 2.5 : 8.5 + this.rand(seed++) * 3.5,
            alpha: 0.2 + this.rand(seed++) * 0.48,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.8 + this.rand(seed++) * 1.6
          });
        }
        if (this.rand(seed++) < (this.isCoarse ? 0.22 : 0.34)) {
          this.glyphs.push({
            u: uRight + (12 + this.rand(seed++) * (this.isCoarse ? 14 : 38)) / w,
            v,
            dir: 1,
            charIdx: Math.floor(this.rand(seed++) * GLYPHS.length),
            size: this.isCoarse ? 7.5 + this.rand(seed++) * 2.5 : 8.5 + this.rand(seed++) * 3.5,
            alpha: 0.2 + this.rand(seed++) * 0.48,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.8 + this.rand(seed++) * 1.6
          });
        }
      }

      // 2. Vertical pixel-sort needles along top & subtle bottom edges of every letter
      const colStep = this.isCoarse ? 8 : 6;
      for (let x = 2; x < w - 2; x += colStep) {
        let topEdge = -1;
        let botEdge = -1;
        for (let y = 2; y < h - 2; y += 2) {
          if (data[(y * w + x) * 4 + 3] > 140) {
            if (topEdge === -1) topEdge = y;
            botEdge = y;
          }
        }
        if (topEdge === -1) continue;

        const u = x / w;
        if (this.rand(seed++) < 0.62) {
          this.vNeedles.push({
            u,
            v: topEdge / h,
            dir: -1,
            baseLen: 8 + this.rand(seed++) * (this.isCoarse ? 16 : 30),
            width: this.rand(seed++) > 0.65 ? 1.6 : 1,
            alpha: 0.18 + this.rand(seed++) * 0.46,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.75 + this.rand(seed++) * 1.5
          });
        }
        if (this.rand(seed++) < 0.34) {
          this.vNeedles.push({
            u,
            v: botEdge / h,
            dir: 1,
            baseLen: 6 + this.rand(seed++) * (this.isCoarse ? 12 : 20),
            width: 1,
            alpha: 0.14 + this.rand(seed++) * 0.34,
            phase: this.rand(seed++) * Math.PI * 2,
            speed: 0.65 + this.rand(seed++) * 1.3
          });
        }
      }

      // 3. Thin horizontal glitch slices inside the black letters
      const sliceCount = this.isCoarse ? 10 : 18;
      for (let i = 0; i < sliceCount; i++) {
        this.slices.push({
          u: 0.04 + this.rand(seed++) * 0.84,
          v: 0.24 + this.rand(seed++) * 0.52,
          w: 0.06 + this.rand(seed++) * 0.16,
          h: 2 + Math.floor(this.rand(seed++) * (this.isCoarse ? 3 : 5)),
          dir: this.rand(seed++) > 0.5 ? 1 : -1,
          phase: this.rand(seed++) * Math.PI * 2,
          speed: 0.9 + this.rand(seed++) * 2.0,
          maxShift: this.isCoarse ? 6 : 12
        });
      }
    }

    localEnergy(u, v, t) {
      let energy = 0.2 + 0.12 * Math.sin(t * 1.15 + u * 6.0);

      if (this.isCoarse) {
        const waveU = 0.5 + Math.cos(t * 0.85) * 0.48;
        const d = Math.abs(u - waveU);
        energy += Math.max(0, 1 - d / 0.36) * 0.65;
      } else if (this.pointer.inside && this.pointer.energy > 0.02) {
        const d = Math.hypot((u - this.pointer.x) * 1.3, v - this.pointer.y);
        const radius = 0.34;
        if (d < radius) {
          const f = 1 - d / radius;
          energy += f * f * (0.95 + this.pointer.energy * 0.45);
        }
      }

      if (this.pulse > 0.02) {
        energy += this.pulse * 0.85;
      }
      return Math.min(1.5, energy);
    }

    renderFrame(t) {
      if (!this.srcW || !this.cssW) return;
      const ctx = this.ctx;
      const w = this.cssW;
      const h = this.cssH;

      ctx.clearRect(0, 0, w, h);

      // 1. Crisp base PORT / FOLIO typography
      ctx.drawImage(this.srcCanvas, 0, 0, w, h);

      // 2. Subtle horizontal glitch slices across letters
      for (let i = 0; i < this.slices.length; i++) {
        const s = this.slices[i];
        const e = this.localEnergy(s.u + s.w * 0.5, s.v, t);
        const trigger = Math.sin(t * s.speed * 2.1 + s.phase);
        if (trigger < 0.32 && e < 0.68 && this.pulse < 0.15) continue;

        const shiftPx = s.dir * s.maxShift * Math.max(0, e - 0.18) * (0.5 + 0.5 * trigger);
        if (Math.abs(shiftPx) < 1) continue;

        const sy = Math.round(s.v * h);
        const sx = Math.round(s.u * w);
        const sw = Math.round(s.w * w);
        const sh = s.h;

        ctx.clearRect(sx, sy, sw, sh);
        ctx.drawImage(this.srcCanvas, sx, sy, sw, sh, sx + shiftPx, sy, sw, sh);
      }

      // 3. Horizontal monochrome streaks off P and O outer flanks
      for (let i = 0; i < this.hStreaks.length; i++) {
        const st = this.hStreaks[i];
        const e = this.localEnergy(st.u, st.v, t);
        const wave = 0.58 + 0.42 * Math.sin(t * st.speed + st.phase);
        const len = st.baseLen * wave * (0.32 + e * 0.88);
        if (len < 3) continue;

        const x0 = st.u * w;
        const y0 = st.v * h;
        const x1 = x0 + st.dir * len;
        const alpha = Math.min(0.84, st.alpha * (0.4 + e * 0.58));

        const grad = ctx.createLinearGradient(x0, y0, x1, y0);
        grad.addColorStop(0, `rgba(22, 22, 22, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(22, 22, 22, ${(alpha * 0.4).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(22, 22, 22, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(Math.min(x0, x1), y0 - st.thickness * 0.5, Math.abs(len), st.thickness);

        if (e > 0.6 && i % 3 === 0) {
          ctx.fillStyle = `rgba(22, 22, 22, ${(alpha * 0.8).toFixed(3)})`;
          ctx.fillRect(x1 - st.dir * 2, y0 - st.thickness * 0.5, 2, st.thickness);
        }
      }

      // 4. Vertical pixel-sort needles rising off letter tops & subtle baseline drops
      for (let i = 0; i < this.vNeedles.length; i++) {
        const nd = this.vNeedles[i];
        const e = this.localEnergy(nd.u, nd.v, t);
        const wave = 0.52 + 0.48 * Math.cos(t * nd.speed * 1.15 + nd.phase);
        const len = nd.baseLen * wave * (0.3 + e * 0.9);
        if (len < 3) continue;

        const x0 = nd.u * w;
        const y0 = nd.v * h;
        const y1 = y0 + nd.dir * len;
        const alpha = Math.min(0.76, nd.alpha * (0.36 + e * 0.56));

        const grad = ctx.createLinearGradient(x0, y0, x0, y1);
        grad.addColorStop(0, `rgba(22, 22, 22, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(22, 22, 22, ${(alpha * 0.32).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(22, 22, 22, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(x0 - nd.width * 0.5, Math.min(y0, y1), nd.width, Math.abs(len));
      }

      // 5. Floating monochrome ASCII micro-code fragments
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.glyphs.length; i++) {
        const g = this.glyphs[i];
        const e = this.localEnergy(g.u, g.v, t);
        const osc = Math.sin(t * g.speed + g.phase);
        const x = g.u * w + g.dir * (osc * 3 + e * 10);
        const y = g.v * h + Math.cos(t * g.speed * 0.7 + g.phase) * 2;
        const alpha = Math.min(0.78, g.alpha * (0.25 + e * 0.6) * (0.5 + 0.5 * Math.abs(osc)));
        if (alpha < 0.08) continue;

        const scramble = e > 0.55 ? Math.floor(t * 9 + i * 3) : 0;
        const ch = GLYPHS[(g.charIdx + scramble) % GLYPHS.length];
        ctx.font = `600 ${g.size.toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = `rgba(22, 22, 22, ${alpha.toFixed(3)})`;
        ctx.fillText(ch, x, y);
      }
    }

    tick(ts) {
      const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
      this.lastTs = ts;

      if (this.isVisible && this.isReady) {
        this.time += dt;
        this.pointer.energy *= this.pointer.inside ? 0.96 : 0.9;
        this.pulse *= 0.88;
        this.renderFrame(this.time);
      }

      this.rafId = requestAnimationFrame((next) => this.tick(next));
    }

    start() {
      if (!this.rafId) {
        this.rafId = requestAnimationFrame((ts) => this.tick(ts));
      }
    }
  }

  function bootstrap() {
    const wrap = document.querySelector('.hero-portrait-wrap');
    const img = wrap && wrap.querySelector('.hero-portrait-img');
    const canvas = document.getElementById('portrait-glitch-canvas');
    if (wrap && img && canvas) {
      new PortraitGlitchEngine(canvas, img, wrap);
    }

    const lockup = document.querySelector('.hero-lockup');
    const titleEl = lockup && lockup.querySelector('.hero-title--split');
    const titleCanvas = document.getElementById('title-glitch-canvas');
    if (lockup && titleEl && titleCanvas) {
      new TitleGlitchEngine(titleCanvas, lockup, titleEl);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
