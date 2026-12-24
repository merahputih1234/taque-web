"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import DynaCelengan from "@/components/DynaCelengan";

const POSITION_KEY = "taque-dyna-companion-position";

type Position = { left: number; top: number };
type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startLeft: number;
  startTop: number;
  moved: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export default function DynaCompanion({ href = "/chat" }: { href?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const positionRef = useRef<Position | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [isBubbleVisible, setIsBubbleVisible] = useState(false);
  const [reactSignal, setReactSignal] = useState(0);
  const suppressClickRef = useRef(false);

  const getLimits = useCallback(() => {
    const bounds = containerRef.current?.getBoundingClientRect();
    const mobileBottomSpace = window.matchMedia("(max-width: 767px)").matches ? 104 : 8;
    return {
      maxLeft: Math.max(8, window.innerWidth - (bounds?.width ?? 0) - 8),
      maxTop: Math.max(8, window.innerHeight - (bounds?.height ?? 0) - mobileBottomSpace),
    };
  }, []);

  const moveTo = useCallback((left: number, top: number) => {
    const limits = getLimits();
    const next = {
      left: clamp(left, 8, limits.maxLeft),
      top: clamp(top, 8, limits.maxTop),
    };
    positionRef.current = next;
    setPosition(next);
    return next;
  }, [getLimits]);

  const savePosition = useCallback((next: Position) => {
    const limits = getLimits();
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify({
        x: limits.maxLeft ? next.left / limits.maxLeft : 0,
        y: limits.maxTop ? next.top / limits.maxTop : 0,
      }));
    } catch (error) {
      console.error("[DynaCompanion] Posisi maskot belum bisa disimpan.", error);
    }
  }, [getLimits]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const restoreFrame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(POSITION_KEY);
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (typeof parsed === "object" && parsed !== null && "x" in parsed && "y" in parsed) {
            const x = parsed.x;
            const y = parsed.y;
            if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) {
              const limits = getLimits();
              moveTo(clamp(x, 0, 1) * limits.maxLeft, clamp(y, 0, 1) * limits.maxTop);
            } else {
              console.warn("[DynaCompanion] Data posisi tersimpan tidak valid; memakai posisi awal.");
            }
          } else {
            console.warn("[DynaCompanion] Data posisi tersimpan tidak valid; memakai posisi awal.");
          }
        }
      } catch (error) {
        console.error("[DynaCompanion] Posisi tersimpan belum bisa dibaca.", error);
      }
    });

    function keepInsideViewport() {
      const current = positionRef.current;
      if (!current) return;
      const next = moveTo(current.left, current.top);
      savePosition(next);
    }

    window.addEventListener("resize", keepInsideViewport);
    return () => {
      window.cancelAnimationFrame(restoreFrame);
      window.removeEventListener("resize", keepInsideViewport);
    };
  }, [getLimits, moveTo, savePosition]);

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: bounds.left,
      startTop: bounds.top,
      moved: false,
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 4) return;
    drag.moved = true;
    moveTo(drag.startLeft + deltaX, drag.startTop + deltaY);
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      if (positionRef.current) savePosition(positionRef.current);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const offsets: Record<string, Position> = {
      ArrowLeft: { left: -24, top: 0 },
      ArrowRight: { left: 24, top: 0 },
      ArrowUp: { left: 0, top: -24 },
      ArrowDown: { left: 0, top: 24 },
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const bounds = containerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const next = moveTo(bounds.left + offset.left, bounds.top + offset.top);
    savePosition(next);
  }

  return (
    <div
      ref={containerRef}
      className="dyna-companion"
      style={position ? { left: position.left, top: position.top, right: "auto", bottom: "auto" } : undefined}
    >
      <div id="dyna-companion-bubble" className="dyna-companion-bubble" aria-hidden={!isBubbleVisible}>
        <span className="dyna-companion-status"><Sparkles size={13} /> Dyna siap bantu</span>
        <strong>Catat uang, yuk!</strong>
        <Link href={href} className="dyna-companion-action">Chat Dyna <ArrowRight size={14} /></Link>
        <span className="dyna-companion-hint">Seret robot untuk memindahkan</span>
      </div>
      <button
        type="button"
        className="dyna-companion-robot"
        aria-label="Tampilkan atau sembunyikan pesan Dyna. Seret untuk menggeser atau gunakan tombol panah."
        aria-expanded={isBubbleVisible}
        aria-controls="dyna-companion-bubble"
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        title="Klik untuk menampilkan pesan; seret untuk memindahkan"
        onClick={() => {
          if (suppressClickRef.current) return;
          setIsBubbleVisible((visible) => !visible);
          setReactSignal((value) => value + 1);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        <DynaCelengan className="dyna-celengan-compact" auto={false} money={false} interactive={false} jumpSignal={reactSignal} />
      </button>
    </div>
  );
}
