import Link from "next/link";

type Props = {
  title: string;
  description: string;
  sections: { title: string; paragraphs: string[] }[];
};

export default function LegalInfoPage({ title, description, sections }: Props) {
  return (
    <main className="min-h-screen bg-[#fbfaff] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/welcome" className="text-sm font-bold text-violet-900 hover:underline">← Kembali ke TaQue</Link>
        <article className="mt-6 rounded-3xl border border-violet-100 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-teal-700">TaQue · Tabungan Que</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-4 leading-7 text-slate-600">{description}</p>
          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-lg font-extrabold">{section.title}</h2>
                <div className="mt-2 space-y-3 text-sm leading-7 text-slate-600">
                  {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              </section>
            ))}
          </div>
          <p className="mt-9 border-t border-violet-100 pt-5 text-xs leading-5 text-slate-500">
            Detail layanan bisa berbeda mengikuti pengaturan yang dipakai pengelola TaQue. Jika ada pertanyaan, hubungi pengelola aplikasi.
          </p>
        </article>
      </div>
    </main>
  );
}
