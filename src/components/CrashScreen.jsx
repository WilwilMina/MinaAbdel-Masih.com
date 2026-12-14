/*
  CrashScreen — what the visitor sees if the page itself fails to render
  (main.jsx shows it through the outermost ErrorBoundary). It repeats the
  <noscript> block in index.html: the name, one line of explanation, and the
  ways to reach Mina, all read from data/bio.js, plus a reload link.
  No props. It must stay simple: it only imports data and ExternalLink, so
  whatever broke the page cannot break this too.
*/
import ExternalLink from './ExternalLink.jsx'
import { bio } from '../data/bio.js'
import './CrashScreen.css'

function CrashScreen() {
  return (
    <main className="crash">
      <p className="eyebrow">SYSTEM ERROR</p>
      <h1 className="crash-name">{bio.name}</h1>
      <p>Something on this page failed to load. You can reload it, or reach Mina directly:</p>
      <ul className="crash-links">
        <li><a href={`mailto:${bio.email}`}>{bio.email}</a></li>
        <li><ExternalLink href={bio.resume}>Resume (PDF)</ExternalLink></li>
        <li><ExternalLink href={bio.linkedin}>LinkedIn</ExternalLink></li>
        <li><ExternalLink href={bio.github}>GitHub</ExternalLink></li>
      </ul>
      <a className="btn btn-primary" href="/">Reload the page</a>
    </main>
  )
}

export default CrashScreen
