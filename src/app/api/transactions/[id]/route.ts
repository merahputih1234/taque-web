import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { parseAppDate } from "@/lib/datetime";

const PatchSchema = z.object({
  type: z.enum(["INCOME","EXPENSE"]).optional(),
  category: z.string().trim().min(1).optional(),
  amount: z.number().positive().optional(),
  date: z.string().datetime().or(z.string().date()).optional(),
  description: z.string().optional(),
  isRead: z.boolean().optional(),
});

export async function GET(_request: NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const {id}=await params;
  const item=await prisma.transaction.findFirst({where:{id,userId:user.id}});
  if(!item)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  return NextResponse.json({...item,amount:Number(item.amount)});
}

export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body=PatchSchema.parse(await request.json());
    const {id}=await params;
    const existing=await prisma.transaction.findFirst({where:{id,userId:user.id}});
    if(!existing)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
    if(existing.source==="ASSET"&&Object.keys(body).some((key)=>key!=="isRead"))return NextResponse.json({error:"Transfer aset harus dikelola dari bagian Aset."},{status:409});
    const item=await prisma.transaction.update({where:{id},data:{...body,...(body.date?{date:parseAppDate(body.date)}:{})}});
    return NextResponse.json({...item,amount:Number(item.amount)});
  } catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Gagal memperbarui transaksi."},{status:400});}
}

export async function DELETE(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const {id}=await params;
  const existing=await prisma.transaction.findFirst({where:{id,userId:user.id},select:{source:true}});
  if(!existing)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  if(existing.source==="ASSET")return NextResponse.json({error:"Transfer aset harus dikelola dari bagian Aset."},{status:409});
  const result=await prisma.transaction.deleteMany({where:{id,userId:user.id}});
  if(!result.count)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  return NextResponse.json({ok:true});
}
