import { expect, test } from 'claude-code/testing'

const site = (hint: string) => ({
  plugin: 'quiet-footer', surface: 'terminal', component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint },
}) as const

const cases: [string, string][] = [
  ['-- INSERT -- (tab to cycle)', ''],
  ['(tab to cycle)', ''],
  ['-- INSERT -- (tab to cycle) · speak: x', 'speak: x'],
  ['-- INSERT -- (tab to cycle) · ← 1 agent', ''],
  ['(shift+tab to cycle) · esc to interrupt', 'esc to interrupt'],
  ['esc to interrupt · ← 2 agents', 'esc to interrupt'],
  ['-- VISUAL -- (tab to cycle)', '-- VISUAL --'],
  ['esc to interrupt', 'esc to interrupt'],
]

for (const [given, drawn] of cases) {
  test(`${given} → ${drawn}`, async ($, on) => {
    const seen: string[] = []
    on('ui.render', { component: 'PromptHint' }, (_, e, next) => {
      seen.push(e.props.hint)
      return next(e)
    })
    const ui = await $.ui.mount(site(given))
    await ui.unmount()
    expect(seen).toEqual([drawn])
  })
}

const models: [string, string][] = [
  ['claude-opus-5-6', 'Opus 5.6'],
  ['claude-opus-5-6[1m]', 'Opus 5.6'],
  ['claude-haiku-4-5-20251001', 'Haiku 4.5'],
  ['claude-sonnet-4-20250514', 'Sonnet 4'],
  ['my-gateway-model', 'my-gateway-model'],
]

for (const [id, name] of models) {
  test(`model ${id} → ${name}`, async ($, on) => {
    const seen: string[] = []
    on('session.model', () => ({ value: id }))
    on('ui.render', { component: 'PromptHint' }, (_, e, next) => {
      seen.push(e.props.hint)
      return next(e)
    })
    const ui = await $.ui.mount(site('esc to interrupt'))
    await ui.unmount()
    expect(seen).toEqual([`${name} · esc to interrupt`])
  })
}

const spin =(message: string | null) => ({
  plugin: 'quiet-footer', surface: 'terminal', component: 'Spinner',
  props: { word: 'Perambulating', message, suffix: '…', mode: 'responding' },
}) as const

test('spinner line is replaced by dots', async ($, on) => {
  let reached = false
  on('ui.render', { component: 'Spinner' }, (_, e, next) => {
    reached = true
    return next(e)
  })
  const ui = await $.ui.mount(spin(null))
  await ui.unmount()
  expect(reached).toBe(false)
})

test('spinner keeps a state message', async ($, on) => {
  const seen: (string | null)[] = []
  on('ui.render', { component: 'Spinner' }, (_, e, next) => {
    seen.push(e.props.word)
    return next(e)
  })
  const ui = await $.ui.mount(spin('Compacting conversation'))
  await ui.unmount()
  expect(seen).toEqual(['Perambulating'])
})
