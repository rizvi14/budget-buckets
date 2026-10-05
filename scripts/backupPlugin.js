import fs from 'node:fs/promises'
import path from 'node:path'

// Adds GET/POST /__backup to the local dev/preview server so the app can back the whole
// library up to disk on every change, in any browser, with no permission prompts.
// Writes <dir>/latest.json plus one snapshot per day (YYYY-MM-DD.json), keeping the last 30.

const ROUTE = '/__backup'
const KEEP_DAILY = 30
const MAX_BYTES = 25 * 1024 * 1024
const DAILY = /^\d{4}-\d{2}-\d{2}\.json$/

export default function backupPlugin({ dir }) {
  async function handle(req, res, next) {
    if (req.url.split('?')[0] !== ROUTE) return next()
    // Only this app may read or write backups, never another site open in the browser.
    if (!isLocalOrigin(req.headers.origin)) return send(res, 403, { error: 'Forbidden' })

    try {
      if (req.method === 'GET') {
        const text = await fs.readFile(path.join(dir, 'latest.json'), 'utf8').catch(() => null)
        // 204 rather than 404: no backup yet is normal on first run, not an error.
        if (!text) {
          res.statusCode = 204
          return res.end()
        }
        res.setHeader('Content-Type', 'application/json')
        return res.end(text)
      }
      if (req.method === 'POST') {
        if (!String(req.headers['content-type']).startsWith('application/json')) return send(res, 415, { error: 'Expected JSON' })
        const body = await readBody(req)
        const data = JSON.parse(body)
        if (!data || typeof data.months !== 'object') return send(res, 400, { error: 'Not a Budget Buckets library' })

        await fs.mkdir(dir, { recursive: true })
        await writeAtomic(path.join(dir, 'latest.json'), body)
        await writeAtomic(path.join(dir, `${localDate()}.json`), body)
        await prune(dir)
        return send(res, 200, { savedAt: Date.now(), dir })
      }
      return send(res, 405, { error: 'Method not allowed' })
    } catch (err) {
      return send(res, 500, { error: err.message })
    }
  }

  return {
    name: 'budget-buckets-backup',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}

function isLocalOrigin(origin) {
  if (!origin) return true // same-origin GETs don't send one
  try {
    const { hostname } = new URL(origin)
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  } catch {
    return false
  }
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BYTES) {
        reject(new Error('Backup too large'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

// Write-then-rename so a crash mid-write never leaves a half-written backup.
async function writeAtomic(file, text) {
  const tmp = `${file}.tmp`
  await fs.writeFile(tmp, text, 'utf8')
  await fs.rename(tmp, file)
}

async function prune(dir) {
  const daily = (await fs.readdir(dir)).filter(name => DAILY.test(name)).sort()
  await Promise.all(daily.slice(0, -KEEP_DAILY).map(name => fs.unlink(path.join(dir, name))))
}

function localDate() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
