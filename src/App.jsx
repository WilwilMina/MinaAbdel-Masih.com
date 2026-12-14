/*
  App — the page, top to bottom. The nav links follow the same order as the
  sections inside <main>. The achievement banner and the project detail
  window are mounted once here, because anything on the page can trigger them.
  So are the two easter eggs: the secret terminal and the Civic drive-by.

  The extras (banner, chat, guestbook, patch notes, pop-up windows, easter
  eggs) each sit in their own ErrorBoundary with nothing as the fallback: if
  one of them ever fails to render it disappears, and the portfolio itself
  stays on screen. A failure anywhere else is caught in main.jsx.
*/
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Nav from './components/Nav.jsx'
import Achievement from './components/Achievement.jsx'
import Hero from './components/Hero.jsx'
import QuoteBox from './components/QuoteBox.jsx'
import ProjectsSection from './components/ProjectsSection.jsx'
import SkillsSection from './components/SkillsSection.jsx'
import AboutSection from './components/AboutSection.jsx'
import ContactForm from './components/ContactForm.jsx'
import Guestbook from './components/Guestbook.jsx'
import PatchNotes from './components/PatchNotes.jsx'
import Footer from './components/Footer.jsx'
import ChatWidget from './components/ChatWidget.jsx'
import ProjectModal from './components/ProjectModal.jsx'
import SecretTerminal from './components/SecretTerminal.jsx'
import CivicDriveBy from './components/CivicDriveBy.jsx'

function App() {
  return (
    <>
      {/* First thing a keyboard reaches: jumps past the nav. Hidden until
          it has focus. */}
      <a href="#main" className="skip-link">Skip to content</a>
      <Nav />
      <ErrorBoundary fallback={null}><Achievement /></ErrorBoundary>
      <main id="main">
        <Hero />
        <QuoteBox />
        <ProjectsSection />
        <SkillsSection />
        <AboutSection />
        <ContactForm />
        {/* Guestbook renders nothing until its address is set in Vercel. */}
        <ErrorBoundary fallback={null}><Guestbook /></ErrorBoundary>
        <ErrorBoundary fallback={null}><PatchNotes /></ErrorBoundary>
      </main>
      <Footer />
      <ErrorBoundary fallback={null}><ChatWidget /></ErrorBoundary>
      <ErrorBoundary fallback={null}><SecretTerminal /></ErrorBoundary>
      <ErrorBoundary fallback={null}><ProjectModal /></ErrorBoundary>
      <ErrorBoundary fallback={null}><CivicDriveBy /></ErrorBoundary>
    </>
  )
}

export default App
