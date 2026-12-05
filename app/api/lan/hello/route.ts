import { hello } from "@/lib/lan-share"

export const dynamic = "force-dynamic"

export async function GET() {
  return Response.json(hello())
}
