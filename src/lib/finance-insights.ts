import { getAppDateKey } from "@/lib/datetime";
import { formatRupiah, type Period } from "@/lib/format";

const periodDescriptions: Record<Period, string> = {
  today: "hari ini",
  week: "minggu ini",
  month: "bulan ini",
  all: "sejak mulai mencatat",
};

function previousDateKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 1));
  return `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, "0")}-${String(previous.getUTCDate()).padStart(2, "0")}`;
}
export function getTransactionStreak(dates: Date[], now = new Date()) {
  const activeDays = new Set(dates.map((date) => getAppDateKey(date)));
  let dateKey = getAppDateKey(now);
  if (!activeDays.has(dateKey)) dateKey = previousDateKey(dateKey);

  let streak = 0;
  while (activeDays.has(dateKey)) {
    streak += 1;
    dateKey = previousDateKey(dateKey);
  }
  return streak;
}

export function getDailyBudgetSummary(dailyLimit: number, monthlyIncome: number) {
  const estimatedMonthlySpend = dailyLimit * 30;
  return {
    estimatedMonthlySpend,
    exceedsIncome: dailyLimit > 0 && estimatedMonthlySpend > monthlyIncome,
    monthlyShortfall: Math.max(0, estimatedMonthlySpend - monthlyIncome),
  };
}

export function getDashboardInsight(totalIncome: number, totalExpense: number, period: Period) {
  const income = Math.max(0, Math.round(totalIncome));
  const expense = Math.max(0, Math.round(totalExpense));
  const periodDescription = periodDescriptions[period];

  if (income === 0 && expense === 0) {
    return {
      title: "Mulai dari satu langkah kecil 🌱",
      subtitle: `Belum ada transaksi tercatat ${periodDescription}. Catat satu saja dulu, biar pola keuanganmu mulai kelihatan.`,
    };
  }

  if (income > 0 && expense === 0) {
    return {
      title: "Pemasukan masuk, mantap! 💸",
      subtitle: `Pemasukan ${formatRupiah(income)} tercatat ${periodDescription}, tapi belum ada pengeluaran yang tercatat. Pastikan catatanmu lengkap, lalu sisihkan sebagian buat tujuanmu.`,
    };
  }

  if (income === 0) {
    return {
      title: "Cek pengeluaranmu, yuk 👀",
      subtitle: `Pengeluaran ${formatRupiah(expense)} tercatat ${periodDescription}, sementara belum ada pemasukan. Lengkapi catatan pemasukan atau atur belanja pelan-pelan.`,
    };
  }

  if (income === expense) {
    return {
      title: "Cash flow kamu lagi seimbang ⚖️",
      subtitle: `Pemasukan dan pengeluaran sama-sama ${formatRupiah(income)} ${periodDescription}. Biar makin mantap, coba sisihkan nominal kecil sebelum dipakai.`,
    };
  }

  if (income > expense) {
    return {
      title: "Cash flow kamu positif! 🎉",
      subtitle: `Pemasukan lebih besar ${formatRupiah(income - expense)} dari pengeluaran ${periodDescription}. Gas pertahankan ritmenya—sisihkan sebagian buat tabungan atau targetmu.`,
    };
  }

  return {
    title: "Waktunya rapihin cash flow 🔎",
    subtitle: `Pengeluaran lebih besar ${formatRupiah(expense - income)} dari pemasukan ${periodDescription}. Cek transaksi terbesar dan pilih satu pos yang bisa dikurangi—pelan-pelan aja.`,
  };
}
