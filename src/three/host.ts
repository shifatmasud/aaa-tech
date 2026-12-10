import * as THREE from "three";
import "./physics";

export type Demo = {
  scene: THREE.Scene;
  camera: THREE.Camera;
  update: (t: number, dt: number) => void;
  dispose: () => void;
};

export type DemoFactory = () => Demo;

type Entry = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  factory: DemoFactory;
  demo: Demo | null;
  t: number;
  visible: boolean;
  observer: IntersectionObserver;
};

const MAX_DPR = 2;
const STAGE_BG = 0xd4e4ee;

/**
 * Applies a canvas size to a demo camera without ever stretching the picture:
 * perspective cameras only need their aspect, orthographic cameras keep the
 * design window stored by `axo()` and expand the wider axis (revealing more
 * scene) instead of squeezing the composition into a different aspect.
 */
export function fitCameraToCanvas(camera: THREE.Camera, width: number, height: number) {
  if (width < 1 || height < 1) return;
  const aspect = width / height;
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    const perspective = camera as THREE.PerspectiveCamera;
    if (Math.abs(perspective.aspect - aspect) > 0.0005) {
      perspective.aspect = aspect;
      perspective.updateProjectionMatrix();
    }
    return;
  }
  if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
    const ortho = camera as THREE.OrthographicCamera;
    const frame = ortho.userData.frame as { halfW: number; halfH: number } | undefined;
    if (!frame || !frame.halfW || !frame.halfH) return;
    const design = frame.halfW / frame.halfH;
    let halfW: number;
    let halfH: number;
    if (aspect >= design) {
      halfH = frame.halfH;
      halfW = halfH * aspect;
    } else {
      halfW = frame.halfW;
      halfH = halfW / aspect;
    }
    if (
      Math.abs(ortho.left + halfW) > 0.0005 ||
      Math.abs(ortho.right - halfW) > 0.0005 ||
      Math.abs(ortho.top - halfH) > 0.0005 ||
      Math.abs(ortho.bottom + halfH) > 0.0005
    ) {
      ortho.left = -halfW;
      ortho.right = halfW;
      ortho.top = halfH;
      ortho.bottom = -halfH;
      ortho.updateProjectionMatrix();
    }
  }
}

export class SoloStage {
  private renderer: THREE.WebGLRenderer;
  private demo: Demo;
  private raf = 0;
  private last = 0;
  private paused = false;
  private speed = 1;
  private time = 0;
  private observer: ResizeObserver;
  private destroyed = false;

  constructor(
    private container: HTMLElement,
    factory: DemoFactory,
    startAt = 0
  ) {
    const canvas = document.createElement("canvas");
    canvas.className = "solo-canvas";
    container.appendChild(canvas);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(STAGE_BG, 1);
    this.demo = factory();
    this.time = startAt;
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private resize() {
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 400;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    fitCameraToCanvas(this.demo.camera, width, height);
  }

  private draw(dt: number) {
    this.time += dt;
    this.demo.update(this.time, dt);
    this.renderer.render(this.demo.scene, this.demo.camera);
  }

  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    const raw = Math.min(Math.max((now - this.last) / 1000, 0), 0.05);
    this.last = now;
    this.draw(this.paused ? 0 : raw * this.speed);
  };

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  setSpeed(speed: number) {
    this.speed = speed;
  }

  seek(time: number) {
    this.time = Math.max(0, time);
    this.demo.update(this.time, 0);
    this.renderer.render(this.demo.scene, this.demo.camera);
  }

  get currentTime() {
    return this.time;
  }

  dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.demo.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/**
 * Grid host: ONE offscreen WebGL renderer blits each visible card's scene into
 * that card's own <canvas>. The canvas lives in the card's stage box, so it
 * scrolls with the DOM on the native compositor (no lag) and is clipped by it.
 */
class GridHost {
  private renderer: THREE.WebGLRenderer | null = null;
  private entries: Entry[] = [];
  private raf = 0;
  private last = 0;
  private paused = false;
  private failed = false;
  private glW = 0;
  private glH = 0;

  private ensure() {
    if (this.renderer || this.failed) return this.renderer;
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance"
      });
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = true;
      renderer.setClearColor(STAGE_BG, 1);
      renderer.domElement.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        this.failed = true;
      });
      this.renderer = renderer;
      this.glW = 0;
      this.glH = 0;
      return renderer;
    } catch {
      this.failed = true;
      document.documentElement.dataset.gl = "off";
      return null;
    }
  }

  register(canvas: HTMLCanvasElement, factory: DemoFactory) {
    const renderer = this.ensure();
    if (!renderer) return { destroy: () => {} };

    let entry!: Entry;
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) entry.visible = record.isIntersecting;
      },
      { rootMargin: "300px 0px" }
    );
    const ctx = canvas.getContext("2d", { alpha: false });
    entry = { canvas, ctx, factory, demo: null, t: 0, visible: false, observer };
    this.entries.push(entry);
    observer.observe(canvas);

    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
    return {
      destroy: () => {
        observer.disconnect();
        this.entries = this.entries.filter((item) => item !== entry);
        entry.demo?.dispose();
      }
    };
  }

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const renderer = this.renderer;
    if (!renderer) return;
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 0.05);
    this.last = now;
    if (this.paused || document.hidden) return;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    type Job = { entry: Entry; w: number; h: number };
    const jobs: Job[] = [];
    let maxW = 0;
    let maxH = 0;

    for (const entry of this.entries) {
      if (!entry.visible) continue;
      const rect = entry.canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom < -40 || rect.top > vh + 40) continue;
      if (rect.right < -40 || rect.left > vw + 40) continue;

      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (entry.canvas.width !== w) entry.canvas.width = w;
      if (entry.canvas.height !== h) entry.canvas.height = h;
      if (w > maxW) maxW = w;
      if (h > maxH) maxH = h;
      jobs.push({ entry, w, h });
    }
    if (!jobs.length) return;

    if (maxW > this.glW || maxH > this.glH) {
      this.glW = Math.max(this.glW, maxW);
      this.glH = Math.max(this.glH, maxH);
      renderer.setSize(this.glW, this.glH, false);
    }

    const glCanvas = renderer.domElement;

    for (const { entry, w, h } of jobs) {
      if (!entry.demo) entry.demo = entry.factory();
      entry.t += dt;
      entry.demo.update(entry.t, dt);

      fitCameraToCanvas(entry.demo.camera, w, h);

      // Render into the top-left corner of the shared offscreen buffer.
      renderer.setScissorTest(false);
      renderer.setViewport(0, this.glH - h, w, h);
      renderer.render(entry.demo.scene, entry.demo.camera);

      if (entry.ctx) {
        entry.ctx.drawImage(glCanvas, 0, 0, w, h, 0, 0, w, h);
      }
    }
  };
}

export const gridHost = new GridHost();
