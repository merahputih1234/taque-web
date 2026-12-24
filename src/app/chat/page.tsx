"use client";

import { FormEvent, useEffect, useState } from "react";
import { Alert, Badge, Field, buttonClass, fieldClass } from "@/components/ui";
import { ArrowDownLeft, ArrowUpRight, Bot, Camera, Check, LoaderCircle, Send, Sparkles } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { getAppTimeKey, parseAppDateTime } from "@/lib/datetime";
import RecordingModal from "@/components/RecordingModal";
import DynaRobot3D from "@/components/DynaRobot3D";
import { AmountInput } from "@/components/AmountInput";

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
      const history = messages.slice(-6).map((item) => ({ role: item.role, text: item.text }));
      const response = await fetch("/api/ai/dyna-parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: clean, history }) });
      const result = await response.json();
      if (isDynaQuota(result)) setQuota(result);
      if (!response.ok) throw new Error(result.error || "Dyna belum nangkep catatannya. Coba tulis jumlah dan keperluannya ya.");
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
      if (result.kind !== "transaction") throw new Error("Dyna belum paham maksudnya. Coba tulis pertanyaan keuangan atau transaksi ya.");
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

  const inputLocked = quotaLoading || !!quotaError || quota.remaining === 0 || resetRequested;

  return <main data-ui className="chat-page mx-auto flex w-full max-w-4xl flex-col px-4 pb-4 pt-4 sm:px-6 md:pb-8 md:pt-8 lg:px-8">
    <header className="mb-3 flex shrink-0 items-end justify-between gap-3 md:mb-5">
      <div className="min-w-0">
        <p className="ui-eyebrow">Chat Dyna</p>
        <h1 className="mt-1 text-xl font-black leading-tight sm:text-3xl">Teman keuanganmu</h1>
      </div>
      <Badge tone={quota.remaining === 0 ? "warning" : "default"}>{quotaLoading ? "Memuat jatah…" : `Sisa ${quota.remaining}/${quota.limit}`}</Badge>
    </header>

    <section aria-label="Dyna" className="ui-hero mb-3 grid shrink-0 grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3 p-4 sm:mb-4 sm:grid-cols-[minmax(0,1fr)_8.5rem] sm:p-6">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 text-sm font-extrabold sm:text-base"><Sparkles size={16} className="text-amber-400"/>Tanya atau catat uang</p>
        <p className="mt-1 text-xs leading-5 text-white/75 sm:text-sm">Tulis dengan bahasa santai. Setiap transaksi perlu kamu konfirmasi dulu sebelum disimpan.</p>
        <p role="status" aria-live="polite" className="mt-3 hidden max-w-md rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold sm:block">“{getSpeechPreview(dynaSpeech)}”</p>
      </div>
      <DynaRobot3D className="h-24 w-full sm:h-40" variant="compact" label="Dyna, robot asisten chat keuangan"/>
    </section>

    <div className="mb-3 flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain pb-1 sm:mb-4 sm:flex-wrap">
      {examples.map((example) => (
        <button key={example} type="button" disabled={busy || inputLocked} onClick={() => void parse(example)} className={buttonClass("secondary", "sm", "shrink-0 rounded-full")}>“{example}”</button>
      ))}
      <button type="button" disabled={busy || resetRequested} onClick={() => setOcrOpen(true)} className={buttonClass("soft", "sm", "shrink-0 rounded-full")}><Camera size={14}/>Scan struk</button>
    </div>

    <section aria-live="polite" aria-label="Percakapan" className="ui-card min-h-28 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:min-h-[22rem] sm:p-5">
      {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><p className={`glass-chat-bubble max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-6 ${message.role === "user" ? "glass-chat-user rounded-br-md" : "glass-chat-assistant rounded-bl-md"}`}>{message.text}</p></div>)}
      {busy && <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><LoaderCircle className="animate-spin" size={16}/>Sebentar, aku cek catatanmu…</div>}
      {error && <Alert tone="error">{error}</Alert>}
      {draft && <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
        <div className="mb-4 flex items-center gap-2 text-sm font-extrabold"><Bot size={18} className="text-blue-700 dark:text-blue-300"/>Konfirmasi transaksi</div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipe"><select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as Draft["type"] })} className={fieldClass}><option value="EXPENSE">Pengeluaran</option><option value="INCOME">Pemasukan</option></select></Field>
          <Field label="Nominal"><AmountInput min={1} allowDecimal value={draft.amount} onValueChange={(value) => setDraft({ ...draft, amount: Number(value) })} placeholder="0" className={fieldClass}/></Field>
          <Field label="Kategori" className="col-span-2 sm:col-span-1"><input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className={fieldClass}/></Field>
          <Field label="Tanggal"><input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className={fieldClass}/></Field>
          <Field label="Jam (WIB)"><input type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} className={fieldClass}/></Field>
          <Field label="Catatan" className="col-span-2"><input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className={fieldClass}/></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
          <span className={`inline-flex items-center gap-1 text-lg font-black tabular-nums ${draft.type === "INCOME" ? "text-teal-700 dark:text-teal-300" : ""}`}>{draft.type === "INCOME" ? <ArrowDownLeft size={18}/> : <ArrowUpRight size={18}/>}{formatRupiah(draft.amount)}</span>
          <button type="button" disabled={busy || draft.amount <= 0 || !draft.category} onClick={() => void confirm()} className={buttonClass("primary")}><Check size={17}/>Konfirmasi & simpan</button>
        </div>
        {budgetWarning && <Alert tone="warning" title="Melewati limit budget" className="mt-3">
          <p>{budgetWarning}</p>
          <button type="button" disabled={busy} onClick={() => void confirm(true)} className={buttonClass("accent", "sm", "mt-2")}>Tetap catat</button>
        </Alert>}
      </div>}
      {resetRequested && <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100">
        <h2 className="font-extrabold">Reset seluruh data keuangan?</h2>
        <p className="mt-1 text-sm leading-6">Ini menghapus transaksi, target tabungan, utang/piutang, anggaran, serta notifikasi keuangan secara permanen. Akun dan profil tetap ada.</p>
        <Field label="Ketik RESET KEUANGAN untuk mengonfirmasi" className="mt-3">
          <input value={resetConfirmation} onChange={(event) => setResetConfirmation(event.target.value)} autoComplete="off" className={fieldClass}/>
        </Field>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => { setResetRequested(false); setResetConfirmation(""); }} className={buttonClass("secondary", "sm")}>Batal</button>
          <button type="button" disabled={busy || resetConfirmation !== "RESET KEUANGAN"} onClick={() => void resetFinances()} className={buttonClass("danger", "sm")}>{busy ? "Mereset…" : "Reset keuangan"}</button>
        </div>
      </div>}
      {saved && <p className="flex items-center gap-2 text-sm font-bold text-teal-700 dark:text-teal-300"><Check size={16}/>Transaksi masuk ke dompet kamu.</p>}
    </section>

    {quotaError && <Alert tone="warning" className="mt-3 shrink-0">{quotaError}</Alert>}
    <form onSubmit={submit} className="ui-card mt-3 flex shrink-0 items-center gap-2 !rounded-2xl p-2">
      <input value={text} onChange={(event) => setText(event.target.value)} disabled={inputLocked} aria-label="Pesan untuk Dyna" placeholder={quota.remaining === 0 ? "Jatah chat hari ini habis" : "Tanya atau catat uang…"} className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none" maxLength={500}/>
      <button disabled={busy || inputLocked || text.trim().length < 2} aria-label="Kirim" className={buttonClass("primary", "icon")}><Send size={17}/></button>
    </form>
    <p className="mt-2 shrink-0 px-1 text-center text-[11px] text-slate-500 dark:text-slate-400">Jatah chat direset setiap 00.00 WIB.</p>
    {ocrOpen && <RecordingModal mode="ocr" onClose={() => setOcrOpen(false)} onSaved={() => { setOcrOpen(false); setMessages((current) => [...current, { role: "assistant", text: "Transaksi dari struk sudah dicatat. Saldo rekening atau dompet ikut diperbarui." }]); setDynaSpeech("Transaksi dari struk sudah dicatat. Saldo rekening atau dompet ikut diperbarui."); }} />}
  </main>;
}
