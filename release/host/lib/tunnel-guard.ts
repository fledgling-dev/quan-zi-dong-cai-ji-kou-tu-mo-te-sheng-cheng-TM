// 经 Cloudflare 隧道进来的请求，一定带有 cf-* 头或隧道域名的 Host。
export function isTunnelRequest(headers: Headers): boolean {
  return headers.has("cf-ray") || headers.has("cf-connecting-ip") || /\.trycloudflare\.com$/i.test((headers.get("host") ?? "").split(":")[0])
}
