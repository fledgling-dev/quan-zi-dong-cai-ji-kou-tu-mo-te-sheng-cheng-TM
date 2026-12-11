import { getSetting,setSetting } from './db'
export const PROMPT_TYPES=['print-extract','print-repair','print-remix','model-blank','model-tryon','title'] as const
export type PromptType=typeof PROMPT_TYPES[number]
export function promptSetting(type:PromptType){return getSetting(`customPrompt:${type}`,'')}
export function setPromptSetting(type:PromptType,value:string){setSetting(`customPrompt:${type}`,value)}
// Custom text replaces the default instructions; runtime facts still identify the inputs and selected parameters.
export function configuredPrompt(type:PromptType,defaultText:string,context:string){const text=promptSetting(type).trim();return text?`${text}\n\n${context}`:defaultText}
