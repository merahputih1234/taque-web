import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getPeriodRange, type Period } from "@/lib/format";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { formatAppDate } from "@/lib/datetime";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const period = (request.nextUrl.searchParams.get("period") || "month") as Period;
    const range = getPeriodRange(period);
    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id, source: { not: "ASSET" }, ...(range ? { date: range } : {}) },
      orderBy: { date: "desc" },
    });
    const income = transactions.filter((item) => item.type === "INCOME").reduce((sum, item) => sum + Number(item.amount), 0);
    const expense = transactions.filter((item) => item.type === "EXPENSE").reduce((sum, item) => sum + Number(item.amount), 0);
    const rupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Laporan Keuangan TaQue", 14, 18);
    doc.setFontSize(10);
    doc.text(`Periode: ${period}`, 14, 26);
    doc.text(`Pemasukan: ${rupiah(income)}`, 14, 34);
    doc.text(`Pengeluaran: ${rupiah(expense)}`, 14, 40);
    doc.text(`Selisih Bersih: ${rupiah(income - expense)}`, 14, 46);
    autoTable(doc, {
      startY: 54,
      head: [["Tanggal", "Kategori", "Tipe", "Nominal", "Catatan"]],
      body: transactions.map((item) => [
        formatAppDate(item.date, { dateStyle: "medium" }),
        item.category,
        item.type === "INCOME" ? "Masuk" : "Keluar",
        rupiah(Number(item.amount)),
        item.description || "-",
      ]),
    });
    const pdf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(pdf, { status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="taque-${period}.pdf"` } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat PDF." }, { status: 500 });
  }
}
