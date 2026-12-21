"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

export default function FeedbackForm() {
  const [category, setCategory] = useState<"MASUKAN" | "SARAN">("SARAN");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message, website }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Masukan belum bisa dikirim. Coba lagi.");

      setMessage("");
      setWebsite("");
      setSuccess("Terima kasih! Masukanmu sudah diterima dan hanya bisa dilihat pengelola TaQue.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Masukan belum bisa dikirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="glass-panel mt-6 w-full max-w-2xl rounded-3xl border border-violet-100 bg-white p-5 text-left shadow-sm sm:p-7 dark:bg-slate-900">
      <label className="block text-sm font-bold">
        Jenis masukan
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value === "MASUKAN" ? "MASUKAN" : "SARAN")}
          className="mt-1.5 w-full rounded-xl border border-violet-100 bg-white p-3 font-normal dark:bg-slate-950"
        >
          <option value="SARAN">Saran</option>
          <option value="MASUKAN">Masukan atau kendala</option>
        </select>
      </label>
      <label className="mt-4 block text-sm font-bold">
        Ceritakan masukanmu
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          minLength={3}
          maxLength={1500}
          rows={5}
          required
          placeholder="Ada yang ingin ditambahkan atau diperbaiki?"
          className="mt-1.5 w-full resize-y rounded-xl border border-violet-100 bg-white p-3 font-normal dark:bg-slate-950"
        />
        <span className="mt-1 block text-right text-xs font-normal text-slate-500">{message.length}/1500</span>
      </label>
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label>
          Jangan isi kolom ini
          <input
            type="text"
            name="website"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {success && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
      <button
        disabled={busy || message.trim().length < 3}
        className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#26135c] px-6 text-sm font-bold text-white transition hover:bg-[#341c78] disabled:opacity-50 dark:bg-[#f59a2a] dark:text-[#2b1600]"
      >
        <Send size={16} />
        {busy ? "Mengirim..." : "Kirim masukan"}
      </button>
    </form>
  );
}
