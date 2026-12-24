import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { requireServerEnv } from "@/lib/env";
import { getAppDateKey } from "@/lib/datetime";
import { buildDynaPrompt, normalizeDynaCategory, type DynaHistoryTurn } from "@/lib/dyna-prompt";

const ParsedTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive(),
  date: z.string().date(),
  category: z.string().trim().min(1),
  description: z.string().trim().default(""),
  confidence: z.number().min(0).max(1).default(0.5),
});

const DynaResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("transaction"), transaction: ParsedTransactionSchema }),
  z.object({ kind: z.literal("finance_question"), answer: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("general_question"), answer: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("off_topic") }),
]);

export async function parseDynaMessage(message: string, history: DynaHistoryTurn[] = []) {
  requireServerEnv(["GEMINI_API_KEY"]);
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" });
  const prompt = buildDynaPrompt({ message, history, today: getAppDateKey() });
  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json|```/gi, "").trim();
  const parsed = DynaResultSchema.parse(JSON.parse(text));
  if (parsed.kind !== "transaction") return parsed;
  const { type, category } = parsed.transaction;
  return { ...parsed, transaction: { ...parsed.transaction, category: normalizeDynaCategory(type, category) } };
}
