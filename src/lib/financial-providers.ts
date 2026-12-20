export const FINANCIAL_PROVIDERS = [
  { code: "BCA", kind: "BANK", name: "BCA", initials: "BCA", background: "#00529B", color: "#FFFFFF" },
  { code: "BRI", kind: "BANK", name: "BRI", initials: "BRI", background: "#00529C", color: "#FFFFFF" },
  { code: "MANDIRI", kind: "BANK", name: "Bank Mandiri", initials: "MDR", background: "#003D79", color: "#FFFFFF" },
  { code: "BNI", kind: "BANK", name: "BNI", initials: "BNI", background: "#F15A23", color: "#FFFFFF" },
  { code: "BTN", kind: "BANK", name: "BTN", initials: "BTN", background: "#0084CA", color: "#FFFFFF" },
  { code: "BSI", kind: "BANK", name: "BSI", initials: "BSI", background: "#00A49A", color: "#FFFFFF" },
  { code: "CIMB_NIAGA", kind: "BANK", name: "CIMB Niaga", initials: "CIMB", background: "#D71920", color: "#FFFFFF" },
  { code: "DANAMON", kind: "BANK", name: "Danamon", initials: "DAN", background: "#007E3A", color: "#FFFFFF" },
  { code: "PERMATA", kind: "BANK", name: "PermataBank", initials: "PER", background: "#202C5B", color: "#FFFFFF" },
  { code: "OCBC", kind: "BANK", name: "OCBC", initials: "OCBC", background: "#D71920", color: "#FFFFFF" },
  { code: "MAYBANK", kind: "BANK", name: "Maybank Indonesia", initials: "MAY", background: "#FFCC00", color: "#1F2937" },
  { code: "PANIN", kind: "BANK", name: "PaninBank", initials: "PAN", background: "#003A70", color: "#FFFFFF" },
  { code: "MEGA", kind: "BANK", name: "Bank Mega", initials: "MEGA", background: "#C8102E", color: "#FFFFFF" },
  { code: "MUAMALAT", kind: "BANK", name: "Bank Muamalat", initials: "MUA", background: "#009B6B", color: "#FFFFFF" },
  { code: "SINARMAS", kind: "BANK", name: "Bank Sinarmas", initials: "SIN", background: "#005AA9", color: "#FFFFFF" },
  { code: "UOB", kind: "BANK", name: "UOB Indonesia", initials: "UOB", background: "#00529B", color: "#FFFFFF" },
  { code: "HSBC", kind: "BANK", name: "HSBC Indonesia", initials: "HSBC", background: "#D71920", color: "#FFFFFF" },
  { code: "DBS", kind: "BANK", name: "DBS Indonesia", initials: "DBS", background: "#C8102E", color: "#FFFFFF" },
  { code: "BTPN", kind: "BANK", name: "BTPN", initials: "BTPN", background: "#005AA9", color: "#FFFFFF" },
  { code: "BJB", kind: "BANK", name: "Bank BJB", initials: "BJB", background: "#0B5793", color: "#FFFFFF" },
  { code: "DKI", kind: "BANK", name: "Bank DKI", initials: "DKI", background: "#0085CA", color: "#FFFFFF" },
  { code: "JATIM", kind: "BANK", name: "Bank Jatim", initials: "JTM", background: "#0072BC", color: "#FFFFFF" },
  { code: "JATENG", kind: "BANK", name: "Bank Jateng", initials: "JTG", background: "#008A4B", color: "#FFFFFF" },
  { code: "JAGO", kind: "BANK", name: "Bank Jago", initials: "JAGO", background: "#F36F21", color: "#FFFFFF" },
  { code: "SEABANK", kind: "BANK", name: "SeaBank", initials: "SEA", background: "#0071CE", color: "#FFFFFF" },
  { code: "BLU", kind: "BANK", name: "blu by BCA Digital", initials: "blu", background: "#1687D9", color: "#FFFFFF" },
  { code: "NEO", kind: "BANK", name: "Bank Neo Commerce", initials: "NEO", background: "#00A4EF", color: "#1F2937" },
  { code: "ALLO", kind: "BANK", name: "Allo Bank", initials: "ALLO", background: "#222222", color: "#FFFFFF" },
  { code: "RAYA", kind: "BANK", name: "Bank Raya", initials: "RAYA", background: "#6D28D9", color: "#FFFFFF" },
  { code: "JENIUS", kind: "BANK", name: "Jenius", initials: "JEN", background: "#F15A24", color: "#FFFFFF" },
  { code: "SAQU", kind: "BANK", name: "Bank Saqu", initials: "SAQ", background: "#064E8A", color: "#FFFFFF" },
  { code: "BANK_OTHER", kind: "BANK", name: "Bank lainnya", initials: "LAIN", background: "#475569", color: "#FFFFFF" },
  { code: "GOPAY", kind: "EWALLET", name: "GoPay", initials: "GOP", background: "#00AED6", color: "#FFFFFF" },
  { code: "SHOPEEPAY", kind: "EWALLET", name: "ShopeePay", initials: "SPay", background: "#EE4D2D", color: "#FFFFFF" },
  { code: "DANA", kind: "EWALLET", name: "DANA", initials: "DANA", background: "#118EEA", color: "#FFFFFF" },
  { code: "OVO", kind: "EWALLET", name: "OVO", initials: "OVO", background: "#4C3494", color: "#FFFFFF" },
  { code: "LINKAJA", kind: "EWALLET", name: "LinkAja", initials: "LINK", background: "#E31E2D", color: "#FFFFFF" },
  { code: "ASTRAPAY", kind: "EWALLET", name: "AstraPay", initials: "AST", background: "#D71920", color: "#FFFFFF" },
  { code: "ISAKU", kind: "EWALLET", name: "i.saku", initials: "i.saku", background: "#F47B20", color: "#FFFFFF" },
  { code: "SAKUKU", kind: "EWALLET", name: "Sakuku", initials: "SAKU", background: "#00529B", color: "#FFFFFF" },
  { code: "DOKU", kind: "EWALLET", name: "DOKU", initials: "DOKU", background: "#00A8E0", color: "#FFFFFF" },
  { code: "MOTIONPAY", kind: "EWALLET", name: "MotionPay", initials: "MOT", background: "#6D28D9", color: "#FFFFFF" },
  { code: "WALLET_OTHER", kind: "EWALLET", name: "E-wallet lainnya", initials: "LAIN", background: "#475569", color: "#FFFFFF" },
] as const;

export type FinancialProvider = (typeof FINANCIAL_PROVIDERS)[number];
export type FinancialProviderCode = FinancialProvider["code"];
export type FinancialProviderKind = FinancialProvider["kind"];

export function isFinancialProviderCode(value: string, kind: FinancialProviderKind): value is FinancialProviderCode {
  return FINANCIAL_PROVIDERS.some((provider) => provider.code === value && provider.kind === kind);
}

export function getFinancialProvider(code: string | null | undefined) {
  return FINANCIAL_PROVIDERS.find((provider) => provider.code === code);
}

export function getFinancialProviders(kind: FinancialProviderKind) {
  return FINANCIAL_PROVIDERS.filter((provider) => provider.kind === kind);
}
