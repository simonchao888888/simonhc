// 匯出檔寫入瀏覽器的私有檔案空間（背景執行緒；Safari 只有這種寫法可用）。檔案只在這台裝置
let h = null, d = null, name = '';
const post = (m) => self.postMessage(m);
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'open') { name = m.name; d = await (await navigator.storage.getDirectory()).getDirectoryHandle('exports', { create: true }); h = await (await d.getFileHandle(name, { create: true })).createSyncAccessHandle(); h.truncate(0); post({ type: 'ready' }); }
    else if (m.type === 'write') { const n = h.write(m.data, { at: m.at }); if (n !== m.data.length) throw new Error('空間不足'); }
    else if (m.type === 'close') { h.flush(); h.close(); h = null; post({ type: 'closed' }); }
    else if (m.type === 'abort') { try { h?.close(); } catch (x) {} h = null; await d?.removeEntry(name); }
  } catch (err) { post({ type: 'error', message: /quota/i.test(err.name + err.message) ? '空間不足' : String(err.message || err) }); }
};
