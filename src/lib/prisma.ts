import { prismaBase } from "@/lib/prisma-base";
import { withLiveSync } from "@/lib/push-hook";

/** The app's client: every money-data write also sends the owner's phones a live-sync push. */
export const prisma = withLiveSync(prismaBase);

/** The client handed to `prisma.$transaction(async (tx) => …)`. */
export type Db = Parameters<Extract<Parameters<typeof prisma.$transaction>[0], (...args: never[]) => unknown>>[0];
