/*
  ExternalLink — a link that opens in a new tab, done the same way
  everywhere: the tab cannot reach back into this page (rel="noopener
  noreferrer"), and screen readers are told " (opens in a new tab)" after the
  link's own text. That note is not shown on screen.

  Props:
    href       where the link goes
    className  optional, for button-style links ("btn btn-primary")
    children   the link's visible content

  Used by Hero, ContactLinks, Achievement and CrashScreen. (ProjectModal's links share one
  hidden note through aria-describedby instead, because there are several in
  a row.) No stylesheet of its own.
*/
function ExternalLink({ href, className, children }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  )
}

export default ExternalLink
