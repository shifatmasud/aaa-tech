import { useEffect, useRef } from "react";
import { gridHost } from "../three/host";
import { sceneFor } from "../three/registry";

type Props = {
  sceneId: string;
  className?: string;
  solo?: boolean;
};

/** 16:10 slot: the shared full-viewport renderer paints this element's rectangle. */
export function SceneSlot({ sceneId, className = "thumb" }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handle = gridHost.register(el, sceneFor(sceneId));
    return () => handle.destroy();
  }, [sceneId]);

  return <div ref={ref} className={className} data-scene={sceneId} aria-hidden="true" />;
}
