import { formatRupiah } from "@/lib/format";
import { getFinancialProvider } from "@/lib/financial-providers";

type AccountAsset = {
  name: string;
  category: string;
  providerCode: string | null;
  balance: number;
};

const ACCOUNT_TERMS = /\b(aset|rekening|bank|e[\s-]?wallet|ewallet|kekayaan|gopay|shopeepay|dana|ovo|linkaja|astrapay|i\.saku|sakuku|doku|motionpay)\b/i;
const LOOKUP_TERMS = /\b(cek|lihat|berapa|tampilkan|daftar|ringkas|punya|saya|total)\b/i;

export function isAssetSummaryQuestion(message: string) {
  return ACCOUNT_TERMS.test(message) && LOOKUP_TERMS.test(message);
}

export function formatAssetSummary(assets: AccountAsset[]) {
  if (!assets.length) {
    return "Belum ada saldo rekening bank atau e-wallet yang dicatat. Tambahkan rekening dari Dompet → Aset agar Dyna bisa membantu memantaunya.";
  }
  const total = assets.reduce((sum, asset) => sum + asset.balance, 0);
  const lines = assets.map((asset) => {
    const provider = getFinancialProvider(asset.providerCode);
    const type = asset.category === "EWALLET" ? "E-wallet" : "Bank";
    return `• ${type} · ${provider?.name ?? "Penyedia lain"} · ${asset.name}: ${formatRupiah(asset.balance)}`;
  });
  return [`Saldo rekening dan e-wallet tercatat: ${formatRupiah(total)}.`, ...lines].join("\n");
}
