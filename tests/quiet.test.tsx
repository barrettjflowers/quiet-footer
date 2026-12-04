import { expect, test } from 'claude-code/testing'

const site = (hint: string) => ({
  plugin: 'quiet-footer', surface: 'terminal', component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint },
}) as const

const cases: [string, string][] = [
  ['-- INSERT -- (tab to cycle)', '(tab to cycle)'],
  ['-- INSERT -- (tab to cycle) · speak: x', 'speak: x'],
  ['-- INSERT -- (tab to cycle) · ← 1 agent', '(tab to cycle)'],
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
