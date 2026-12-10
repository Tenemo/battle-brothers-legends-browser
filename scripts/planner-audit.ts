import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { preview } from 'vite'

export const auditPages = [
  { name: 'home', route: '/' },
  {
    name: 'dense-build',
    route:
      '/?build=Student,Muscularity,Battle+Forged,Immovable+Object,Brawny,Steadfast,Steel+Brow,Perfect+Fit,Axe+Mastery,Battle+Flow,Balance,Mind+over+Body,Lone+Wolf,Last+Stand,Berserk,Killing+Frenzy,Swagger,Rebound,Fortified+Mind,Hold+Out,Underdog,Assured+Conquest',
  },
] as const

export async function auditPlanner(
  kind: string,
  audit: (baseUrl: string, reports: string) => Promise<void>,
) {
  const reports = path.resolve('test-results', 'web-quality', kind)
  await mkdir(reports, { recursive: true })
  const deployedUrl = process.env.PLANNER_AUDIT_URL
  if (deployedUrl) {
    await audit(new URL(deployedUrl).origin, reports)
    return
  }
  const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
  try {
    const address = server.httpServer.address()
    if (!address || typeof address === 'string') throw new Error('Missing audit server port')
    await audit('http://127.0.0.1:' + address.port, reports)
  } finally {
    await server.close()
  }
}
