import { NextResponse } from "next/server"
import { db, now, touchDevice } from "@/lib/db"
import { checkKey, corsHeaders } from "@/lib/ingest"

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders })
}

// A sub machine asks for the next print to cut out. Jobs stuck in "cutting" for 10 minutes are handed out again.
export async function POST(req: Request) {
  if (!checkKey(req)) return NextResponse.json({ error: "访问密钥不正确" }, { status: 401, headers: corsHeaders })
  const body = (await req.json().catch(() => ({}))) as { device?: string }
  const device = (body.device || "分机").slice(0, 40)
  const stale = new Date(Date.now() - 10 * 60 * 1000).toISOString()

  const job = db()
    .prepare(
      `UPDATE products SET cut_status = 'cutting', cut_by = ?, updated_at = ?
       WHERE id = (
         SELECT id FROM products
         WHERE trashed_at IS NULL AND original_image IS NOT NULL
           AND (cut_status = 'pending' OR (cut_status = 'cutting' AND cut_by IS NOT '主机（手动）' AND updated_at < ?))
         ORDER BY id LIMIT 1
       )
       RETURNING id, original_image, original_title`,
    )
    .get(device, now(), stale) as { id: number; original_image: string; original_title: string } | undefined

  touchDevice(device, req.headers.get("x-forwarded-for"), "sub", job?.id ?? null)
  if (!job) return NextResponse.json({ job: null }, { headers: corsHeaders })
  return NextResponse.json(
    { job: { id: job.id, imagePath: `/api/files/${job.original_image}`, title: job.original_title } },
    { headers: corsHeaders },
  )
}
