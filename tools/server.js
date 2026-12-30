import http from 'node:http'
import path from 'node:path'
import { createReadStream, statSync } from 'node:fs'

const preview = process.argv.includes('--preview')
const root = path.resolve(preview ? 'dist' : 'site')
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp', '.woff2':'font/woff2',
  '.glb':'model/gltf-binary', '.jpg':'image/jpeg', '.txt':'text/plain; charset=utf-8' }

const server = http.createServer((req,res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
    const file = path.resolve(root, '.'+(pathname === '/' ? '/index.html' : pathname))
    const mime = types[path.extname(file)]
    if (!file.startsWith(root+path.sep) || !mime) throw new Error('Missing file')
    const fileInfo = statSync(file)
    if (!fileInfo.isFile()) throw new Error('Not a file')
    const etag = '"'+fileInfo.size+'-'+fileInfo.mtimeMs+'"'
    res.setHeader('ETag',etag)
    res.setHeader('Cache-Control',pathname.startsWith('/media/')?'private,max-age=3600':'no-cache')
    res.setHeader('X-Content-Type-Options','nosniff')
    if (req.headers['if-none-match'] === etag) return res.writeHead(304).end()
    res.writeHead(200,{'Content-Type':mime,'Content-Length':fileInfo.size})
    if (req.method === 'HEAD') return res.end()
    createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  } catch { res.writeHead(404).end('Tidak ditemukan') }
})
let port = preview ? 4173 : 5173
const listen = () => server.listen(port, '127.0.0.1')
server.on('error',err => {
  if (err.code === 'EADDRINUSE' && ++port % 100 < 95) listen()
  else throw err
})
server.on('listening',()=>console.log('Double Melt  http://127.0.0.1:'+port+'/'))
listen()
