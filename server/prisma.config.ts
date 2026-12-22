import { defineConfig } from 'prisma/config'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Manually parse .env so DATABASE_URL is available at CLI time
// (dotenv v17 removed the synchronous `config()` API)
function loadEnv(): Record<string, string> {
  try {
    const envPath = resolve(process.cwd(), '.env')
    const raw = readFileSync(envPath, 'utf-8')
    const vars: Record<string, string> = {}
    for (const line of raw.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const idx = trimmed.indexOf('=')
      if (idx === -1) continue
      const key = trimmed.slice(0, idx).trim()
      const val = trimmed.slice(idx + 1).trim()
      vars[key] = val
    }
    return vars
  } catch {
    return {}
  }
}

const env = loadEnv()

export default defineConfig({
  datasource: { url: process.env.DATABASE_URL ?? env.DATABASE_URL ?? "postgresql://localhost/aura" },
})
