const TRANSIENT_STATUS = /\[(429|500|502|503|504)\b/;

export const DYNA_BUSY_MESSAGE = "Dyna lagi sibuk nih, coba lagi bentar lagi ya.";
export const DYNA_GENERIC_MESSAGE = "Dyna belum bisa nangkep pesan ini. Coba kirim lagi ya.";

/** Gemini answers 429/5xx when it is busy or over quota; those are worth one more try. */
export function isTransientDynaError(error: unknown): boolean {
  return error instanceof Error && TRANSIENT_STATUS.test(error.message);
}

/** The raw upstream text stays in the server log; the app only gets a sentence it can show. */
export function friendlyDynaError(error: unknown): string {
  return isTransientDynaError(error) ? DYNA_BUSY_MESSAGE : DYNA_GENERIC_MESSAGE;
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: { attempts: number; delayMs: number; isRetryable: (error: unknown) => boolean },
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const canRetry = attempt < options.attempts && options.isRetryable(error);
      if (!canRetry) throw error;
      await new Promise((resolve) => setTimeout(resolve, options.delayMs));
    }
  }
}
