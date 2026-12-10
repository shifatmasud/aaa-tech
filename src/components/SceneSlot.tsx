import { useEffect, useRef } from "react";
import { gridHost } from "../three/host";
import { sceneFor } from "../three/registry";

type Props = {
  sceneId: string;
  className?: string;
};

/**
 * A 16:10 stage canvas. The shared offscreen renderer paints this exact
 * canvas each frame, so it moves with the DOM on the native compositor.
 */
export function SceneSlot({ sceneId, className = "" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handle = gridHost.register(el, sceneFor(sceneId));
    return () => handle.destroy();
  }, [sceneId]);

  return (
    <canvas
      ref={ref}
      className={`scene-canvas ${className}`.trim()}
      data-scene={sceneId}
      aria-hidden="true"
    />
  );
}
