import assert from 'node:assert/strict'
import test from 'node:test'
import { mapChecks } from './html-report.ts'
import { render } from './report.ts'

const page = { path: '/satori/default', ...mapChecks(() => true) }
const ctx = { base: 'a'.repeat(40), head: 'b'.repeat(40), pr: 15 }

test('embeds only trusted results and labels all three changes', () => {
  const { html: body, report } = render(ctx, [page], [{ ...page, title: false, main: false, viewport: false }])
  assert.match(body, /3 new issues/)
  assert.deepEqual(Object.entries(report.pages[0]!).filter(([, state]) => state === 'new').map(([key]) => key), ['title', 'main', 'viewport'])
  for (const text of ['Page title missing', 'Main landmark missing', 'Mobile viewport missing', '&lt;title&gt;', 'aaaaaaa', 'bbbbbbb'])
    assert.ok(body.includes(text), text)
  assert.doesNotMatch(body, /<script|https?:\/\/|<iframe|<img /i)
  assert.throws(() => render(ctx, [page], [{ ...page, path: '/<img>' }]))
  assert.throws(() => render(ctx, [page], [page, page]))
})
test('matches by route, identifies fixes, and separates unavailable and inapplicable checks', () => {
  const home = { ...page, path: '/', link: 'notApplicable' as const }
  const { html: body } = render(ctx, [home, { ...page, title: false }], [page, { ...home, label: null }])
  assert.match(body, /1 fixed/)
  assert.match(body, /Unavailable/)
  assert.match(body, /Not applicable/)
  assert.doesNotMatch(body, /All checks passing/)
  assert.throws(() => render(ctx, [home, page], [page]))
})
