"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import DynaRobot3D from "@/components/DynaRobot3D";

export default function DynaCompanion({ href = "/chat" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Buka Chat Dyna untuk mencatat transaksi dan bertanya tentang keuangan"
      className="dyna-companion glass-panel group"
    >
      <span className="dyna-companion-robot" aria-hidden="true">
        <DynaRobot3D className="h-full w-full" label="" />
      </span>
      <span className="dyna-companion-copy">
        <span className="dyna-companion-status"><Sparkles size={13} /> Dyna siap bantu</span>
        <strong>Catat uang, yuk!</strong>
        <span className="dyna-companion-action">Chat Dyna <ArrowRight size={14} /></span>
      </span>
    </Link>
  );
}
