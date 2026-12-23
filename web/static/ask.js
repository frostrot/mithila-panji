/* Answers the page's questions without a server. Ready-made answers come from files; the rest from search running in worker.js. */
(() => {
  const dir = `${SITE.base}/data/${SITE.data}/`, waiting = new Map; let n = 0, worker
  const start = () => {
    if (worker) return worker
    worker = new Worker(`${SITE.base}/web/static/worker.js`, { type: 'module' })
    worker.onmessage = ({ data: { id, ok, value } }) => { const w = waiting.get(id); waiting.delete(id); w?.[ok ? 0 : 1](ok ? JSON.parse(value) : value) }
    worker.onerror = e => { for (const w of waiting.values()) w[1](e.message); waiting.clear(); worker = null }
    worker.postMessage({ site: SITE }); return worker
  }
  window.ASK = u => {
    const ready = u.match(/^\/api\/(stats|browse|featured|places)$/)
    if (ready) return fetch(`${dir}${ready[1]}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status))
    return new Promise((yes, no) => { const id = ++n; waiting.set(id, [yes, no]); start().postMessage({ id, u }) })
  }
  addEventListener('load', () => setTimeout(start, 300))      // get search ready while the visitor reads the front page
})()
