"use client";

import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";

/*
 * Dyna memeluk celengan ayam (public/models/dyna-celengan-webjs.js).
 * Skrip 3D-nya berdiri sendiri dan baru dimuat saat komponen ini tampil, satu kali untuk semua halaman.
 */

const SCRIPT_SRC = "/models/dyna-celengan-webjs.js";

type DynaHandle = { canvas: HTMLCanvasElement; jump: () => boolean; setAuto: (value: boolean) => void; destroy: () => void };
type MountOptions = { auto?: boolean; interval?: number; money?: boolean; onTap?: (() => void) | null };

declare global {
  interface Window {
    mountDyna?: (host: HTMLElement, options?: MountOptions) => DynaHandle | null;
  }
}

let scriptLoad: Promise<void> | null = null;

function loadDynaScript() {
  if (window.mountDyna) return Promise.resolve();
  scriptLoad ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scriptLoad = null;
      reject(new Error("Skrip Dyna gagal dimuat."));
    };
    document.head.appendChild(script);
  });
  return scriptLoad;
}

type DynaCelenganProps = {
  className?: string;
  /** Jumps by itself every few seconds. */
  auto?: boolean;
  interval?: number;
  /** Coins and notes burst out on each jump. */
  money?: boolean;
  /** False inside another control: the canvas takes no focus, pointer or screen-reader role, and the parent drives jumps. */
  interactive?: boolean;
  label?: string;
  onTap?: () => void;
  /** Each change makes Dyna jump once. */
  jumpSignal?: number;
};

export default function DynaCelengan({
  className,
  auto = true,
  interval = 4.5,
  money = true,
  interactive = true,
  label,
  onTap,
  jumpSignal = 0,
}: DynaCelenganProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<DynaHandle | null>(null);
  const onTapRef = useRef(onTap);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onTapRef.current = onTap;
  }, [onTap]);

  useEffect(() => {
    let alive = true;
    loadDynaScript()
      .then(() => {
        const host = hostRef.current;
        if (!alive || !host || !window.mountDyna) return;
        const handle = window.mountDyna(host, { auto, interval, money, onTap: () => onTapRef.current?.() });
        if (!handle) {
          setFailed(true);
          return;
        }
        if (!interactive) {
          handle.canvas.tabIndex = -1;
          handle.canvas.removeAttribute("role");
          handle.canvas.setAttribute("aria-hidden", "true");
          handle.canvas.style.pointerEvents = "none";
        } else if (label) {
          handle.canvas.setAttribute("aria-label", label);
        }
        handleRef.current = handle;
      })
      .catch((error: unknown) => {
        console.error("[DynaCelengan]", error instanceof Error ? error.message : error);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, [auto, interval, money, interactive, label]);

  useEffect(() => {
    if (jumpSignal > 0) handleRef.current?.jump();
  }, [jumpSignal]);

  return (
    <div ref={hostRef} className={className}>
      {failed && <span className="dyna-robot-fallback" aria-hidden="true"><Bot size={30} /></span>}
    </div>
  );
}
