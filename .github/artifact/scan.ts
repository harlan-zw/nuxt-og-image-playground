import { appendFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { auditPreview } from './html-audit.ts'
import { resolveComparison } from './html-comparison.ts'
import { githubRequest } from './html-github.ts'
import { render } from './report.ts'

const repository = 'harlan-zw/nuxt-og-image-playground'
const ctx = { pr: Number(process.env.PR), base: process.env.BASE!, head: process.env.HEAD_SHA! }
const request = githubRequest(repository, process.env.GITHUB_TOKEN!)
const routes = ['/', '/satori/default']
interface Deployment { sha: string, id: number, environment: string, creator: { login: string }, production_environment: boolean }
interface Status { state: string, environment_url: string, creator: { login: string } }

async function findPreview() {
  const list = await request(`/deployments?sha=${ctx.head}&per_page=100`) as Deployment[]
  const deployment = list.find(item => item.sha === ctx.head && item.creator.login === 'vercel[bot]'
    && item.environment === 'Preview – nuxt-og-image-playground' && item.production_environment === false)
  if (!deployment)
    return
  const [latest] = await request(`/deployments/${deployment.id}/statuses?per_page=1`) as Status[]
  if (latest?.state !== 'success' || latest.creator.login !== 'vercel[bot]')
    return
  const origin = latest.environment_url
  if (!/^https:\/\/nuxt-og-image-playground-[a-z0-9]{9}-my-team-47a10b37\.vercel\.app\/?$/.test(origin))
    throw new Error('Expected the playground preview.')
  const production = await resolveComparison(repository, { origin, revision: ctx.head }, request)
  if (!production || production.number !== ctx.pr || production.base !== ctx.base)
    throw new Error('No matching production deployment for this pull request.')
  return { origin, base: production.origin }
}

async function waitForPreview() {
  for (let attempt = 0; attempt < 24; attempt++) {
    const result = await findPreview()
    if (result)
      return result
    await delay(10000)
  }
  throw new Error('The Vercel preview did not finish in time.')
}

const deployment = await waitForPreview()
const [base, preview] = await Promise.all([auditPreview(deployment.base, routes), auditPreview(deployment.origin, routes)])
if (base.unavailable.length || preview.unavailable.length)
  throw new Error('A deployment did not return HTML for both routes.')
const { html, report } = render(ctx, base.pages, preview.pages)
const payload = JSON.stringify({ type: 'embedded_html', body: html, commit_oid: ctx.head })
const results = JSON.stringify({ ...report, scanAttempt: process.env.GITHUB_RUN_ATTEMPT })
appendFileSync(process.env.GITHUB_OUTPUT!, 'payload=' + payload + '\nresults=' + results + '\n')
