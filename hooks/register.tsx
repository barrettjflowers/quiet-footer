import type { Register } from 'claude-code'

// Shows the git branch first on the hint line under the prompt, and drops parts
// of that line: the vim "-- INSERT --"
// indicator, the "(tab to cycle)" key hint and the "← 1 agent" hint (the keys themselves still work).
const INSERT = /--\s*INSERT\s*--/g
const CYCLE = /\([^()]*to cycle\)/g

const parts = (hint: string, drop: RegExp[]): string =>
  drop
    .reduce((text, re) => text.replace(re, ' · '), hint)
    .split(' · ')
    .map(part => part.trim())
    .filter(part => part !== '' && !part.startsWith('←'))
    .join(' · ')

// The git branch of the session's folder, shown first on the line; null
// outside a repo or on a detached HEAD.
let branch: string | null = null

type Host = {
  vcs: { detect: (input: { path: string }) => Promise<{ branch: string | null } | null> }
  ui: { invalidate: (event: 'ui.render') => void }
}

async function refresh($: Host): Promise<void> {
  const copy = await $.vcs.detect({ path: '.' }).catch(() => null)
  const now = copy?.branch ?? null
  if (now !== branch) {
    branch = now
    $.ui.invalidate('ui.render')
  }
}

export const register: Register = on => {
  // Keep the notification line above the prompt empty: decline Claude Code's
  // own hint and upsell toasts (`● high · /effort`). Its warnings still show.
  on('ui.offer', () => ({ isShown: false }))

  // A turn's commands may switch the branch: read it again after each.
  on('session.start', async ($, e, next) => (await refresh($), next(e)))
  on('turn.complete', async ($, e, next) => (await refresh($), next(e)))

  // The engine hands hooks the line without its mode label, and draws the label
  // plus " · " before any rewritten line, so an empty rewrite leaves a bare
  // "auto mode on ·" (no hook can drop that dot). The branch fills that spot.
  on('ui.render', { component: 'PromptHint' }, ($, e, next) => {
    const original = e.props.hint.trim()
    const quiet = [branch ?? '', parts(original, [INSERT, CYCLE])]
      .filter(part => part !== '')
      .join(' · ')
    if (quiet === original) {
      return next(e)
    }
    return next({ ...e, props: { ...e.props, hint: quiet } })
  })

  // Spinner: replace the whole line ("Perambulating… (2s · ↓ 91 tokens)")
  // with dots cycling ". .. ..." (hooks/dots.tsx). A state's own message still shows.
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    if (e.props.message !== null) {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    return (
      <Box>
        <Client key="dots" module="./dots.tsx" width={3} />
      </Box>
    )
  })
}
