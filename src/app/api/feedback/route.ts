import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const FeedbackSchema = z.object({
  category: z.enum(["MASUKAN", "SARAN"]),
  message: z.string().trim().min(3).max(1500),
  website: z.string().max(200).optional().default(""),
});

export async function POST(request: NextRequest) {
  let feedback: z.infer<typeof FeedbackSchema>;
  try {
    feedback = FeedbackSchema.parse(await request.json());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Masukan belum bisa dikirim.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (feedback.website.trim()) {
    return NextResponse.json({ error: "Formulir tidak valid." }, { status: 400 });
  }

  await prisma.siteFeedback.create({
    data: {
      category: feedback.category,
      message: feedback.message,
    },
  });

  return NextResponse.json({ message: "Terima kasih, masukanmu sudah kami terima." }, { status: 201 });
}
