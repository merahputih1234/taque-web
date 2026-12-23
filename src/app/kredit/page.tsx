"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CreditCard, MessageCircle, Plus, Scale, Users } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate } from "@/lib/datetime";
import {
  Alert, Badge, Card, EmptyState, Field, Modal, Page, PageHeader, Progress, Segmented, StatTile, Switch, buttonClass, fieldClass,
} from "@/components/ui";
import { AmountInput } from "@/components/AmountInput";

type Payment = { id: string; amount: number; paidAt: string; notes?: string | null };
type Credit = {
  id: string;
  type: "RECEIVABLE" | "DEBT";
  title: string;
  personName: string;
  personWa?: string | null;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: string;
  isSplitBill: boolean;
  payments: Payment[];
};
type View = "RECEIVABLE" | "DEBT" | "SPLIT";

export default function KreditPage() {
  const [items, setItems] = useState<Credit[]>([]);
  const [tab, setTab] = useState<View>("RECEIVABLE");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [splitBill, setSplitBill] = useState(false);
  const [creditType, setCreditType] = useState<"RECEIVABLE" | "DEBT">("RECEIVABLE");

  async function load() {
    try {
      const response = await fetch("/api/credits");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Daftar tagihan belum bisa dimuat. Coba lagi.");
      setItems(result);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Daftar tagihan belum bisa dimuat. Coba lagi.");
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const participants = String(data.get("participants") || "").split(",").map((name) => name.trim()).filter(Boolean);
    const body = {
      type: splitBill ? "RECEIVABLE" : creditType,
      title: String(data.get("title")),
      personName: splitBill ? participants.join(", ") : String(data.get("personName")),
      personWa: String(data.get("personWa") || ""),
      totalAmount: Number(data.get("totalAmount")),
      dueDate: String(data.get("dueDate")),
      isSplitBill: splitBill,
      participants,
      notes: String(data.get("notes") || ""),
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/credits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tagihan belum tersimpan. Coba lagi.");
      setOpen(false);
      setSplitBill(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tagihan belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function addPayment(event: React.FormEvent<HTMLFormElement>, credit: Credit) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/credits/${credit.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(data.get("amount")), notes: String(data.get("notes") || "") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Cicilan belum tersimpan. Coba lagi.");
      setPaymentId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cicilan belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const receivable = items.filter((item) => item.type === "RECEIVABLE").reduce((sum, item) => sum + item.totalAmount - item.paidAmount, 0);
  const debt = items.filter((item) => item.type === "DEBT").reduce((sum, item) => sum + item.totalAmount - item.paidAmount, 0);
  const filtered = tab === "SPLIT" ? items.filter((item) => item.isSplitBill) : items.filter((item) => item.type === tab);
  const counts = {
    RECEIVABLE: items.filter((item) => item.type === "RECEIVABLE").length,
    DEBT: items.filter((item) => item.type === "DEBT").length,
    SPLIT: items.filter((item) => item.isSplitBill).length,
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Kredit"
        title="Utang & piutang"
        description="Catat siapa berutang ke siapa, cicilan, dan bagi tagihan bersama teman."
        actions={<button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}><Plus size={18}/>Tambah tagihan</button>}
      />
      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Saldo bersih" value={formatRupiah(receivable - debt)} hint="Piutang dikurangi utang" icon={Scale} className="col-span-2 sm:col-span-1"/>
        <StatTile label="Piutang belum lunas" value={formatRupiah(receivable)} icon={ArrowDownLeft} tone="income"/>
        <StatTile label="Utang belum lunas" value={formatRupiah(debt)} icon={ArrowUpRight} tone="expense"/>
      </div>

      <Segmented
        label="Jenis tagihan"
        value={tab}
        onChange={setTab}
        className="mb-4 mt-7 sm:max-w-md"
        options={[
          { value: "RECEIVABLE", label: "Piutang", count: counts.RECEIVABLE },
          { value: "DEBT", label: "Utang", count: counts.DEBT },
          { value: "SPLIT", label: "Bagi tagihan", count: counts.SPLIT },
        ]}
      />

      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((item) => {
            const remaining = item.totalAmount - item.paidAmount;
            const paidPercent = item.totalAmount > 0 ? item.paidAmount / item.totalAmount * 100 : 0;
            const phone = item.personWa?.replace(/\D/g, "").replace(/^0/, "62");
            const reminder = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hai ${item.personName}, mengingatkan tagihan ${item.title} sebesar ${formatRupiah(remaining)}. Terima kasih!`)}` : "";
            const status = item.status === "PAID" ? { label: "Lunas", tone: "success" as const } : item.paidAmount ? { label: "Sebagian dibayar", tone: "warning" as const } : { label: "Belum dibayar", tone: "muted" as const };
            return (
              <Card as="article" key={item.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {item.isSplitBill && <Badge><Users size={12}/>Split bill</Badge>}
                    </div>
                    <h2 className="mt-2 truncate text-base font-black">{item.title}</h2>
                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{item.personName} · jatuh tempo {formatAppDate(item.dueDate, { dateStyle: "medium" })}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sisa</p>
                    <p className="text-lg font-black tabular-nums">{formatRupiah(remaining)}</p>
                  </div>
                </div>
                <div className="mt-4"><Progress value={paidPercent} tone={paidPercent >= 100 ? "income" : "brand"} label={`Pembayaran ${item.title}`}/></div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Terbayar {formatRupiah(item.paidAmount)} dari {formatRupiah(item.totalAmount)}</p>

                {(remaining > 0 || item.payments?.length) ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {remaining > 0 && <button type="button" onClick={() => setPaymentId(paymentId === item.id ? null : item.id)} aria-expanded={paymentId === item.id} className={buttonClass(paymentId === item.id ? "secondary" : "primary", "sm")}>{paymentId === item.id ? "Batal" : "Catat cicilan"}</button>}
                    {reminder && item.type === "RECEIVABLE" && remaining > 0 && <a href={reminder} target="_blank" rel="noreferrer" className={buttonClass("soft", "sm")}><MessageCircle size={14}/>Ingatkan via WhatsApp</a>}
                  </div>
                ) : null}

                {paymentId === item.id && (
                  <form onSubmit={(event) => void addPayment(event, item)} className="mt-3 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <Field label="Nominal"><AmountInput name="amount" min={1} max={remaining} allowDecimal required placeholder="0" className={`${fieldClass} bg-white`}/></Field>
                    <Field label="Catatan"><input name="notes" placeholder="Opsional" className={`${fieldClass} bg-white`}/></Field>
                    <button disabled={busy} className={buttonClass("primary")}>Simpan</button>
                  </form>
                )}

                {!!item.payments?.length && (
                  <details className="group mt-4 border-t border-slate-100 pt-3 dark:border-white/10">
                    <summary className="cursor-pointer list-none text-sm font-bold text-blue-800 dark:text-blue-200">Riwayat cicilan ({item.payments.length})</summary>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                      {item.payments.map((payment) => (
                        <li key={payment.id} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate">{formatAppDate(payment.paidAt, { dateStyle: "medium" })}{payment.notes ? ` · ${payment.notes}` : ""}</span>
                          <b className="shrink-0 tabular-nums">{formatRupiah(payment.amount)}</b>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={CreditCard}
          title={tab === "DEBT" ? "Tidak ada utang tercatat" : tab === "SPLIT" ? "Belum ada bagi tagihan" : "Tidak ada piutang tercatat"}
          description="Tambahkan utang, piutang, atau bagi tagihan bersama teman."
          action={<button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}><Plus size={17}/>Tambah tagihan</button>}
          className="bg-white/60 dark:bg-transparent"
        />
      )}

      {open && (
        <Modal
          title="Tambah tagihan"
          description="Utang, piutang, atau bagi tagihan rata."
          onClose={() => setOpen(false)}
          footer={<>
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("secondary")}>Batal</button>
            <button type="submit" form="credit-create-form" disabled={busy} className={buttonClass("primary")}>{busy ? "Menyimpan…" : "Simpan"}</button>
          </>}
        >
          <form id="credit-create-form" onSubmit={(event) => void create(event)} className="space-y-4">
            <Switch
              checked={splitBill}
              onChange={(checked) => { setSplitBill(checked); if (checked) setCreditType("RECEIVABLE"); }}
              label="Bagi tagihan rata ke teman-teman"
              description="Total dibagi rata menjadi piutang untuk setiap teman."
            />
            {!splitBill && (
              <Field label="Jenis">
                <select value={creditType} onChange={(event) => setCreditType(event.target.value as "RECEIVABLE" | "DEBT")} className={fieldClass}>
                  <option value="RECEIVABLE">Piutang (orang berutang ke saya)</option>
                  <option value="DEBT">Utang (saya berutang)</option>
                </select>
              </Field>
            )}
            <Field label="Judul tagihan"><input name="title" required placeholder="Contoh: Patungan makan malam" className={fieldClass}/></Field>
            {splitBill ? (
              <Field label="Nama teman" hint="Pisahkan dengan koma."><input name="participants" required placeholder="Andi, Budi, Citra" className={fieldClass}/></Field>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Nama orang"><input name="personName" required className={fieldClass}/></Field>
                <Field label="WhatsApp (opsional)"><input name="personWa" type="tel" inputMode="tel" placeholder="08…" className={fieldClass}/></Field>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={splitBill ? "Total tagihan (Rp)" : "Nominal (Rp)"}><AmountInput name="totalAmount" required min={1} allowDecimal placeholder="0" className={fieldClass}/></Field>
              <Field label="Jatuh tempo"><input name="dueDate" required type="date" className={fieldClass}/></Field>
            </div>
            <Field label="Catatan (opsional)"><textarea name="notes" rows={2} className={fieldClass}/></Field>
          </form>
        </Modal>
      )}
    </Page>
  );
}
