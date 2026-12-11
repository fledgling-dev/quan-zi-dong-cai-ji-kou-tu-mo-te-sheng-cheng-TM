(() => {
  const url = new URL(location.href);
  if (url.pathname !== '/aiad/batch/my-space' || url.searchParams.get('ability') !== 'image_2_print') return;

  const bridge = globalThis.lingtuPrint;
  if (!bridge || document.getElementById('mt-lingtu-print-panel')) return;
  const panel = document.createElement('aside');
  panel.id = 'mt-lingtu-print-panel';
  panel.style.cssText = 'position:fixed;right:24px;top:65px;z-index:2147483647';
  document.body.append(panel);
  const shadow = panel.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>
      section{font:14px system-ui;background:#fff;color:#222;padding:14px;border:1px solid #bbb;
        border-radius:10px;box-shadow:0 3px 16px #0004;width:270px}
      p{margin:8px 0;overflow-wrap:anywhere}button{margin-right:6px;padding:5px 9px;cursor:pointer}
      input{width:60px;margin:0 4px}
    </style>
    <section>
      <strong>灵图印花下载</strong>
      <p id="directory"></p>
      <button id="pick" disabled>选择保存文件夹</button>
      <p><label for="start-at">从第</label><input id="start-at" type="number" min="1" step="1" value="1"><span id="total">张开始</span></p>
      <p role="status">正在读取记录…</p>
      <button id="run" disabled>开始 / 继续</button>
      <button id="stop" disabled>暂停</button>
      <button id="log">导出记录</button>
    </section>`;
  const status = shadow.querySelector('[role=status]');
  const directory = shadow.querySelector('#directory');
  const pick = shadow.querySelector('#pick');
  const run = shadow.querySelector('#run');
  const stop = shadow.querySelector('#stop');
  const startAt = shadow.querySelector('#start-at');
  const totalText = shadow.querySelector('#total');
  let paused = false;
  let record;

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function ask(data) {
    const response = await bridge.request(data);
    if (response.error) throw new Error(response.error);
    return response.value;
  }
  async function save() {
    await ask({ type: 'save', record });
  }
  function pagination() {
    const next = Array.from(document.querySelectorAll('li[title]')).find(node => node.title === '下一页');
    const list = next?.parentElement;
    const active = list?.querySelector('li[aria-current="page"], li[class*="pagination-item-active"]');
    const total = Array.from(list?.children ?? []).map(node => node.textContent)
      .find(value => /共\s*\d+\s*条记录/.test(value));
    const size = Array.from(list?.children ?? [])
      .map(node => node.textContent.trim().match(/^(\d+)\s*条\/页$/)?.[1])
      .find(Boolean);
    if (!active || !size || !total) return null;
    const page = Number(active.title || active.textContent.trim());
    if (!Number.isSafeInteger(page) || page < 1) throw new Error('无法读取当前页码');
    return { list, next, page, size: Number(size), total: Number(total.match(/\d+/)[0]) };
  }

  const countTimer = setInterval(() => {
    if (!panel.isConnected) {
      clearInterval(countTimer);
      return;
    }
    const meta = pagination();
    totalText.textContent = meta ? `张开始（共 ${meta.total} 张）` : '张开始';
    if (meta?.total) startAt.max = meta.total;
    else startAt.removeAttribute('max');
  }, 800);

  function enablePagination() {
    const switches = document.querySelectorAll('button[role=switch][aria-checked=false]');
    for (const toggle of switches) {
      const label = toggle.parentElement?.parentElement?.textContent.trim();
      if (label === '分页') {
        toggle.click();
        break;
      }
    }
  }

  function scrollingContainer(button) {
    for (let node = button.parentElement; node && node !== document.body; node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
    }
    return document.scrollingElement;
  }

  function cards() {
    const downloadIcon = '[aria-label="download"], img[alt="download"]';
    const filename = /^[^\\/:*?"<>|\r\n]+\.(?:png|jpg|jpeg|webp|gif|tiff?|psd)$/i;
    const items = [];
    const actions = new Set();
    for (const tool of document.querySelectorAll(downloadIcon)) {
      let action = tool.parentElement;
      while (action && action !== document.body && action.textContent.replace(/\s+/g, '') !== '下载') {
        if (action.querySelector('input[type=checkbox], [role=checkbox]')) break;
        action = action.parentElement;
      }
      if (!action || action === document.body || action.textContent.replace(/\s+/g, '') !== '下载') continue;
      if (actions.has(action)) continue;
      let node = action.parentElement;
      while (node && node !== document.body) {
        if (node.querySelectorAll(downloadIcon).length > 1) break;
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode();
        while (text && !filename.test(text.nodeValue.trim())) text = walker.nextNode();
        if (text) {
          actions.add(action);
          items.push({ filename: text.nodeValue.trim(), button: action, card: node });
          break;
        }
        node = node.parentElement;
      }
    }
    return items;
  }

  async function readPage(expectedPage, previous = '') {
    let last = '';
    for (let attempt = 0; attempt < 40; attempt++) {
      if (paused) return;
      const meta = pagination();
      const items = cards();
      const signature = items.map(item => item.filename).join('|');
      if (meta && (expectedPage == null || meta.page === expectedPage) &&
          (items.length || meta.total === 0) && (signature !== previous || meta.total === 0)) {
        if (signature === last) return { ...meta, items, signature };
        last = signature;
      } else {
        last = '';
      }
      await sleep(350);
    }
    if (!pagination()) throw new Error('请打开灵图筛选栏右侧的「分页」开关');
    throw new Error('未识别到已加载素材的「下载」按钮，请检查列表后继续');
  }

  async function goToPage(page, target) {
    while (page && page.page !== target && !paused) {
      const items = Array.from(page.list.children);
      const direct = items.find(item => item.title === String(target));
      const previous = items.find(item => item.title === '上一页');
      const direction = Math.sign(target - page.page);
      const control = direct || (direction > 0 ? page.next : previous);
      const button = control?.querySelector('button, a') ?? control;
      if (!button?.isConnected || button.disabled) throw new Error('无法跳到指定素材所在页');
      button.click();
      page = await readPage(direct ? target : page.page + direction, page.signature);
    }
    return page;
  }

  async function verify(pending) {
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      const download = await ask({ type: 'check', ...pending });
      if (download?.state === 'complete' && download.exists !== false) return;
      if (download?.state === 'interrupted') throw new Error('采集器报告下载中断');
      await sleep(800);
    }
    throw new Error('采集器未确认同名文件下载完成。请检查下载中心、下载提示或文件名');
  }

  function view() {
    status.textContent = `已完成至第 ${record.lastPage} 页 · 已下载 ${Object.keys(record.files).length} 张`;
  }

  function updateConfig(data) {
    directory.textContent = data.directory;
    record = data.record ?? { lastPage: 0, files: {}, pending: null };
    view();
  }

  const ready = ask({ type: 'read' }).then(updateConfig).catch(error => {
    status.textContent = error.message;
  }).finally(() => {
    run.disabled = false;
    pick.disabled = false;
  });

  pick.onclick = async () => {
    run.disabled = true;
    pick.disabled = true;
    try {
      updateConfig(await ask({ type: 'pick-directory' }));
    } catch (error) {
      status.textContent = error.message;
    } finally {
      run.disabled = false;
      pick.disabled = false;
    }
  };

  stop.onclick = () => {
    paused = true;
    status.textContent = '正在暂停，等待当前下载确认…';
  };

  shadow.querySelector('#log').onclick = async () => {
    await ready;
    if (!record) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }));
    link.download = '灵图印花下载记录.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  run.onclick = async () => {
    run.disabled = true;
    pick.disabled = true;
    stop.disabled = false;
    startAt.disabled = true;
    paused = false;
    try {
      await ready;
      updateConfig(await ask({ type: 'claim' }));
      if (!pagination()) enablePagination();
      let page = await readPage();
      if (!page || !page.total) return;
      const start = startAt.valueAsNumber;
      if (!Number.isSafeInteger(start) || start < 1 || start > page.total) {
        throw new Error(`起始序号请输入 1 到 ${page.total} 之间的整数`);
      }
      const targetPage = Math.ceil(start / page.size);
      status.textContent = `正在定位第 ${start} 张素材`;
      page = await goToPage(page, targetPage);
      while (page && !paused) {
        const firstButton = page.items[0]?.button;
        if (!firstButton) break;
        const viewport = scrollingContainer(firstButton);
        viewport.scrollTop = 0;
        page = await readPage(page.page);
        if (!page) break;
        const expected = Math.min(page.size, page.total - (page.page - 1) * page.size);
        const seen = new Set();
        for (let step = 0; step <= expected && !paused && seen.size < expected; step++) {
          const current = pagination();
          if (!current || current.page !== page.page || current.total !== page.total || current.size !== page.size) {
            throw new Error('灵图分页发生变化，请重新开始');
          }
          const bounds = viewport.getBoundingClientRect();
          for (const { filename, button, card } of cards()) {
            if (paused) break;
            const position = card.getBoundingClientRect();
            const row = Math.round(position.top - bounds.top + viewport.scrollTop);
            const column = Math.round(position.left - bounds.left + viewport.scrollLeft);
            const positionKey = `${row}:${column}:${filename}`;
            if (seen.has(positionKey)) continue;
            seen.add(positionKey);
            const ordinal = (page.page - 1) * page.size + seen.size;
            if (ordinal < start) continue;
            const key = 'file:' + filename;
            if (record.files[key]) continue;
            await ask({ type: 'claim' });
            status.textContent = `第 ${page.page} 页 · 第 ${ordinal}/${page.total} 张 · 点击卡片下载 · ${filename}`;
            if (record.pending?.filename !== filename) {
              if (!button.isConnected) throw new Error('页面已变化，请重新开始');
              record.pending = { filename, started: Date.now() };
              await save();
              if (!button.isConnected) throw new Error('页面已变化，请重新开始');
              button.click();
            }
            try {
              await verify(record.pending);
            } catch (error) {
              record.pending = null;
              await save();
              throw error;
            }
            record.files[key] = { page: page.page, ordinal, completedAt: new Date().toISOString() };
            record.pending = null;
            await save();
          }
          if (paused || seen.size >= expected) break;
          const offset = viewport.scrollTop;
          viewport.scrollTop += Math.max(1, Math.floor(viewport.clientHeight / 2));
          if (viewport.scrollTop === offset) break;
          await sleep(350);
        }
        if (paused) break;
        if (seen.size !== expected) {
          throw new Error(`第 ${page.page} 页读取到 ${seen.size}/${expected} 张素材，进度已保留`);
        }
        record.lastPage = page.page;
        await save();
        view();
        if (page.page * page.size >= page.total) break;
        const previous = cards().map(item => item.filename).join('|');
        const next = page.next.querySelector('button, a') ?? page.next;
        if (!next.isConnected || next.disabled) throw new Error('下一页当前不可用');
        next.click();
        page = await readPage(page.page + 1, previous);
      }
      view();
    } catch (error) {
      status.textContent = error.message + '。记录已保留。';
    } finally {
      await ask({ type: 'release' }).catch(() => {});
      run.disabled = false;
      pick.disabled = false;
      stop.disabled = true;
      startAt.disabled = false;
    }
  };
})();

