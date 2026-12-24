import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { listNotices, markNoticesRead } from "@/lib/notices";
import { NOTICE_GROUPS, type NoticeGroup } from "@/lib/notice-rules";

const ListQuery = z.object({
  limit: z.coerce.number().int().min(0).max(50).default(30),
  before: z.string().datetime().optional(),
  group: z.enum(Object.keys(NOTICE_GROUPS) as [NoticeGroup, ...NoticeGroup[]]).default("semua"),
});

const ReadChange = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ ids: z.array(z.string().min(1)).min(1).max(100) }),
]);

/** The Notifikasi tab: newest first, plus the count not seen yet. limit=0 gives only the count (the menu badge); group filters. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const parsed = ListQuery.safeParse({
    limit: request.nextUrl.searchParams.get("limit") ?? undefined,
    before: request.nextUrl.searchParams.get("before") ?? undefined,
    group: request.nextUrl.searchParams.get("group") ?? undefined,
  });
  if (!parsed.success) return NextResponse.json({ error: "Permintaan notifikasi tidak valid." }, { status: 400 });
  const result = await listNotices(user.id, {
    limit: parsed.data.limit,
    group: parsed.data.group,
    before: parsed.data.before ? new Date(parsed.data.before) : undefined,
  });
  return NextResponse.json(result);
}

/** Marks entries as seen: { all: true } when the tab is opened, or { ids } for chosen ones. */
export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const parsed = ReadChange.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pilih notifikasi yang ingin ditandai." }, { status: 400 });
  const marked = await markNoticesRead(user.id, "all" in parsed.data ? "all" : parsed.data.ids);
  return NextResponse.json({ ok: true, marked, unread: 0 });
}
