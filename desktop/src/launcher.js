const data = window.desktop.platforms()
if (data) document.getElementById('ver').textContent = 'v' + data.appVersion + ' · 脚本 v' + data.version

const hostBar = document.getElementById('host-bar')
const hostState = document.getElementById('host-state')
const aiKeyInput = document.getElementById('host-ai-key')

async function refreshHost() {
  const info = await window.desktop.hostInfo()
  if (!info || !info.bundled) return
  hostBar.hidden = false
  document.getElementById('account-admin-open').hidden = !info.canManageAccounts
  const openBtn = document.getElementById('host-open')
  openBtn.disabled = Boolean(info.starting)
  openBtn.textContent = info.running ? '打开主机控制台' : info.starting ? '主机启动中…' : '启动并打开主机控制台'
  if (info.running) {
    hostState.textContent = '已在本机运行 · 局域网地址 ' + info.lan + (info.hasAiKey ? '' : ' · 未填写 AI Gateway 密钥')
  } else if (info.starting) {
    hostState.textContent = '主机正在启动，首次启动可能要半分钟…'
    setTimeout(refreshHost, 1500)
  } else {
    hostState.textContent = info.error ? '主机未启动：' + info.error : '主机未启动'
  }
  aiKeyInput.placeholder = info.hasAiKey ? '已保存 AI Gateway 密钥，填新值可替换' : 'AI Gateway 密钥（抠图后标题 / 模特图用）'
}

document.getElementById('host-open').addEventListener('click', async () => {
  hostState.textContent = '正在启动主机…'
  const pending = window.desktop.hostOpen()
  setTimeout(refreshHost, 300)
  await pending
  refreshHost()
})
document.getElementById('host-ai-save').addEventListener('click', async (e) => {
  const btn = e.currentTarget
  btn.disabled = true
  hostState.textContent = '正在重启主机…'
  await window.desktop.hostAiKey(aiKeyInput.value)
  aiKeyInput.value = ''
  btn.disabled = false
  refreshHost()
})
document.getElementById('account-admin-open').addEventListener('click', async event => {
  const button = event.currentTarget
  button.disabled = true
  try {
    const result = await window.desktop.openAccountAdmin()
    if (!result.ok) hostState.textContent = result.message
  } catch {
    hostState.textContent = '账号管理窗口打开失败，请重试'
  } finally {
    button.disabled = false
  }
})

refreshHost()

document.getElementById('lingtu-print-open').addEventListener('click', () => {
  window.desktop.openLingtuPrint()
})
