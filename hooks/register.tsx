import type { Register } from 'claude-code'

// Shows the git branch, model and effort first on the hint line under the
// prompt ("main · Opus 5.6 high"), and drops parts of that line: the vim "-- INSERT --"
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

// "claude-opus-5-6[1m]" → "Opus 5.6"; an id of another shape stays as it is.
const modelName = (id: string): string => {
  const [, family, major, minor] = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id) ?? []
  if (family === undefined) {
    return id
  }
  return `${family[0].toUpperCase()}${family.slice(1)} ${major}${minor === undefined ? '' : `.${minor}`}`
}

// The session's effort level; null until known, or on a model without one. No
// call reads it, so it is picked up wherever the engine mentions it (below).
let effort: string | null = null
const LEVEL = /^(low|medium|high|xhigh|max)$/

function setEffort($: Pick<Host, 'ui'>, now: string | null): void {
  if (now !== effort) {
    effort = now
    $.ui.invalidate('ui.render')
  }
}

export const register: Register = on => {
  // Effort, from the start: the header names it ("Opus 5.6 with high effort").
  on('ui.render', { component: 'Welcome' }, ($, e, next) => {
    if (e.props.isLive && e.props.model !== '') {
      setEffort($, / with (\S+) effort/.exec(e.props.model)?.[1] ?? null)
    }
    return next(e)
  })
  // The header stops answering once scrolled away: `/effort high` and each
  // request of the main conversation name it too.
  on('command.run', { command: 'effort' }, async ($, e, next) => {
    const result = await next(e)
    const level = e.args.trim()
    if (LEVEL.test(level)) {
      setEffort($, level)
    }
    return result
  })
  on('turn.step', async function* ($, e, next) {
    if (e.agentId === undefined) {
      setEffort($, e.effort === undefined ? null : String(e.effort))
    }
    return yield* next(e)
  })
  // The model is read as the line is drawn; a switch draws it again.
  on('classic.PostModelSwitch', async ($, e, next) => {
    const result = await next(e)
    $.ui.invalidate('ui.render')
    return result
  })

  // Keep the notification line above the prompt empty: decline Claude Code's
  // own hint and upsell toasts (`● high · /effort`). Its warnings still show.
  on('ui.offer', () => ({ isShown: false }))

  // A turn's commands may switch the branch: read it again after each.
  on('session.start', async ($, e, next) => (await refresh($), next(e)))
  on('turn.complete', async ($, e, next) => (await refresh($), next(e)))

  // The engine hands hooks the line without its mode label, and draws the label
  // plus " · " before any rewritten line, so an empty rewrite leaves a bare
  // "auto mode on ·" (no hook can drop that dot). The branch fills that spot.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const original = e.props.hint.trim()
    const model = modelName(await $.session.model().catch(() => ''))
    const quiet = [branch ?? '', `${model} ${effort ?? ''}`.trim(), parts(original, [INSERT, CYCLE])]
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
