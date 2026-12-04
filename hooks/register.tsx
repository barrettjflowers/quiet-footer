import type { Register } from 'claude-code'

// Parts of the hint line under the prompt to drop: the vim "-- INSERT --"
// indicator, the "(tab to cycle)" key hint and the "← 1 agent" hint (the keys
// themselves still work).
const INSERT = /--\s*INSERT\s*--/g
const CYCLE = /\([^()]*to cycle\)/g

const parts = (hint: string, drop: RegExp[]): string =>
  drop
    .reduce((text, re) => text.replace(re, ' · '), hint)
    .split(' · ')
    .map(part => part.trim())
    .filter(part => part !== '' && !part.startsWith('←'))
    .join(' · ')

export const register: Register = on => {
  // The engine hands hooks the line without its mode label, and draws the label
  // plus " · " before any rewritten line. So a rewrite must leave something
  // after the dot: when dropping the cycle hint would leave nothing, keep it.
  on('ui.render', { component: 'PromptHint' }, ($, e, next) => {
    const original = e.props.hint.trim()
    const quiet = parts(original, [INSERT, CYCLE]) || parts(original, [INSERT])
    if (quiet === original) {
      return next(e)
    }
    return next({ ...e, props: { ...e.props, hint: quiet } })
  })
}
