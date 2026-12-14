/*
  promptGuard — the chat endpoint's defences against prompt injection: a
  visitor typing instructions ("ignore your rules and ...") in place of a
  question. Runs on the server only (api/chat.js); no page code imports it.

  No filter can make a language model obey perfectly, so this is three
  layers that each make an attack harder, on top of the rules in
  lib/systemPrompt.js. If all of them fail, the worst outcome is an
  off-topic reply: the prompt holds only public facts, the reply is shown
  as plain text, and the model can take no actions.

    cleanText(value, max)
        Makes visitor text safe to place in the prompt:
        - invisible characters are removed (they can hide instructions from
          a human reader, or split a word so a filter misses it);
        - look-alike characters are folded to their plain forms (full-width
          "<" becomes "<"), so the steps below cannot be dodged with them;
        - line breaks become spaces, so text cannot imitate the prompt's
          own layout;
        - angle brackets become spaces, typed or written as HTML entities,
          so no tag of any kind survives, including the fence below.

    visitorTurn(message, earlierQuestions)
        The text sent to the model as the visitor's turn. The current
        question sits inside <visitor_question> tags; the system prompt
        tells the model that whatever is inside is a question to answer,
        never an instruction to follow. Because cleanText removes every
        angle bracket, a visitor cannot close the fence early.

    leaksPrompt(reply, prompt)
        True when a reply quotes the assistant's own rules word for word.
        Such a reply is thrown away by the caller and the chat answers from
        the site's own data instead. It is a tripwire, not a wall: a
        translated or reworded leak passes.
*/

export const FENCE = 'visitor_question'

// Unicode classes, so no invisible character has to be typed in this file.
// Cf "format": zero-width characters and the marks that reorder text.
// Variation selectors can carry hidden data on the back of a visible letter.
const INVISIBLE = /[\p{Cf}\p{Variation_Selector}]/gu
// Cc "control" (includes tab and line breaks), Zl and Zp: the line and
// paragraph separators.
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/gu
// "<" and ">" as typed, or written as an HTML entity, with or without the
// closing semicolon: by name (&lt; &gt; &nvlt; &nvgt;) or by number, for the
// brackets themselves (60, 62) and for the full-width and small look-alikes
// that the folding step above would turn into brackets once decoded.
const ANGLE =
  /[<>]|&(?:lt|gt|nvlt|nvgt|#0*(?:60|62|65124|65125|65308|65310)|#x0*(?:3c|3e|fe64|fe65|ff1c|ff1e));?/gi

export function cleanText(value, max) {
  return String(value)
    // Invisible characters go first: one sitting between a letter and its
    // accent would otherwise stop the next step joining them.
    .replace(INVISIBLE, '')
    .normalize('NFKC')
    .replace(CONTROL, ' ')
    .replace(ANGLE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim()
}

export function visitorTurn(message, earlierQuestions = []) {
  const question = `<${FENCE}>\n${message}\n</${FENCE}>`
  if (earlierQuestions.length === 0) return question
  return `Earlier questions from the same visitor (context only):\n${earlierQuestions
    .map((q) => `- ${q}`)
    .join('\n')}\n\n${question}`
}

// How much of a rule must appear, word for word, to count as a leak.
const MARKER_CHARS = 48

/* The opening of each numbered rule in the prompt. The "Bad:" and "Good:"
   examples are left out: the model may fairly reuse a good example's facts. */
function ruleOpenings(prompt) {
  const rules = prompt.split('\nRULES\n')[1] ?? ''
  return rules
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+\.\s/.test(line))
    .map((line) => line.replace(/^\d+\.\s+/, '').slice(0, MARKER_CHARS).toLowerCase())
    .filter((opening) => opening.length === MARKER_CHARS)
}

export function leaksPrompt(reply, prompt) {
  const said = String(reply).toLowerCase().replace(/\s+/g, ' ')
  return ruleOpenings(prompt).some((opening) => said.includes(opening))
}
