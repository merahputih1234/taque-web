import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable, { type CellHookData } from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getPeriodRange, type Period } from "@/lib/format";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { formatAppDate } from "@/lib/datetime";
import { NOT_INTERNAL_MOVE } from "@/lib/internal-move";

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 15;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLORS: Record<string, [number, number, number]> = {
  purple: [91, 33, 182],
  teal: [13, 148, 136],
  ink: [15, 23, 42],
  slate: [71, 85, 105],
  border: [226, 232, 240],
  income: [15, 118, 110],
  expense: [190, 18, 60],
  net: [76, 29, 149],
};

function rupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

const PERIOD_NAMES: Record<Period, string> = { today: "Hari ini", week: "Minggu ini", month: "Bulan ini", all: "Semua periode" };

function formatPeriod(period: Period, range?: { gte: Date; lt: Date }) {
  if (period === "all") return "Semua periode";
  if (!range) return period;
  const start = range.gte;
  const end = new Date(range.lt.getTime() - 1);
  if (period === "today") {
    return formatAppDate(start, { dateStyle: "long" });
  }
  if (period === "week") {
    return `${formatAppDate(start, { dateStyle: "medium" })} - ${formatAppDate(end, { dateStyle: "medium" })}`;
  }
  return formatAppDate(start, { month: "long", year: "numeric" });
}

function getExpenseBreakdown(transactions: Array<{ type: string; category: string; amount: unknown }>) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.type !== "EXPENSE") continue;
    const category = transaction.category.trim() || "Lainnya";
    totals.set(category, (totals.get(category) || 0) + Number(transaction.amount));
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

function drawGradient(doc: jsPDF, x: number, y: number, width: number, height: number) {
  const steps = 42;
  const start = COLORS.purple;
  const end = COLORS.teal;
  for (let index = 0; index < steps; index += 1) {
    const ratio = index / (steps - 1);
    const red = Math.round(start[0] + (end[0] - start[0]) * ratio);
    const green = Math.round(start[1] + (end[1] - start[1]) * ratio);
    const blue = Math.round(start[2] + (end[2] - start[2]) * ratio);
    doc.setFillColor(red, green, blue);
    doc.rect(x + (width * index) / steps, y, width / steps + 0.2, height, "F");
  }
}

function drawLogo(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, 14, 14, 3, 3, "F");
  doc.setDrawColor(...COLORS.purple);
  doc.setLineWidth(1.2);
  doc.roundedRect(x + 3.2, y + 3.2, 7.6, 7.6, 2, 2, "S");
  doc.setDrawColor(...COLORS.teal);
  doc.line(x + 4.4, y + 5.1, x + 10.6, y + 5.1);
  doc.setTextColor(...COLORS.purple);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("Q", x + 6.4, y + 10.2);
}

function drawSummaryCard(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
  note: string,
  color: readonly [number, number, number],
) {
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(x, y, width, 31, 3, 3, "FD");
  doc.setTextColor(...COLORS.slate);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(label.toUpperCase(), x + 4, y + 7);
  doc.setTextColor(...color);
  doc.setFontSize(15);
  doc.text(value, x + 4, y + 17);
  doc.setTextColor(...COLORS.slate);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.text(doc.splitTextToSize(note, width - 8), x + 4, y + 23);
}

function drawFooter(doc: jsPDF, pageNumber: number, pageCount: number) {
  const y = PAGE_HEIGHT - 11;
  doc.setDrawColor(...COLORS.border);
  doc.line(MARGIN, y - 4, PAGE_WIDTH - MARGIN, y - 4);
  doc.setTextColor(...COLORS.slate);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("TaQue - Tabungan Que (www.taque.my.id)", MARGIN, y);
  doc.text(`Halaman ${pageNumber} dari ${pageCount}`, PAGE_WIDTH - MARGIN, y, { align: "right" });
}

function drawProgressBar(doc: jsPDF, x: number, y: number, width: number, percent: number, color: readonly [number, number, number]) {
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(x, y, width, 3.2, 1.6, 1.6, "FD");
  doc.setFillColor(...color);
  doc.roundedRect(x, y, Math.max(0, width * Math.min(percent, 100) / 100), 3.2, 1.6, 1.6, "F");
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  try {
    const period = (request.nextUrl.searchParams.get("period") || "month") as Period;
    const range = getPeriodRange(period);
    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id, ...NOT_INTERNAL_MOVE, ...(range ? { date: range } : {}) },
      orderBy: { date: "desc" },
    });

    const incomeTransactions = transactions.filter((item) => item.type === "INCOME");
    const expenseTransactions = transactions.filter((item) => item.type === "EXPENSE");
    const income = incomeTransactions.reduce((sum, item) => sum + Number(item.amount), 0);
    const expense = expenseTransactions.reduce((sum, item) => sum + Number(item.amount), 0);
    const net = income - expense;
    const savingRatio = income > 0 ? Math.max(0, Math.min(100, (net / income) * 100)) : 0;
    const expenseBreakdown = getExpenseBreakdown(transactions);
    const periodLabel = formatPeriod(period, range);
    const status = net >= 0 ? "Cash Flow Positif" : "Cash Flow Negatif";

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    doc.setProperties({
      title: `Laporan Keuangan TaQue - ${periodLabel}`,
      subject: "Ringkasan keuangan TaQue",
      author: "TaQue - Tabungan Que",
      creator: "TaQue",
    });

    const headerY = 14;
    const headerHeight = 34;
    drawGradient(doc, MARGIN, headerY, CONTENT_WIDTH, headerHeight);
    drawLogo(doc, MARGIN + 5, headerY + 5);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Laporan Keuangan TaQue", MARGIN + 23, headerY + 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const periodName = PERIOD_NAMES[period] ?? period;
    doc.text(`Tabungan Que - Periode: ${periodName === periodLabel ? periodName : `${periodName} (${periodLabel})`}`, MARGIN + 23, headerY + 19);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setFillColor(204, 251, 241);
    doc.roundedRect(PAGE_WIDTH - MARGIN - 49, headerY + 5, 44, 7, 3.5, 3.5, "F");
    doc.setTextColor(...COLORS.purple);
    doc.text(status, PAGE_WIDTH - MARGIN - 27, headerY + 9.7, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Rasio Hemat Bersih: ${savingRatio.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`, PAGE_WIDTH - MARGIN - 5, headerY + 18, { align: "right" });
    doc.text(`Sumber: taque-${period}.pdf`, PAGE_WIDTH - MARGIN - 5, headerY + 24, { align: "right" });

    const cardY = 54;
    const gap = 4;
    const cardWidth = (CONTENT_WIDTH - gap * 2) / 3;
    drawSummaryCard(doc, MARGIN, cardY, cardWidth, "Pemasukan", rupiah(income), `${incomeTransactions.length} transaksi masuk`, COLORS.income);
    drawSummaryCard(doc, MARGIN + cardWidth + gap, cardY, cardWidth, "Pengeluaran", rupiah(expense), `${expenseTransactions.length} transaksi keluar`, COLORS.expense);
    drawSummaryCard(doc, MARGIN + (cardWidth + gap) * 2, cardY, cardWidth, "Selisih Bersih", rupiah(net), net >= 0 ? "Surplus bersih periode" : "Defisit periode", COLORS.net);

    let cursorY = cardY + 39;
    doc.setTextColor(...COLORS.net);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Komposisi Pengeluaran per Kategori", MARGIN, cursorY);
    cursorY += 4;

    const breakdownBody = expenseBreakdown.map((item) => [
      item.category,
      rupiah(item.amount),
      expense > 0 ? `${((item.amount / expense) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : "0%",
      "",
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: MARGIN, right: MARGIN },
      head: [["Kategori", "Nominal", "Porsi", "Visualisasi"]],
      body: breakdownBody.length ? breakdownBody : [["Tidak ada pengeluaran", "Rp 0", "0%", ""]],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2.3,
        textColor: COLORS.ink,
        lineColor: COLORS.border,
        lineWidth: 0.2,
        valign: "middle",
      },
      headStyles: {
        fillColor: [245, 243, 255],
        textColor: [59, 7, 100],
        fontStyle: "bold",
      },
      columnStyles: {
        0: { cellWidth: 48 },
        1: { cellWidth: 32, halign: "right" },
        2: { cellWidth: 24, halign: "right" },
        3: { cellWidth: CONTENT_WIDTH - 48 - 32 - 24 },
      },
      didDrawCell: (data: CellHookData) => {
        if (data.section !== "body" || data.column.index !== 3 || !expenseBreakdown[data.row.index]) return;
        const item = expenseBreakdown[data.row.index];
        const percent = expense > 0 ? (item.amount / expense) * 100 : 0;
        const color = data.row.index % 2 === 0 ? COLORS.purple : COLORS.teal;
        drawProgressBar(doc, data.cell.x + 2.5, data.cell.y + data.cell.height / 2 - 1.6, data.cell.width - 5, percent, color);
      },
    });

    cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY
      ? (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable!.finalY + 8
      : cursorY + 24;

    doc.setTextColor(...COLORS.net);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Rincian Transaksi", MARGIN, cursorY);
    cursorY += 4;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: MARGIN, right: MARGIN },
      head: [["Tanggal", "Kategori", "Tipe", "Nominal", "Catatan"]],
      body: transactions.map((item) => [
        formatAppDate(item.date, { dateStyle: "medium" }),
        item.category,
        item.type === "INCOME" ? "Masuk" : "Keluar",
        rupiah(Number(item.amount)),
        item.description || "-",
      ]),
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.7,
        cellPadding: 2.1,
        textColor: COLORS.ink,
        lineColor: COLORS.border,
        lineWidth: 0.2,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        fillColor: [59, 7, 100],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [250, 249, 255],
      },
      columnStyles: {
        0: { cellWidth: 28 },
        1: { cellWidth: 39 },
        2: { cellWidth: 20 },
        3: { cellWidth: 32, halign: "right" },
        4: { cellWidth: 61 },
      },
      didParseCell: (data) => {
        if (data.section !== "body" || data.column.index !== 2) return;
        const transaction = transactions[data.row.index];
        data.cell.styles.textColor = transaction?.type === "INCOME" ? COLORS.income : COLORS.expense;
        data.cell.styles.fontStyle = "bold";
      },
    });

    const transactionFinalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY + 20;
    const insightY = Math.min(transactionFinalY + 7, PAGE_HEIGHT - 38);
    doc.setFillColor(240, 253, 250);
    doc.setDrawColor(153, 246, 228);
    doc.roundedRect(MARGIN, insightY, CONTENT_WIDTH, 24, 3, 3, "FD");
    doc.setTextColor(...COLORS.ink);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Catatan Evaluasi:", MARGIN + 4, insightY + 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const topExpense = expenseBreakdown[0];
    const topExpenseShare = topExpense && expense > 0 ? (topExpense.amount / expense) * 100 : 0;
    const insight = topExpense
      ? `Dari total pemasukan ${rupiah(income)}, pengeluaran tercatat ${rupiah(expense)} sehingga menyisakan ${net >= 0 ? "surplus" : "defisit"} ${rupiah(Math.abs(net))} (${savingRatio.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%). Pengeluaran didominasi kategori ${topExpense.category} (${rupiah(topExpense.amount)} / ${topExpenseShare.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%).`
      : `Dari total pemasukan ${rupiah(income)}, belum ada pengeluaran tercatat pada periode ini.`;
    doc.text(doc.splitTextToSize(insight, CONTENT_WIDTH - 8), MARGIN + 4, insightY + 13);

    const pageCount = doc.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      doc.setPage(pageNumber);
      drawFooter(doc, pageNumber, pageCount);
    }

    const pdf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="taque-${period}.pdf"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membuat PDF." },
      { status: 500 },
    );
  }
}
