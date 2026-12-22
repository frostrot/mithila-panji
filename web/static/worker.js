/* Python, SQLite and the same search code as the server, inside the browser. Only the pieces of the database a question touches are downloaded. */
let ready
const load = async site => {
  const { loadPyodide } = await import(`${site.base}/python/pyodide.mjs`), dir = `${site.base}/data/${site.data}/`
  const [py, code] = await Promise.all([loadPyodide({ indexURL: `${site.base}/python/`, env: { HOME: '/home', PANJI_PREVIEW: site.preview ? '1' : '0' } }), fetch(dir + 'panji.zip').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))])
  py.unpackArchive(code, 'zip', { extractDir: '/code' })
  const have = new Map, piece = i => {
    if (!have.has(i)) { const x = new XMLHttpRequest; x.open('GET', `${dir}${i}.bin`, false); x.responseType = 'arraybuffer'; x.send(); if (x.status != 200) throw new Error('A piece of the records did not load'); have.set(i, new Uint8Array(x.response)) }
    return have.get(i)
  }
  const node = py.FS.createDataFile('/', 'panji.db', new Uint8Array(0), true, false, false) || py.FS.lookupPath('/panji.db').node, attr = node.node_ops.getattr
  node.node_ops = { ...node.node_ops, getattr: n => ({ ...attr(n), size: site.size }) }
  node.stream_ops = { ...node.stream_ops, read(stream, into, at, length, from) {
    const end = Math.min(from + length, site.size); let p = from
    while (p < end) { const i = Math.floor(p / site.piece), part = piece(i).subarray(p - i * site.piece, end - i * site.piece); into.set(part, at + p - from); p += part.length }
    return Math.max(0, p - from)
  }, llseek: (stream, to, whence) => to + (whence == 1 ? stream.position : whence == 2 ? site.size : 0) }
  py.runPython(`
import sys, json, sqlite3
from urllib.parse import urlsplit, parse_qs, unquote
sys.path.insert(0, '/code')
from panji.answers import answer
con = sqlite3.connect('file:/panji.db?mode=ro&immutable=1', uri=True)
con.row_factory = sqlite3.Row
def ask(u):
    u = urlsplit(u)
    a = answer(con, unquote(u.path), parse_qs(u.query))
    return None if a is None else json.dumps(a, ensure_ascii=False)
`)
  self.have = have
  return py.globals.get('ask')
}
onmessage = async ({ data }) => {
  if (data.site) { ready = load(data.site); ready.catch(() => {}); return }
  try { const value = (await ready)(data.u); postMessage(value == null ? { id: data.id, ok: false, value: 404 } : { id: data.id, ok: true, value }) }
  catch (e) { console.error(e); postMessage({ id: data.id, ok: false, value: String(e) }) }
}
