"use client";

import { useEffect, useState } from "react";
import { BookmarkPlus, Check, Save, Trash2, X } from "lucide-react";
import { Alert, buttonClass, fieldClass } from "@/components/ui";
import { ANNOUNCEMENT_TITLE_MAX, type AnnouncementTemplate } from "@/lib/whatsapp-templates";

type Props = {
  message: string;
  onUse: (message: string) => void;
  disabled?: boolean;
};

async function readJson<T>(response: Response): Promise<T> {
  const result = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Permintaan template gagal.");
  return result;
}

export default function AnnouncementTemplatePicker({ message, onUse, disabled = false }: Props) {
  const [templates, setTemplates] = useState<AnnouncementTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState("");
  const [savingTitle, setSavingTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/whatsapp-templates")
      .then((response) => readJson<{ templates: AnnouncementTemplate[] }>(response))
      .then((result) => { if (active) setTemplates(result.templates); })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Template belum bisa dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saved = templates.filter((item) => !item.builtIn);
  const builtIn = templates.filter((item) => item.builtIn);
  const activeTemplate = templates.find((item) => item.id === activeId);
  const canUpdate = Boolean(activeTemplate && !activeTemplate.builtIn && message.trim() && message.trim() !== activeTemplate.message);

  function clearFeedback() {
    setError("");
    setNotice("");
  }

  function applyTemplate(id: string) {
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    const current = message.trim();
    if (current && current !== template.message && !window.confirm(`Ganti isi pesan sekarang dengan template "${template.title}"?`)) return;
    clearFeedback();
    setActiveId(template.id);
    onUse(template.message);
  }

  async function saveNew() {
    const title = (savingTitle ?? "").trim();
    if (!title || !message.trim()) return;
    setBusy(true);
    clearFeedback();
    try {
      const result = await readJson<{ template: AnnouncementTemplate }>(await fetch("/api/admin/whatsapp-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message }),
      }));
      setTemplates((current) => [result.template, ...current]);
      setActiveId(result.template.id);
      setSavingTitle(null);
      setNotice(`Template "${result.template.title}" tersimpan.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Template belum tersimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function updateActive() {
    if (!activeTemplate || activeTemplate.builtIn) return;
    setBusy(true);
    clearFeedback();
    try {
      const result = await readJson<{ template: AnnouncementTemplate }>(await fetch(`/api/admin/whatsapp-templates/${activeTemplate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      }));
      setTemplates((current) => current.map((item) => item.id === result.template.id ? result.template : item));
      setNotice(`Template "${result.template.title}" diperbarui.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Template belum diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteActive() {
    if (!activeTemplate || activeTemplate.builtIn) return;
    if (!window.confirm(`Hapus template "${activeTemplate.title}"? Isi pesan di kolom tetap ada.`)) return;
    setBusy(true);
    clearFeedback();
    try {
      await readJson<{ ok: boolean }>(await fetch(`/api/admin/whatsapp-templates/${activeTemplate.id}`, { method: "DELETE" }));
      setTemplates((current) => current.filter((item) => item.id !== activeTemplate.id));
      setActiveId("");
      setNotice("Template dihapus.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Template belum terhapus.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1">
          <span className="mb-1.5 block text-sm font-bold text-slate-800 dark:text-slate-100">Pakai template</span>
          <select
            value={activeId}
            disabled={loading || disabled || busy}
            onChange={(event) => applyTemplate(event.target.value)}
            className={fieldClass}
          >
            <option value="">{loading ? "Memuat template..." : "Pilih template..."}</option>
            {saved.length > 0 && (
              <optgroup label="Template tersimpan">
                {saved.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </optgroup>
            )}
            <optgroup label="Template bawaan">
              {builtIn.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </optgroup>
          </select>
        </label>
        {savingTitle === null && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!message.trim() || busy || disabled} onClick={() => { clearFeedback(); setSavingTitle(""); }} className={buttonClass("secondary", "md")}>
              <BookmarkPlus size={16}/>Simpan sebagai template
            </button>
            {canUpdate && (
              <button type="button" disabled={busy || disabled} onClick={() => void updateActive()} className={buttonClass("soft", "md")}>
                <Save size={16}/>Perbarui
              </button>
            )}
            {activeTemplate && !activeTemplate.builtIn && (
              <button type="button" disabled={busy || disabled} onClick={() => void deleteActive()} aria-label={`Hapus template ${activeTemplate.title}`} className={buttonClass("ghost", "icon", "text-red-600 dark:text-red-300")}>
                <Trash2 size={16}/>
              </button>
            )}
          </div>
        )}
      </div>

      {savingTitle !== null && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            autoFocus
            value={savingTitle}
            maxLength={ANNOUNCEMENT_TITLE_MAX}
            onChange={(event) => setSavingTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); void saveNew(); }
              if (event.key === "Escape") setSavingTitle(null);
            }}
            placeholder="Judul template, misalnya: Info libur"
            aria-label="Judul template"
            className={`${fieldClass} sm:flex-1`}
          />
          <div className="flex gap-2">
            <button type="button" disabled={!savingTitle.trim() || busy} onClick={() => void saveNew()} className={buttonClass("primary", "md")}>
              <Check size={16}/>{busy ? "Menyimpan..." : "Simpan"}
            </button>
            <button type="button" disabled={busy} onClick={() => setSavingTitle(null)} className={buttonClass("ghost", "md")}>
              <X size={16}/>Batal
            </button>
          </div>
        </div>
      )}

      {activeTemplate?.builtIn && /\[[^\]]+\]/.test(message) && (
        <p className="mt-3 text-xs font-semibold text-amber-700 dark:text-amber-300">Ganti bagian dalam [kurung siku] sebelum mengirim.</p>
      )}
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
      {notice && <Alert tone="success" className="mt-3">{notice}</Alert>}
    </div>
  );
}
