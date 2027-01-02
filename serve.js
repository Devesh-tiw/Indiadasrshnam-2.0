// Static preview and export using Node's standard library.
import { createServer } from 'node:http'
import { readFile, cp } from 'node:fs/promises'
import { extname } from 'node:path'

const files = ['index.html', 'style.css', 'js', 'vendor', 'src/data', 'public/images']
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.txt': 'text/plain',
}

if (process.argv.includes('--build')) {
  for (const path of files) await cp(path, 'dist/' + path, { recursive: true })
  console.log('Static site exported to dist/')
} else {
  const port = Number(process.env.PORT || 5173)
  createServer(async (req, res) => {
    const url = req.url.split('?')[0]
    const path = url === '/' ? 'index.html' : url.slice(1)
    if (
      /^[a-z0-9_./-]+$/i.test(path) &&
      !path.includes('..') &&
      files.some((file) => path === file || path.startsWith(file + '/')) &&
      types[extname(path)]
    ) {
      try {
        const bytes = await readFile(path)
        res.writeHead(200, { 'Content-Type': types[extname(path)] })
        return res.end(bytes)
      } catch {}
    }
    res.writeHead(404).end()
  }).listen(port, '127.0.0.1', () => console.log('Explore India at http://127.0.0.1:' + port))
}
