/*
  SecretTerminal — an easter egg: the whole page becomes a full-screen
  terminal ("SECRET MODE UNLOCKED"). Mounted once in App.jsx. No props.

  It opens when lib/secrets.js says so: the visitor typed "sudo" in the chat,
  or clicked the logo five times quickly. It closes on "exit", the Escape
  key, or the "Exit to normal site" button.

  Everything typed is a command (lib/secretCommands.js); there is no
  assistant in here. "open <project>" shows the usual project window on top
  and counts on the scoreboard.

  It is a native <dialog> opened with showModal(), like ProjectModal: the
  browser keeps keyboard focus inside it, closes it on Escape, and hands
  focus back to wherever it was when it closes. The typing box takes focus
  as soon as it opens. Each visit to secret mode starts with a clean screen.
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { closeTerminal, useSecrets } from '../lib/secrets.js'
import { runSecretCommand } from '../lib/secretCommands.js'
import { HOME } from '../lib/commands.js'
import { useProgress } from '../lib/progress.js'
import { carryOut, commandLines } from '../lib/terminal.js'
import { MAX_MESSAGE_CHARS } from '../data/chatLimits.js'
import ChatLine from './ChatLine.jsx'
import './SecretTerminal.css'

// "MINA OS" in five-row block letters. Each letter is five columns wide;
// the space between the words is three.
const LETTERS = {
  M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'],
  I: ['XXXXX', '..X..', '..X..', '..X..', 'XXXXX'],
  N: ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X'],
  A: ['.XXX.', 'X...X', 'XXXXX', 'X...X', 'X...X'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', '.XXX.'],
  S: ['.XXXX', 'X....', '.XXX.', '....X', 'XXXX.'],
  ' ': ['...', '...', '...', '...', '...'],
}

const BANNER = [0, 1, 2, 3, 4]
  .map((row) =>
    [...'MINA OS']
      .map((letter) => LETTERS[letter][row])
      .join('.')
      .replaceAll('X', '█') // a full block: one solid "pixel"
      .replaceAll('.', ' ')
      .trimEnd()
  )
  .join('\n')

function Session() {
  const { explored } = useProgress()
  const [lines, setLines] = useState([])
  const [cwd, setCwd] = useState(HOME)
  const [draft, setDraft] = useState('')
  const lastId = useRef(0)
  const screenRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Keep the newest line in view.
  useEffect(() => {
    if (screenRef.current) screenRef.current.scrollTop = screenRef.current.scrollHeight
  }, [lines])

  const line = (who, text, extra) => ({ id: (lastId.current += 1), who, text, ...extra })

  const handleSubmit = (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')

    const result = runSecretCommand(text, cwd, explored)
    if (result.exit) {
      closeTerminal()
      return
    }
    const added = commandLines(text, result, cwd, line, { root: true })
    setLines((prev) => (result.clear ? added : [...prev, ...added]))
    if (result.cwd) setCwd(result.cwd)
    carryOut(result)
  }

  // A click anywhere on the screen puts the cursor back in the typing box,
  // unless the visitor has just selected some text to copy.
  const refocus = () => {
    if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="secret-screen" ref={screenRef} onClick={refocus}>
      <pre className="secret-banner" aria-hidden="true">{BANNER}</pre>
      <p className="secret-intro" id="secret-intro">
        MINA OS v2.0. Type &quot;help&quot; to see the commands, or &quot;exit&quot; to leave.
      </p>

      <div className="secret-log" role="log" aria-live="polite">
        {lines.map((msg) => (
          <ChatLine msg={msg} key={msg.id} />
        ))}
      </div>

      <form className="secret-prompt" onSubmit={handleSubmit}>
        <span className="secret-cwd" aria-hidden="true">{cwd}#</span>
        <span className="visually-hidden" id="secret-cwd">Current folder: {cwd}</span>
        <input
          ref={inputRef}
          className="secret-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Terminal command"
          aria-describedby="secret-intro secret-cwd"
          maxLength={MAX_MESSAGE_CHARS}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck="false"
        />
      </form>
    </div>
  )
}

function SecretTerminal() {
  const { terminalOpen } = useSecrets()
  const dialogRef = useRef(null)

  // Layout effect, so the dialog is modal before anything inside it asks for
  // focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (terminalOpen && !dialog.open) dialog.showModal()
    else if (!terminalOpen && dialog.open) dialog.close()
  }, [terminalOpen])

  return (
    // onClose also runs when the browser closes the dialog itself (Escape).
    <dialog className="secret" ref={dialogRef} aria-labelledby="secret-title" onClose={closeTerminal}>
      {terminalOpen && (
        <>
          <header className="secret-bar">
            <h2 className="secret-title" id="secret-title">SECRET MODE UNLOCKED</h2>
            <button type="button" className="secret-exit" onClick={closeTerminal}>
              Exit to normal site
            </button>
          </header>
          <Session />
        </>
      )}
    </dialog>
  )
}

export default SecretTerminal
