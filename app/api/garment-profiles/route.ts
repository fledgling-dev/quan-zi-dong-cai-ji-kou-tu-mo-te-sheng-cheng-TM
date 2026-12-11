import { NextResponse } from "next/server"
import { db, now } from "@/lib/db"
import { hasGarment } from "@/lib/garments"
import { parseModelAttributes } from "@/lib/model-attributes"
export const dynamic = "force-dynamic"
export async function GET() {
  return NextResponse.json({profiles: db().prepare("SELECT garment,name,attributes,updated_at FROM garment_profiles").all()})
}
export async function PUT(req: Request) {
  const b = await req.json().catch(()=>({})) as {garment?:unknown;name?:unknown;attributes?:unknown}
  db()
  if (typeof b.garment !== "string" || !hasGarment(b.garment) || typeof b.name !== "string" || !b.name.trim()) return NextResponse.json({error:"请选择款式并填写名称"},{status:400})
  db().prepare("INSERT INTO garment_profiles(garment,name,attributes,updated_at) VALUES(?,?,?,?) ON CONFLICT(garment) DO UPDATE SET name=excluded.name,attributes=excluded.attributes,updated_at=excluded.updated_at").run(b.garment,b.name.trim().slice(0,60),JSON.stringify(parseModelAttributes(b.attributes)),now())
  return NextResponse.json({ok:true})
}
