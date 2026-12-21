"use client";

import { useState, type ReactNode } from "react";
import DynaRobot3D from "@/components/DynaRobot3D";

export type DynaTip = { title: ReactNode; detail: string };

export const savingTips: DynaTip[] = [
  { title: <>Hai, aku <b>Dyna</b>!</>, detail: "Ketuk aku untuk tips menabung." },
  { title: "Coba ketik “beli kopi 20k”.", detail: "Aku catat jadi pengeluaran Minuman." },
  { title: "Foto struk belanjamu.", detail: "Kamu cek dulu sebelum disimpan." },
  { title: "Sisihkan sedikit tiap hari.", detail: "Konsisten lebih ampuh daripada sekaligus." },
  { title: "Tagihan jatuh tempo besok?", detail: "Aku ingatkan lewat WhatsApp." },
  { title: "Target dana darurat 68%!", detail: "Sedikit lagi, semangat!" },
];

type DynaStageProps = {
  tips?: DynaTip[];
  className?: string;
  bubbleClassName?: string;
  robotClassName?: string;
  hint?: string;
  hintClassName?: string;
  label?: string;
};

/** Robot Dyna 3D dengan balon kata yang berganti tips setiap kali robot diketuk. */
export default function DynaStage({
  tips = savingTips,
  className,
  bubbleClassName,
  robotClassName,
  hint,
  hintClassName,
  label = "Dyna, robot maskot TaQue",
}: DynaStageProps) {
  const [index, setIndex] = useState(0);
  const tip = tips[index % tips.length];

  return (
    <div className={className}>
      <div key={index} className={bubbleClassName} role="status" aria-live="polite">
        <span>{tip.title}</span>
        <small>{tip.detail}</small>
      </div>
      <DynaRobot3D className={robotClassName} label={label} onTap={() => setIndex((value) => value + 1)} />
      {hint && <p className={hintClassName}>{hint}</p>}
    </div>
  );
}
