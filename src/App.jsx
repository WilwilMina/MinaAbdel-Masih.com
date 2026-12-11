/*
  App — the page, top to bottom. The nav links follow the same order as the
  sections inside <main>.
*/
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import QuoteBox from './components/QuoteBox.jsx'
import ProjectsSection from './components/ProjectsSection.jsx'
import SkillsSection from './components/SkillsSection.jsx'
import AboutSection from './components/AboutSection.jsx'
import ContactForm from './components/ContactForm.jsx'
import Footer from './components/Footer.jsx'
import ChatWidget from './components/ChatWidget.jsx'

function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <QuoteBox />
        <ProjectsSection />
        <SkillsSection />
        <AboutSection />
        <ContactForm />
      </main>
      <Footer />
      <ChatWidget />
    </>
  )
}

export default App
