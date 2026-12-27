import type SharpFn from "sharp"

// sharp is a native module. Loading it when the first image is processed (instead of when a route file is imported)
// keeps the rest of the app running if the native library cannot be loaded on a machine.
export default function sharp(...args: Parameters<typeof SharpFn>): ReturnType<typeof SharpFn> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require("sharp")
  return (mod.default ?? mod)(...args)
}
