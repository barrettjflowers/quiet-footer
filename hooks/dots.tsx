import type { ClientSurface } from 'claude-code'

// The spinner line while a turn runs: ". .. ..." on a loop. Animates even
// with reduced motion on, since this is the only sign a turn is running.
const FRAMES = ['.', '..', '...']

export default function Dots(_props: unknown, surface: ClientSurface<number>) {
  const { Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState(0)
    surface.every(400, () => surface.setState(((surface.state ?? 0) + 1) % FRAMES.length))
  }
  // Padded to 3 cells so the line keeps one width and the dots don't shift.
  return <Text dimColor>{FRAMES[surface.state ?? 0].padEnd(3)}</Text>
}
