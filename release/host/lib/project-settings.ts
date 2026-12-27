import {db, getSetting, setSetting} from "./db"
import {getMattingConfig, saveMattingConfig} from "./engine"
import {projectIds, validChoice, type Project, type Selections} from "./api-projects"

export function choice<P extends Project>(id:P): Selections[P] {
  const legacy = getSetting("imageProvider","google")
  let value: string
  switch (id) {
    case "title": {
      const old = getSetting("titleProvider","follow")
      value = old === "follow" ? legacy : old === "gemini" ? "google" : old
      break
    }
    case "matte": value = getMattingConfig().prefs.mode; break
    case "hosting": value = getSetting("api.hosting","auto"); break
    case "tryon": value = getSetting("api.tryon","local"); break
    case "side": value = getSetting("api.side","google"); break
    default: value = getSetting("api."+id,legacy)
  }
  if (!validChoice(id,value)) throw new Error("接口设置无效，请检查 API 设置")
  return value
}

export function selections() {
  return Object.fromEntries(projectIds.map(id=>[id,choice(id)])) as Selections
}

export function saveSelections(values:Selections) {
  if (!values || !projectIds.every(id=>validChoice(id,values[id]))) throw new Error("项目或接口选择无效")
  const database=db()
  database.exec("BEGIN IMMEDIATE")
  try {
    for (const id of projectIds) {
      if (id==="matte") saveMattingConfig({prefs:{mode:values.matte}})
      else if (id==="title") setSetting("titleProvider",values.title==="google"?"gemini":values.title)
      else setSetting("api."+id,values[id])
    }
    database.exec("COMMIT")
  } catch (e) {
    database.exec("ROLLBACK")
    throw e
  }
}
