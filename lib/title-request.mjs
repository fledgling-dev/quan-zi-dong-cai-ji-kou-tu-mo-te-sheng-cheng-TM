export async function titleRequest(url, init) {
  const key = Symbol.for('mt.title.queue.v1')
  const q = globalThis[key] ??= { tail: Promise.resolve(), next: 0 }
  const previous = q.tail
  let release
  q.tail = new Promise(resolve => { release = resolve })
  await previous
  try {
    for (let attempt = 0; ; attempt++) {
      const wait = q.next - Date.now()
      if (wait > 90000) throw Error('标题 AI 正在限流，请在 ' + Math.ceil(wait / 1000) + ' 秒后重试')
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(90000) })
      q.next = Date.now() + 5000
      if (res.status !== 429) return res
      const raw = await res.text().catch(() => '')
      if (/insufficient[_ -]?(quota|balance|credit|funds)|billing_hard_limit|payment required|余额不足|额度已用完|欠费|积分不足/i.test(raw)) {
        throw Error('标题 AI 返回 HTTP 429：服务商提示余额或可用额度不足，请检查账户。已停止重试。')
      }
      const hint = res.headers.get('retry-after')
      const ms = hint && (/^\d+(\.\d+)?$/.test(hint) ? Number(hint)*1000 : Date.parse(hint)-Date.now())
      const delay = Math.max(5000, Number.isFinite(ms) && ms>0 ? ms : [15000,45000,60000][attempt])
      q.next = Date.now()+delay
      if (attempt >= 2 || delay>90000) throw Error('标题 AI 返回 HTTP 429：服务商限制请求，请在 '+Math.ceil(delay/1000)+' 秒后再试。若仍失败，请核对模型配额和余额。')
    }
  } finally { release() }
}
