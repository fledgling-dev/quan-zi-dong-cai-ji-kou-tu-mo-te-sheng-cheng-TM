const data = window.desktop.platforms()
if (data) document.getElementById('ver').textContent = 'v' + data.appVersion + ' · 脚本 v' + data.version

const hostBar = document.getElementById('host-bar')
const hostState = document.getElementById('host-state')
const aiKeyInput = document.getElementById('host-ai-key')

async function refreshHost() {
  const info = await window.desktop.hostInfo()
  if (!info || !info.bundled) return
  hostBar.hidden = false
  document.getElementById('host-open').disabled = !info.running
  if (info.running) {
    hostState.textContent = '已在本机运行 · 局域网地址 ' + info.lan + (info.hasAiKey ? '' : ' · 未填写 AI Gateway 密钥')
  } else {
    hostState.textContent = '主机未启动'
  }
  aiKeyInput.placeholder = info.hasAiKey ? '已保存 AI Gateway 密钥，填新值可替换' : 'AI Gateway 密钥（抠图后标题 / 模特图用）'
}

document.getElementById('host-open').addEventListener('click', () => window.desktop.hostOpen())
document.getElementById('host-ai-save').addEventListener('click', async (e) => {
  const btn = e.currentTarget
  btn.disabled = true
  hostState.textContent = '正在重启主机…'
  await window.desktop.hostAiKey(aiKeyInput.value)
  aiKeyInput.value = ''
  btn.disabled = false
  refreshHost()
})

refreshHost()
