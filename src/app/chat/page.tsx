"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Bot, Camera, Check, LoaderCircle, Send, Sparkles } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { getAppTimeKey, parseAppDateTime } from "@/lib/datetime";
import RecordingModal from "@/components/RecordingModal";
import DynaRobot3D from "@/components/DynaRobot3D";

type Draft = { type: "INCOME" | "EXPENSE"; amount: number; date: string; time: string; category: string; description: string; confidence: number };
type Message = { role: "user" | "assistant"; text: string };
type DynaQuota = { limit: number; used: number; remaining: number };
type FinanceResetResult = {
  deleted: {
    transactions: number;
    credits: number;
    savingsGoals: number;
    budgetLimits: number;
    notifications: number;
  };
};
const examples = ["makan seblak 15k", "dapet duit 100k", "beli bensin 25 ribu"];
const initialGreeting = "Hai! Aku bisa bantu catat transaksi, mengatur keuangan, menjawab pertanyaan, atau ngobrol ringan.";

function isDynaQuota(value: unknown): value is DynaQuota {
  if (typeof value !== "object" || value === null) return false;
  return "limit" in value && typeof value.limit === "number"
    && "used" in value && typeof value.used === "number"
    && "remaining" in value && typeof value.remaining === "number";
}

function isFinanceResetResult(value: unknown): value is FinanceResetResult {
  if (typeof value !== "object" || value === null || !("deleted" in value)) return false;
  const deleted = value.deleted;
  return typeof deleted === "object" && deleted !== null
    && "transactions" in deleted && typeof deleted.transactions === "number"
    && "credits" in deleted && typeof deleted.credits === "number"
    && "savingsGoals" in deleted && typeof deleted.savingsGoals === "number"
    && "budgetLimits" in deleted && typeof deleted.budgetLimits === "number"
    && "notifications" in deleted && typeof deleted.notifications === "number";
}

function getResponseError(value: unknown, fallback: string) {
  return typeof value === "object" && value !== null && "error" in value && typeof value.error === "string"
    ? value.error
    : fallback;
}

function getSpeechPreview(message: string) {
  const characters = Array.from(message.replace(/\s+/g, " ").trim());
  return characters.length > 36 ? `${characters.slice(0, 35).join("").trimEnd()}…` : characters.join("");
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", text: initialGreeting }]);
  const [dynaSpeech, setDynaSpeech] = useState(initialGreeting);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [quota, setQuota] = useState<DynaQuota>({ limit: 35, used: 0, remaining: 35 });
  const [quotaLoading, setQuotaLoading] = useState(true);
  const [quotaError, setQuotaError] = useState("");
  const [error, setError] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [saved, setSaved] = useState(false);
  const [budgetWarning, setBudgetWarning] = useState("");
  const [ocrOpen, setOcrOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadQuota() {
      try {
        const response = await fetch("/api/ai/dyna-parse", { cache: "no-store" });
        const result: unknown = await response.json();
        if (!response.ok || !isDynaQuota(result)) throw new Error("Kuota chat belum bisa dicek.");
        if (active) setQuota(result);
      } catch {
        if (active) {
          setQuotaError("Kuota chat belum bisa dicek. Muat ulang halaman untuk mencoba lagi.");
          setDynaSpeech("Kuota belum bisa dicek. Coba muat ulang, ya.");
        }
      } finally {
        if (active) setQuotaLoading(false);
      }
    }
    void loadQuota();
    return () => { active = false; };
  }, []);

  async function parse(message: string) {
    const clean = message.trim();
    if (!clean || busy || resetRequested) return;
    if (quotaError || quotaLoading) return;
    if (quota.remaining === 0) {
      const message = `Jatah ${quota.limit} chat hari ini sudah habis. Coba lagi besok, ya.`;
      setError(message);
      setDynaSpeech(getSpeechPreview(message));
      return;
    }
    setText("");
    setError("");
    setSaved(false);
    setDraft(null);
    setResetRequested(false);
    setResetConfirmation("");
    setMessages((current) => [...current, { role: "user", text: clean }]);
    setBusy(true);
    setDynaSpeech("Sebentar, aku cek catatanmu…");
    try {
      const response = await fetch("/api/ai/dyna-parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: clean }) });
      const result = await response.json();
      if (isDynaQuota(result)) setQuota(result);
      if (!response.ok) throw new Error(result.error || "Dyna belum bisa memahami catatan itu. Coba tulis jumlah dan keperluannya.");
      if (result.kind === "reset_confirmation") {
        setResetRequested(true);
        setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
        setDynaSpeech(getSpeechPreview(result.answer));
        return;
      }
      if (result.kind === "finance_question" || result.kind === "general_question") {
        setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
        setDynaSpeech(getSpeechPreview(result.answer));
        return;
      }
      if (result.kind !== "transaction") throw new Error("Dyna belum bisa memahami pesan itu. Coba tulis pertanyaan keuangan atau transaksi.");
      setDraft({ type: result.type, amount: result.amount, date: result.date, time: getAppTimeKey(), category: result.category, description: result.description || clean, confidence: result.confidence });
      const message = "Aku menangkap transaksi ini. Periksa dulu, ya—belum disimpan sampai kamu menekan konfirmasi.";
      setMessages((current) => [...current, { role: "assistant", text: message }]);
      setDynaSpeech(getSpeechPreview(message));
    } catch (parseError) {
      const reason = parseError instanceof Error ? parseError.message : "Catatanmu belum bisa dibaca. Coba lagi, ya.";
      setError(reason);
      setMessages((current) => [...current, { role: "assistant", text: reason }]);
      setDynaSpeech(getSpeechPreview(reason));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(overrideBudget = false) {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/transactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...draft, date: parseAppDateTime(draft.date, draft.time).toISOString(), source: "DYNA_AI", overrideBudget }) });
      const result = await response.json();
      if (response.status === 409 && result.budgetWarning) {
        const warning = result.error || "Transaksi melewati batas budget.";
        setBudgetWarning(warning);
        setDynaSpeech(getSpeechPreview(warning));
        return;
      }
      if (!response.ok) throw new Error(result.error || "Transaksi belum tersimpan. Coba lagi.");
      setSaved(true);
      setBudgetWarning("");
      setDraft(null);
      const message = `Sudah dicatat: ${draft.type === "INCOME" ? "pemasukan" : "pengeluaran"} ${formatRupiah(draft.amount)}.`;
      setMessages((current) => [...current, { role: "assistant", text: message }]);
      setDynaSpeech(getSpeechPreview(message));
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Transaksi belum tersimpan. Coba lagi.";
      setError(message);
      setDynaSpeech(getSpeechPreview(message));
    } finally {
      setBusy(false);
    }
  }

  async function resetFinances() {
    if (resetConfirmation !== "RESET KEUANGAN" || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/finance/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "RESET_KEUANGAN" }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(getResponseError(result, "Data keuangan belum bisa direset."));
      if (!isFinanceResetResult(result)) throw new Error("Respons reset tidak dikenali. Muat ulang halaman untuk memastikan data.");
      const message = `Reset berhasil. ${result.deleted.transactions} transaksi, ${result.deleted.savingsGoals} target tabungan, dan ${result.deleted.credits} utang/piutang dihapus. Profil serta akun tetap ada.`;
      setResetRequested(false);
      setResetConfirmation("");
      setMessages((current) => [...current, { role: "assistant", text: message }]);
      setDynaSpeech(getSpeechPreview(message));
    } catch (resetError) {
      const message = resetError instanceof Error ? resetError.message : "Data keuangan belum bisa direset.";
      setError(message);
      setDynaSpeech(getSpeechPreview(message));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void parse(text);
  }

  return <main className="chat-page mx-auto flex max-w-4xl flex-col px-4 py-4 sm:px-7 md:py-5">
    <header className="mb-2 flex shrink-0 items-center justify-between sm:mb-3">
      <div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-500">Teman keuanganmu</p><h1 className="text-2xl font-black">Chat Dyna</h1></div>
      <Link href="/dompet" className="rounded-full bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-200">Dompet</Link>
    </header>
    <div className="glass-panel glass-tint-brand mb-2 grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(5rem,6.5rem)] items-center gap-2 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-3 text-white shadow-lg shadow-blue-600/15 sm:mb-4 sm:grid-cols-[minmax(0,1fr)_minmax(7rem,9rem)] sm:p-5">
      <div className="min-w-0"><p className="inline-flex items-center gap-2 text-sm font-extrabold sm:text-base"><Sparkles size={17}/> Ngobrol soal keuangan</p><p className="mt-1 text-xs leading-4 text-blue-100 sm:text-sm">Tanya atau catat uang. Semua transaksi perlu dikonfirmasi.</p><span className="mt-2 hidden rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 sm:inline-flex">Dyna AI · siap mendengarkan</span></div>
      <div className="relative flex h-24 min-w-0 items-end justify-center pt-8 sm:h-60 sm:pt-16">
        <DynaRobot3D className="h-20 w-20 shrink-0 sm:h-44 sm:w-36" variant="compact" label="Dyna, robot asisten chat keuangan" />
        <div role="status" aria-live="polite" className="dyna-speech-bubble absolute right-0 top-0 z-10 rounded-2xl bg-white px-2 py-1.5 text-[9px] font-bold leading-3 text-slate-800 shadow-lg ring-1 ring-blue-100 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-700 sm:px-2.5 sm:py-2 sm:text-[10px] sm:leading-4">{getSpeechPreview(dynaSpeech)}</div>
      </div>
    </div>
    <div className="mb-2 flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain pb-1 sm:mb-4 sm:flex-wrap">
      {examples.map((example) => (
        <button key={example} disabled={busy || resetRequested || quotaLoading || !!quotaError || quota.remaining === 0} onClick={() => void parse(example)} className="shrink-0 rounded-full border border-blue-100 bg-white px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300">“{example}”</button>
      ))}
      <button type="button" disabled={busy || resetRequested} onClick={() => setOcrOpen(true)} className="glass-panel glass-tint-teal inline-flex shrink-0 items-center gap-1.5 rounded-full border border-teal-200 bg-sky-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-200"><Camera size={15}/>Scan struk</button>
    </div>
    <section aria-live="polite" className="min-h-28 flex-1 space-y-3 overflow-y-auto overscroll-contain rounded-3xl border border-blue-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:min-h-0 sm:p-4">
      {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><p className={`glass-chat-bubble max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "user" ? "glass-chat-user rounded-br-md" : "glass-chat-assistant rounded-bl-md"}`}>{message.text}</p></div>)}
      {busy && <div className="flex items-center gap-2 text-sm text-blue-600"><LoaderCircle className="animate-spin" size={17}/>Sebentar, aku cek catatanmu…</div>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {draft && <div className="glass-panel mx-auto max-w-lg rounded-2xl border border-blue-200 bg-white p-4 shadow-sm dark:bg-slate-950">
        <div className="mb-3 flex items-center gap-2 font-extrabold text-blue-800 dark:text-blue-200"><Bot size={19}/>Konfirmasi transaksi</div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-bold text-slate-500">Tipe<select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as Draft["type"] })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"><option value="EXPENSE">Pengeluaran</option><option value="INCOME">Pemasukan</option></select></label>
          <label className="text-xs font-bold text-slate-500">Nominal<input type="number" min="1" value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: Number(event.target.value) })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
          <label className="text-xs font-bold text-slate-500">Kategori<input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
          <label className="text-xs font-bold text-slate-500">Tanggal<input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
          <label className="text-xs font-bold text-slate-500">Jam (WIB)<input type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
          <label className="col-span-2 text-xs font-bold text-slate-500">Catatan<input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3"><span className="text-lg font-black text-blue-700 dark:text-blue-300">{draft.type === "INCOME" ? <ArrowDownLeft className="mr-1 inline"/> : <ArrowUpRight className="mr-1 inline"/>}{formatRupiah(draft.amount)}</span><button disabled={busy || draft.amount <= 0 || !draft.category} onClick={() => void confirm()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Check size={17}/>Konfirmasi & Simpan</button></div>
        {budgetWarning && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>Melewati limit budget</b><p className="mt-1">{budgetWarning}</p><button disabled={busy} onClick={() => void confirm(true)} className="mt-2 rounded-lg bg-amber-500 px-3 py-2 font-bold text-white disabled:opacity-50">Tetap catat</button></div>}
      </div>}
      {resetRequested && <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100">
        <h2 className="font-extrabold">Reset seluruh data keuangan?</h2>
        <p className="mt-1 text-sm">Ini menghapus transaksi, target tabungan, utang/piutang, anggaran, serta notifikasi keuangan secara permanen. Akun dan profil tetap ada.</p>
        <label className="mt-3 block text-sm font-bold">Ketik RESET KEUANGAN untuk mengonfirmasi
          <input value={resetConfirmation} onChange={(event) => setResetConfirmation(event.target.value)} autoComplete="off" className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:border-red-800 dark:bg-slate-950 dark:text-white"/>
        </label>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => { setResetRequested(false); setResetConfirmation(""); }} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-bold disabled:opacity-50">Batal</button>
          <button type="button" disabled={busy || resetConfirmation !== "RESET KEUANGAN"} onClick={() => void resetFinances()} className="rounded-xl bg-red-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Mereset…" : "Reset keuangan"}</button>
        </div>
      </div>}
      {saved && <p className="flex items-center gap-2 text-sm font-bold text-blue-700"><Check size={16}/> Transaksi masuk ke dompet kamu.</p>}
    </section>
    <div className="mb-1 mt-2 flex shrink-0 flex-wrap items-center justify-between gap-1 px-2 text-[10px] text-slate-500 sm:mt-3 sm:text-xs">
      <span className="hidden sm:inline">Dyna membantu transaksi, keuangan, dan pertanyaan umum yang aman.</span>
      <span>{quotaLoading ? "Memuat jatah chat…" : `Sisa ${quota.remaining}/${quota.limit} chat hari ini · reset 00.00 WIB`}</span>
    </div>
    {quotaError && <p role="alert" className="mb-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{quotaError}</p>}
    <form onSubmit={submit} className="mt-1 flex shrink-0 items-center gap-2 rounded-full border border-blue-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600 text-white"><Bot size={20}/></span>
      <input value={text} onChange={(event) => setText(event.target.value)} disabled={quotaLoading || !!quotaError || quota.remaining === 0 || resetRequested} placeholder={quota.remaining === 0 ? "Jatah chat hari ini habis" : "Tanya atau catat uang…"} className="min-w-0 flex-1 bg-transparent px-2 outline-none" maxLength={500}/>
      <button disabled={busy || quotaLoading || !!quotaError || quota.remaining === 0 || resetRequested || text.trim().length < 2} aria-label="Kirim" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600 text-white disabled:bg-slate-300"><Send size={17}/></button>
    </form>
    {ocrOpen && <RecordingModal mode="ocr" onClose={() => setOcrOpen(false)} onSaved={() => { setOcrOpen(false); setMessages((current) => [...current, { role: "assistant", text: "Transaksi dari struk sudah dicatat. Saldo rekening atau dompet ikut diperbarui." }]); setDynaSpeech("Transaksi dari struk sudah dicatat. Saldo rekening atau dompet ikut diperbarui."); }} />}
  </main>;
}
