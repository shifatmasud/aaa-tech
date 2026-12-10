import * as THREE from "three";

export type Demo = {
  scene: THREE.Scene;
  camera: THREE.Camera;
  update: (t: number, dt: number) => void;
  dispose: () => void;
};

export type DemoFactory = () => Demo;

type Entry = {
  el: HTMLElement;
  factory: DemoFactory;
  demo: Demo | null;
  t: number;
  visible: boolean;
  observer: IntersectionObserver;
};

const MAX_DPR = 2;

function attachRenderer(renderer: THREE.WebGLRenderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
}

class GridHost {
  private renderer: THREE.WebGLRenderer | null = null;
  private entries: Entry[] = [];
  private raf = 0;
  private last = 0;
  private paused = false;
  private failed = false;

  private ensure() {
    if (this.renderer || this.failed) return this.renderer;
    try {
      const canvas = document.createElement("canvas");
      canvas.className = "gl-layer";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
      attachRenderer(renderer);
      renderer.setSize(window.innerWidth, window.innerHeight);
      canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
      this.renderer = renderer;
      window.addEventListener("resize", this.onResize);
      return renderer;
    } catch {
      this.failed = true;
      document.documentElement.dataset.gl = "off";
      return null;
    }
  }

  private onResize = () => {
    if (!this.renderer) return;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  register(el: HTMLElement, factory: DemoFactory) {
    const renderer = this.ensure();
    if (!renderer) return { destroy: () => {} };

    let entry!: Entry;
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) entry.visible = record.isIntersecting;
      },
      { rootMargin: "260px 0px" }
    );
    entry = { el, factory, demo: null, t: 0, visible: false, observer };
    this.entries.push(entry);
    observer.observe(el);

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
    if (!this.renderer) return;
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 0.05);
    this.last = now;
    if (this.paused || document.hidden) return;

    const renderer = this.renderer;
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setScissorTest(false);
    renderer.setClearColor(0x000000, 0);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.clear(true, true, false);

    for (const entry of this.entries) {
      if (!entry.visible) continue;
      const rect = entry.el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
      if (rect.right < 0 || rect.left > window.innerWidth) continue;

      if (!entry.demo) entry.demo = entry.factory();
      entry.t += dt;
      entry.demo.update(entry.t, dt);

      const y = size.y - rect.bottom;
      renderer.setScissorTest(true);
      renderer.setViewport(rect.left, y, rect.width, rect.height);
      renderer.setScissor(rect.left, y, rect.width, rect.height);
      renderer.render(entry.demo.scene, entry.demo.camera);
    }
    renderer.setScissorTest(false);
  };
}

export const gridHost = new GridHost();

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
      alpha: true,
      powerPreference: "high-performance"
    });
    attachRenderer(this.renderer);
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
    this.renderer.setSize(width, height, false);
    const camera = this.demo.camera as THREE.PerspectiveCamera & THREE.OrthographicCamera;
    if (camera.isPerspectiveCamera) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    } else if (camera.isOrthographicCamera) {
      const baseAspect = 1.6;
      const aspect = width / height;
      const scale = Math.max(1, baseAspect / aspect);
      camera.left = -6.4 * 0.5 * scale;
      camera.right = 6.4 * 0.5 * scale;
      camera.updateProjectionMatrix();
    }
  }

  private draw(dt: number) {
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 400;
    this.time += dt;
    this.demo.update(this.time, dt);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.clear(true, true, false);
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
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 400;
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.clear(true, true, false);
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
