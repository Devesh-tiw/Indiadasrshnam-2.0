import { createServer } from 'node:http'
import { cpSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('.', import.meta.url))
const assets = ['index.html', 'style.css', 'js', 'src/data', 'atlas', 'vendor', 'public', 'SOURCES.md']
if (process.argv.includes('--build')) {
  mkdirSync(join(root, 'dist'), { recursive: true })
  for (const f of assets) cpSync(join(root, f), join(root, 'dist', f), { recursive: true })
  console.log('Static site built in dist/')
} else {
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
    '.md': 'text/plain',
  }
  const port = Number(process.env.PORT || 5173)
  createServer((req, res) => {
    try {
      let name =
        decodeURIComponent(new URL(req.url, 'http://localhost').pathname.slice(1)) || 'index.html'
      if (
        !/^[a-zA-Z0-9./_-]+$/.test(name) ||
        name.includes('..') ||
        !assets.some((a) => name === a || name.startsWith(a + '/'))
      )
        throw Error()
      const file = join(root, name)
      if (!statSync(file).isFile()) throw Error()
      const data = readFileSync(file)
      res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  }).listen(port, '127.0.0.1', () => console.log('Bharat Darshnam at http://127.0.0.1:' + port))
}
