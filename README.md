# MinaAbdel-Masih.com

The source for my portfolio: [minaabdel-masih.com](https://minaabdel-masih.com).

I'm Mina Abdel-Masih, a Computer Science student at NC State (Business minor, graduating May 2028). The site is a single page styled as a green-phosphor terminal crossed with an old console game. It lists my projects, skills and background, and it has a chat that answers questions about me.

## What is on the page

- **Projects.** Four featured projects and six smaller ones. Each opens a detail window, and a scoreboard in the header counts how many you have opened. Open all ten for an achievement.
- **Skills.** Nine 3D orbs you can spin on wide screens (three.js). Phones, reduced-motion settings and slow connections get flat labels instead.
- **Chat (`ASK_MINA.EXE`).** Quick-question buttons are answered from the site's own data. Typed questions go to Google Gemini through a small server function; if that is unavailable, the chat answers from local data instead of showing an error. It also takes terminal commands: `help`, `ls`, `cd`, `pwd`, `cat`, `open`, `whoami`, `clear`.
- **Contact.** Direct links and a form that writes to a Google Sheet through Google Apps Script.
- **Two easter eggs.** Not documented here.

## Built with

| Part | Tool |
|---|---|
| Interface | React 18, Vite 7, plain CSS (one stylesheet per component) |
| 3D skill orbs | three.js with @react-three/fiber and @react-three/drei, loaded only when the section is near |
| Chat backend | One Vercel serverless function, `api/chat.js`, calling the Gemini API |
| Contact form | Google Apps Script writing to Google Sheets |
| Tests | Vitest and Testing Library (unit), Playwright (browser) |
| Hosting | Vercel |

No TypeScript, no CSS framework, no state library. Shared state (the scoreboard, the chat, the easter eggs) lives in small modules read with `useSyncExternalStore`.

## Running it

Needs Node 24.

```bash
npm install
npm run dev        # http://localhost:5173
```

The chat's AI answers need a Gemini API key. Put it in a file named `.env.local` in the project root (this file is ignored by git):

```
GEMINI_API_KEY=your-key-here
```

Without a key everything still works; the chat answers from local data.

| Command | What it does |
|---|---|
| `npm run dev` | Development server, including the chat function |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the build with the same security headers as the live site |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests against the production build |
| `npm run check:assets` | Confirms every image and file path resolves, case-sensitively |

## How the code is organised

```
api/chat.js      the chat's server function
src/components/  one .jsx and one .css per component
src/data/        all content: projects, skills, bio, FAQ, patch notes
src/lib/         logic that is not about drawing: chat, terminal, stores, hooks
src/tokens.css   every colour, font and shared measurement
tests/           unit tests, mirroring src/
e2e/             browser tests
public/          images, favicons, the resume, robots.txt, sitemap.xml
```

Content is kept apart from components. Adding a project means editing `src/data/projects.js`; the page, the chat's answers and the AI's instructions all read from that file.

## Things I cared about

- **The chat endpoint is public, so it is limited.** Per-visitor and overall rate limits, request size caps, same-site checks, and guards against prompt injection: visitor text is cleaned and fenced before it reaches the model, and a reply that quotes the model's instructions is discarded. The API key never reaches the browser.
- **Security headers.** An enforced Content-Security-Policy and related headers are set in `vercel.json`, and the browser tests run under the same policy.
- **Accessibility.** Keyboard access throughout, visible focus rings, real headings and labels, dialogs that return focus, reduced-motion support, and automated accessibility checks in the tests.
- **Speed.** The 3D code is a separate chunk that phones never download. Fonts have size-matched fallbacks so text does not jump when they load.
- **Honest fallbacks.** No 3D support, no JavaScript, a failed AI call or a broken widget each degrade to something usable.

## A note on AI

I designed and built this site, and I used AI tools (Claude Code) to move faster, review my work and write tests. `claude.md` holds the rules I gave it for working in this repository.

## Contact

The contact form on the site is the best way to reach me. I'm looking for Summer 2027 software engineering internships.

- LinkedIn: [mina-abdel-masih](https://www.linkedin.com/in/mina-abdel-masih-93a443217)
- GitHub: [WilwilMina](https://github.com/WilwilMina)
