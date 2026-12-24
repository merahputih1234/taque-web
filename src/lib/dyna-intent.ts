const MOVE_VERB = /\b(pindah(?:kan)?|tarik|isi|setor|transfer|masukkan|kembalikan)\b/i;
const WALLET = /\bdompet\b/i;
const ACCOUNT = /\b(aset|rekening|bank|e-?wallet|ewallet|kekayaan|saldo)\b/i;

/** "pindahkan isi dompet ke aset", "tarik saldo aset ke dompet": moves between the wallet and an asset, which the app does with its Isi and Tarik buttons. */
export function isWalletTransferQuestion(message: string): boolean {
  const text = message.normalize("NFKC");
  return MOVE_VERB.test(text) && WALLET.test(text) && ACCOUNT.test(text);
}

export function walletTransferDirection(message: string): "deposit" | "withdraw" {
  return /\btarik\b|\bke dompet\b/i.test(message.normalize("NFKC")) ? "withdraw" : "deposit";
}

/** Dyna answers these itself, with the steps, rather than letting the model guess at the app. */
export function walletTransferGuidance(direction: "deposit" | "withdraw"): string {
  const tail = "Saldo dompet dan aset ikut berubah otomatis. Dyna nggak memindahkan dana sendiri, jadi kamu tetap konfirmasi lewat menu itu ya.";
  if (direction === "withdraw") {
    return `Mau balikin dana dari aset ke dompet? Buka menu Dompet, tekan tombol Tarik di kartu aset itu, lalu isi jumlahnya. ${tail}`;
  }
  return `Mau pindahin dana dari dompet ke aset? Gampang kok. Buka menu Dompet, tekan tombol Isi di kartu aset yang dituju, lalu isi jumlahnya. ${tail}`;
}
