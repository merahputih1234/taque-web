import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { AssetEntryError, deleteAssetEntry, editAssetEntry } from "@/lib/asset-accounting";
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

/** Rows written with an asset move balances there too, so they change through the asset rules. */
const ASSET_SOURCES = new Set(["ACCOUNT", "ASSET"]);
/** Rows written by a savings goal or a credit belong to those pages. */
const LINKED_SOURCES = new Set(["SAVINGS", "CREDIT"]);

function entryErrorResponse(error: unknown, fallback: string) {
  if (error instanceof AssetEntryError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
  }
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status: 400 });
}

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
    const changesMoney=Object.keys(body).some((key)=>key!=="isRead");
    if(changesMoney&&LINKED_SOURCES.has(existing.source))return NextResponse.json({error:"Catatan yang terhubung ke tabungan atau kredit dikelola dari menu terkait."},{status:409});
    if(changesMoney&&ASSET_SOURCES.has(existing.source)){
      if(body.type&&body.type!==existing.type)return NextResponse.json({error:"Jenis catatan aset tidak bisa diubah. Hapus lalu catat ulang."},{status:400});
      const {amount,date,description,category}=body;
      const item=await prisma.$transaction(
        (tx)=>editAssetEntry(tx,user.id,{transactionId:id},{amount,date,description,category}),
        {isolationLevel:"Serializable"},
      );
      if(body.isRead!==undefined)await prisma.transaction.update({where:{id},data:{isRead:body.isRead}});
      return NextResponse.json(item ? {...item,...(body.isRead!==undefined?{isRead:body.isRead}:{})} : {ok:true});
    }
    const item=await prisma.transaction.update({where:{id},data:{...body,...(body.date?{date:parseAppDate(body.date)}:{})}});
    return NextResponse.json({...item,amount:Number(item.amount)});
  } catch(error){return entryErrorResponse(error,"Gagal memperbarui transaksi.");}
}

export async function DELETE(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const {id}=await params;
  const existing=await prisma.transaction.findFirst({where:{id,userId:user.id},select:{source:true}});
  if(!existing)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  if(ASSET_SOURCES.has(existing.source)){
    try {
      await prisma.$transaction((tx)=>deleteAssetEntry(tx,user.id,{transactionId:id}),{isolationLevel:"Serializable"});
      return NextResponse.json({ok:true});
    } catch(error){return entryErrorResponse(error,"Transaksi belum bisa dihapus.");}
  }
  const result=await prisma.transaction.deleteMany({where:{id,userId:user.id}});
  if(!result.count)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  return NextResponse.json({ok:true});
}
