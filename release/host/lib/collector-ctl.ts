import { db, getSetting, now, setSetting } from "./db"

export const COMMANDS = ["start", "here", "pause", "end", "csv", "reload"] as const
export type Command = (typeof COMMANDS)[number]

export type HostCfg = { rev: number; cfg: Record<string, unknown> }

export function getHostCfg(): HostCfg {
  try {
    const parsed = JSON.parse(getSetting("collectorCfg", "")) as HostCfg
    if (parsed && typeof parsed.rev === "number" && parsed.cfg) return parsed
  } catch {}
  return { rev: 0, cfg: {} }
}

// Every save bumps rev; collectors apply the pushed settings once per rev, so local panel edits are not overwritten on each load.
export function saveHostCfg(patch: Record<string, unknown>): HostCfg {
  const cur = getHostCfg()
  const next = { rev: cur.rev + 1, cfg: { ...cur.cfg, ...patch } }
  setSetting("collectorCfg", JSON.stringify(next))
  return next
}

export function resetHostCfg() {
  const cur = getHostCfg()
  setSetting("collectorCfg", JSON.stringify({ rev: cur.rev + 1, cfg: {} }))
}

export function pushCommand(device: string, cmd: Command) {
  db().prepare("INSERT INTO collector_cmds (device, cmd, created_at) VALUES (?, ?, ?)").run(device, cmd, now())
}

export function takeCommands(device: string): string[] {
  const rows = db()
    .prepare("SELECT id, cmd FROM collector_cmds WHERE taken_at IS NULL AND (device = ? OR device = '*') AND created_at > ?")
    .all(device, new Date(Date.now() - 5 * 60_000).toISOString()) as { id: number; cmd: string }[]
  for (const r of rows) {
    // A broadcast command must reach every device, so it is only closed after the retention window.
    const row = db().prepare("SELECT device FROM collector_cmds WHERE id = ?").get(r.id) as { device: string }
    if (row.device !== "*") db().prepare("UPDATE collector_cmds SET taken_at = ? WHERE id = ?").run(now(), r.id)
  }
  return rows.map((r) => r.cmd)
}

export type CollectorStatus = {
  running?: boolean
  paused?: boolean
  site?: string
  keyword?: string
  collected?: number
  synced?: number
  url?: string
}

export function saveStatus(device: string, status: CollectorStatus) {
  db()
    .prepare(
      "INSERT INTO collector_status (device, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(device) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at",
    )
    .run(device, JSON.stringify(status), now())
}

export function listStatus(): { device: string; status: CollectorStatus; updated_at: string }[] {
  const rows = db().prepare("SELECT * FROM collector_status ORDER BY updated_at DESC").all() as {
    device: string
    status: string
    updated_at: string
  }[]
  return rows.map((r) => ({ device: r.device, status: JSON.parse(r.status) as CollectorStatus, updated_at: r.updated_at }))
}
