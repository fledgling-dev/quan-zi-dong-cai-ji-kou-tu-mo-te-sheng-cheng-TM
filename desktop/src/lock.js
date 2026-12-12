const form = document.getElementById('form')
const username = document.getElementById('username')
const input = document.getElementById('key')
const remember = document.getElementById('remember')
const msg = document.getElementById('msg')
const detail = document.getElementById('detail')
const submit = document.getElementById('submit')
const server = document.getElementById('server')
const serverUrl = document.getElementById('serverUrl')
const saveServer = document.getElementById('saveServer')

function show(cls, text, more) {
  msg.className = 'msg ' + cls
  msg.textContent = text
  detail.hidden = !more
  detail.textContent = more || ''
  if (more) server.open = true
}

async function auto() {
  submit.disabled = true
  show('', '正在恢复登录…')
  const res = await window.desktop.autoUnlock()
  if (res.local) {
    server.hidden = true
    if (res.remembered) {
      username.value = res.remembered.username
      input.value = res.remembered.password
      remember.checked = true
    }
  }
  if (res.ok) return show('ok', '验证成功，正在启动…')
  submit.disabled = false
  show(res.none ? '' : 'err', res.none ? '' : res.message, res.offline ? res.detail : '')
  input.focus()
}

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  submit.disabled = true
  show('', '正在联网验证…')
  const res = await window.desktop.unlock(username.value, input.value, remember.checked)
  if (res.ok) return show('ok', '验证成功' + (res.holder ? '，欢迎 ' + res.holder : '') + '，正在启动…')
  if (res.offline) {
    submit.disabled = false
    return show('err', res.message, res.detail)
  }
  input.value = ''
  input.focus()
  show('err', res.left > 0 ? res.message + '，还可以尝试 ' + res.left + ' 次' : '错误次数过多，程序即将退出')
  submit.disabled = res.left <= 0
})

saveServer.addEventListener('click', async () => {
  const res = await window.desktop.setLicenseServer(serverUrl.value)
  if (!res.ok) return show('err', res.message)
  show('', res.custom ? '已保存服务器地址，请重新点「进入」' : '已恢复默认服务器地址')
  input.focus()
})

window.desktop.licenseServer().then((info) => {
  serverUrl.value = info.custom || ''
})

auto()
