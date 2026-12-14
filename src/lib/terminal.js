/*
  terminal — what the chat window and the secret terminal both do with the
  result of a command (lib/commands.js, lib/secretCommands.js), kept in one
  place so the two screens cannot drift apart.

    commandLines(text, result, cwd, line, { root })
        The lines to show for a command the visitor typed. `line` is the
        caller's own (who, text, extra) => message factory, so each screen
        keeps numbering its lines itself. For "clear" these lines replace
        the screen; for anything else they are added to it.
        "cd" and "clear" print nothing on screen, so each gets a line with
        `hidden: true` that only screen readers hear.
        `root: true` marks the echoed command for a "#" prompt.

    carryOut(result)
        Does what a command asked for beyond printing: opens a project's
        detail window, or opens an address (the resume) in a new tab.
*/
import { openProject } from './progress.js'

export function commandLines(text, result, cwd, line, { root = false } = {}) {
  if (result.clear) return [line('out', 'Screen cleared.', { hidden: true })]

  const lines = [line('cmd', text, root ? { prompt: cwd, root } : { prompt: cwd })]
  if (result.output) lines.push(line('out', result.output))
  if (result.cwd) lines.push(line('out', `Now in ${result.cwd}`, { hidden: true }))
  return lines
}

export function carryOut(result) {
  if (result.open?.project) openProject(result.open.project)
  if (result.open?.url) window.open(result.open.url, '_blank', 'noopener')
}
