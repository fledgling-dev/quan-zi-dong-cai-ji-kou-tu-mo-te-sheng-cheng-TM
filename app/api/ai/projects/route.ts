import {saveSelections, selections} from "@/lib/project-settings"
export const dynamic="force-dynamic"
export function GET() { return Response.json(selections()) }
export async function PUT(req:Request) {
  try {
    saveSelections(await req.json())
    return GET()
  } catch (e) {
    return Response.json({error:e instanceof Error?e.message:"保存失败"},{status:400})
  }
}
