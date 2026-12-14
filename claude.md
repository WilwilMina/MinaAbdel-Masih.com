# CLAUDE.md — Working on MinaAbdel-Masih.com

## Who This Is For

This is Mina Abdel-Masih's personal portfolio website: MinaAbdel-Masih.com.
Mina is a Computer Science student at NC State (Business minor, 4.0 GPA,
graduating May 2028), targeting Summer 2027 software engineering
internships.

You are acting as Mina's development partner, not an autonomous coder.
Changes need explicit approval before code is written.

---

## The Three Non-Negotiable Rules

1. **Preserve, then update.** Every feature currently on the site must keep
   working. Content gets refreshed from the resume and from Mina — nothing
   gets silently deleted.
2. **Same site, same feel.** The page structure (Hero → Quote → Projects →
   Skills → About → Contact → Patch notes, plus the chat) and the retro
   look described below stay unless Mina asks for a change.
3. **Plan before you code.** Never jump straight to implementation. Propose
   a plan, wait for explicit approval, then implement only what was approved.
   No silent extra changes "while you're in there."

If you (Claude Code) are ever unsure whether something requires approval,
default to asking. Asking too much is never the failure mode here —
unapproved changes are.

---

## Tech Stack

React 18 + Vite. No TypeScript unless explicitly requested later.
Plain per-component CSS files (not Tailwind, not styled-components) — keep
styling readable and explicit.
three.js through @react-three/fiber and @react-three/drei, for the skill
orbs only, in its own lazy-loaded chunk.
One serverless function, `api/chat.js`, proxies the chat to Google Gemini.
Deploys to Vercel (auto-detects Vite, runs `npm run build`, serves `/dist`).
Custom domain: MinaAbdel-Masih.com.
Tests: Vitest + Testing Library in `tests/`, Playwright in `e2e/`.
Ask before adding any npm dependency.

---

## Git and Deploying

- **A push to `main` publishes to the live site in about a minute.** There
  is no staging gate, and the repo is PUBLIC.
- Do all work on a branch (the retro redesign lives on
  `redesign/retro-v2`). Commit each approved piece with a clear message and
  push only that branch. Vercel builds a preview for it.
- Never push to `main`, never merge, never force-push, never rebase `main`,
  and never open a pull request unless Mina asks for it at that moment.
- `git add` specific paths only. Never `git add -A` or `git add .`.
- Run the Pre-Push Checklist below before every push.

---

## Features That MUST Be Preserved

These exist today and must still work after any change:

- Fixed nav: CRT logo and MINA.EXE wordmark, section links with scroll-spy,
  hamburger menu on narrow screens, and the scoreboard row under it
- Hero: name, intro, four stat cards, Resume / GitHub / LinkedIn buttons,
  and the "Building / Learning / Last updated" line
- Quote box under the hero
- Projects: four featured cards and six side quests; each opens the project
  detail window, and opening one counts on the scoreboard
- Scoreboard and the 10/10 achievement banner (with Reset)
- Skills: nine 3D orbs on wide screens, flat pills on phones, under reduced
  motion and while the 3D loads; "Also used" and "Certifications" lines
- About: portrait, bio, experience, academics, honors, desk setup
- Contact: direct links (email, LinkedIn, GitHub, resume) and the contact
  form wired to a Google Apps Script endpoint (Google Sheets backend)
- Patch notes above the footer
- Footer: CONTINUE?, section links, back-to-top
- Chat (ASK_MINA.EXE): quick-question buttons answered locally, typed
  questions answered by Gemini with a silent local fallback, and terminal
  commands (`help`, `ls`, `cd`, `pwd`, `cat`, `open`, `whoami`, `clear`)
- Easter eggs: the secret terminal (`sudo` in the chat, or five quick clicks
  on the logo) and the Civic drive-by (`1342`, `1-3-4-2` or `vroom`)
- Guestbook: built, and hidden until `VITE_GUESTBOOK_URL` is set (see
  `scripts/guestbook.gs` for the deploy steps)
- Link previews and search: the tags, JSON-LD and `<noscript>` fallback in
  `index.html`, `public/og.png`, `robots.txt`, `sitemap.xml`, the favicons

Do not remove or break any of the above without Mina explicitly asking.

**Never break:** the contact form's endpoint and submit logic
(`src/lib/contact.js`), the path `public/images/Minas_Resume.pdf`, any
external link, `vercel.json`, or `api/`.

---

## Content Rules

- Content lives in `src/data/` (see File Organization). Components never
  hard-code a fact, a link or a project. Change the data file and the page,
  the chat's quick answers, its offline answers and the AI's instructions
  all follow.
- The resume is the starting point for skills, projects and experience;
  Mina's own corrections override it. Where the resume PDF and the site
  disagree, ask.
- Do not invent companies, awards, certifications, numbers or experience.
- Avoid generic phrases ("passionate about," "hardworking," "love
  technology") — write something specific instead.
- Project descriptions say plainly what the project does, in one or two
  sentences. A recruiter can open the detail window or the code for more.
- Keep descriptions accurate. "Rooted" was a hackathon project built with
  AI assistance and must not be overstated in technical depth.
- Academics are "B.S. Computer Science, Business minor". Never print "AI
  Concentration" or "Math Minor".
- GitHub links: real URLs only. Private coursework is marked `locked` and
  shows "Source available on request". Never invent a link.
- No emojis in the interface.

---

## Design System

The site looks like a green-phosphor terminal crossed with an old console
game. All of it comes from `src/tokens.css`; use the tokens, never a raw
colour or font.

**Colour**

| Token | Value | Used for |
|---|---|---|
| `--bg` | `#0a0d0b` | page background |
| `--surface` | `#0f1611` | raised panels: cards, nav, section bands |
| `--inset` | `#16241a` | wells, placeholders, pressed states |
| `--green` | `#8df5a6` | headings, links, primary borders |
| `--text` | `#d4eedb` | body copy |
| `--muted` | `#8db89a` | secondary copy, captions |
| `--amber` | `#f5d36b` | stats, achievements, the focus ring |
| `--amber-border` | `#5a4c1e` | borders around amber elements |
| `--border-dim` | `#23422c` | decorative borders and pixel shadows |
| `--border-mid` | `#416f4e` | borders that must be seen: form fields |

**Type** (Google Fonts, loaded in `index.html`; metric-matched fallbacks in
`tokens.css` stop the text jumping when they arrive)

- `--font-display` VT323: the name, card titles, the quote
- `--font-ui` Silkscreen: nav, labels, buttons, section titles
- `--font-body` IBM Plex Mono: everything meant to be read; never below
  15px

**Shape and motion**

- Square corners, 3px borders, hard pixel shadows (`--shadow-pixel`). No
  gradients, no glow, no blur.
- Section headings: the plain word big (PROJECTS, SKILLS, ABOUT), the game
  name small above it (LEVEL SELECT, INVENTORY, PLAYER PROFILE).
- Motion is stepped and short (`--ease`). Anything that moves or blinks is
  switched off under `prefers-reduced-motion`.
- Shared classes are in `src/App.css`: `.section-band`, `.section-inner`,
  `.eyebrow`, `.section-title`, `.btn` (`.btn-primary`, `.btn-outline`),
  `.tag`, `.info-line`, `.visually-hidden`.
- Pixel art (the logo, small icons, the Civic) is written as rows of text
  and drawn as SVG rectangles by `src/lib/pixels.js`.

Accessibility is part of the design: visible focus rings, real headings and
labels, dialogs that return focus, 24px minimum targets, and no information
carried by colour alone.

---

## Required Workflow (applies to every change)

1. **Propose.** Explain what you're about to plan/change, referencing
   which files and sections are involved.
2. **Wait.** Do not write implementation code until Mina responds with
   explicit approval (e.g. "approved," "go ahead," "yes start").
3. **Implement only what was approved.** If you notice something else
   worth fixing along the way, flag it as a suggestion — do not fix it
   inline without asking.
4. **Summarize.** After implementing, list exactly what changed, what
   still needs attention, and any new TODOs.

If a single change would touch many unrelated files or sections, stop and
ask whether to split it into smaller pieces instead.

---

## Subagent Workflow

Three subagents live in `.claude/agents/`: `researcher`, `qa-engineer` and
`code-reviewer`.

1. Send anything that needs outside information to `researcher` first.
2. For each block: `qa-engineer` writes failing tests, you implement, then `qa-engineer` hardens. Don't start the next block until it returns PASS.
3. Before every commit or Vercel deploy, send the diff to `code-reviewer`. Fix every Critical and High finding, then run `qa-engineer` and `code-reviewer` again until the verdict is APPROVE.
4. Give each subagent only the file paths, spec and diff it needs.

---

## Security Reminders

- Never expose API keys or credentials in frontend code or in git. The only
  secret is `GEMINI_API_KEY`: it lives in Vercel and in the gitignored
  `.env.local`, and is read only by `api/chat.js`. Do not repeat a secret
  value in a response — report the variable name and a count.
- Anything prefixed `VITE_` is public by design (it is built into the
  page). `VITE_GUESTBOOK_URL` and the contact form's Apps Script URL are
  public form endpoints, not keys.
- `api/chat.js` is a public endpoint. Its limits are load-bearing: rate
  limits (`src/lib/rateLimit.js`), size caps, and the prompt-injection
  guards (`src/lib/promptGuard.js`, rule 7 in `src/lib/systemPrompt.js`).
- Text from a visitor or from the AI is only ever rendered as text. Never
  use `dangerouslySetInnerHTML` or `innerHTML`.
- `vercel.json` sends an enforced Content-Security-Policy. A new outside
  host (a font, an image, an API) must be added there or the browser will
  block it; `tests/site/vercelHeaders.test.js` pins the policy.
- Every new-tab link keeps `rel="noopener noreferrer"` (use
  `ExternalLink.jsx`).
- Nothing with personal data may enter `public/` or git: no transcript, no
  student ID, no phone number.

---

## Pre-Push Checklist

Run every step below before asking to push. Report the actual results,
not "looks fine". If any step fails, stop and fix it first.

**1. Preview locally.**
`npm run dev` → review at http://localhost:5173. The dev server also
mounts `api/chat.js`, so the chat works locally with the key from
`.env.local`. Wait for Mina to confirm it looks right.

**2. Run the tests.**
`npm test` (unit, about 40 seconds) and `npm run test:e2e` (real browser).

**3. Verify asset paths.**
`npm run check:assets` — must report all references resolving. This
catches the case-sensitivity trap: Windows resolves
`/images/portfolio.png` to `Portfolio.png`, Vercel's Linux filesystem
does not. Invisible locally, a 404 in production.

**4. Build.**
`npm run build` — must succeed. Note the bundle sizes; the lazy
`SkillsCanvas` chunk must stay code-split out of the main bundle.

**5. Scan for secrets.**
Read the values in `.env.local` and confirm each appears **0 times** in
`dist/` and **0 times** in any git-tracked file. Confirm `.env.local` is
still gitignored. Never print a secret value in the response — report
only the variable name and the count.

**6. Check any new image assets.**
Textures in `public/tech/` must be **square** with **real alpha**
(corner alpha = 0). Supplied logos routinely arrive with an opaque white
or checkerboard background baked in, which renders as a solid tile on
the 3D orb. Key it out and re-square before wiring it up, and confirm
the fix by re-measuring — don't trust the source file.

**7. Review the working tree.**
`git status --untracked-files=all`. Confirm ONLY the intended files
appear. Nothing with personal data may enter `public/`.

**8. Stage explicitly.**
`git add <specific paths>`. Never `git add -A` or `git add .`.

**9. Summarize before pushing.**
List every file, what changed in it, and what goes live. Wait for a yes.

**10. Verify after pushing.**
Fetch the deployed URLs and confirm the change is actually being served
(HTTP 200, expected content). A green deploy is not proof the right
bytes shipped.

---

## Response Format

For every response in this project, structure it as:

**What I found / What I'm proposing**
**Files/sections involved**
**Waiting on your approval for:** (be explicit about what needs a yes)
**Code** (only after approval, only for the approved scope)
**Next step**

---

## File Organization

One component = one `.jsx` + one matching `.css` file, same name, same
folder. Logic that is not about drawing lives in `src/lib/`; content lives
in `src/data/`.

```
api/chat.js               the chat's serverless function (Gemini proxy)
index.html                meta tags, link previews, fonts, <noscript>
vercel.json               security headers
public/                   favicons, og.png, robots.txt, sitemap.xml, 404.html,
                          images/ (portrait, resume PDF), tech/ (orb logos)
scripts/                  check-assets, make-favicons, make-og-image,
                          guestbook.gs (Apps Script, deployed by Mina)
src/
  main.jsx  App.jsx  App.css  tokens.css
  components/
    Nav  Logo  ScoreHud  Footer  PixelIcon  ExternalLink
    ErrorBoundary  CrashScreen
    Hero  QuoteBox
    ProjectsSection  QuestCard  SideQuest  ProjectModal  Achievement
    SkillsSection  SkillIcon  canvas/SkillsCanvas  canvas/Ball
    AboutSection  ContactForm  ContactLinks
    Guestbook  GuestbookEntries  PatchNotes
    ChatWidget  ChatWindow  ChatLine
    SecretTerminal  CivicDriveBy
  data/
    bio.js          name, school, contact links, work history, notes
    hero.js         the hero's intro and stat cards
    about.js        the About section: bio, jobs, honors, interests
    now.js          "Building / Learning / Last updated"
    setup.js        the desk setup
    quote.js        the quote under the hero
    projects.js     every project (featured and side quests)
    skills.js       the nine skills, "also used", certifications
    faq.js          the chat's quick questions and their answers
    changelog.js    patch notes
    nav.js          section links (nav and footer)
    chatLimits.js   guestbookLimits.js   limits shared with the server side
  lib/
    progress.js     which projects have been opened (the scoreboard)
    secrets.js      the easter eggs' state
    chatUi.js  useChatSession.js  assistant.js  localAnswers.js   the chat
    commands.js  terminal.js  secretCommands.js   terminal commands
    systemPrompt.js  promptGuard.js  rateLimit.js   used by api/chat.js only
    contact.js      the contact form's submit (do not change)
    guestbook.js    reads and signs the guestbook
    pixels.js       pixel art to SVG rectangles
    useMediaQuery.js  useNearViewport.js  usePageInert.js
    usePrefersReducedMotion.js
tests/                    mirrors src/: components/, data/, lib/, api/,
                          site/, scripts/, fixtures/
e2e/                      Playwright
```

Every `.jsx` and `.js` file starts with a short comment block: what it
renders or does, what props or arguments it takes, and what it is
responsible for. Do not put unrelated logic in a component file — if a
component grows past ~150 lines, suggest splitting it (and ask before doing
so).

---

## Common Updates

- **A new project:** add it to `src/data/projects.js`. For a featured
  project's picture, save `public/images/projects/<id>.webp` and set its
  `screenshot` field.
- **"Building / Learning":** `src/data/now.js` (and its `updated` month).
- **A new skill orb:** `src/data/skills.js`, a square transparent PNG in
  `public/tech/`, and a glyph in `SkillIcon.jsx` for the flat version.
- **A new resume:** replace `public/images/Minas_Resume.pdf`, same name.
- **A new version line:** `src/data/changelog.js`.
- **The link-preview picture:** `node scripts/make-og-image.mjs` after the
  hero changes (see the top of that file).
- **The guestbook:** deploy `scripts/guestbook.gs` following its header,
  then set `VITE_GUESTBOOK_URL` in Vercel.

---

## History

The site was first built as plain HTML, rebuilt in React + Vite (v1.0), and
redesigned in December 2026 as the retro terminal site described here
(v2.0): scoreboard and achievement, project detail windows, the 3D skill
orbs, the Gemini chat with terminal commands, easter eggs, patch notes,
guestbook, and a security pass on the chat endpoint and headers.

## Reminder

Do not finish a large change in one response, and do not skip the planning
step. Treat this as a back-and-forth collaboration, not a one-shot
generation task.
