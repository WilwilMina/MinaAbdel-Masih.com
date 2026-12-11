/*
  App — the page, top to bottom. The nav links follow the same order as the
  sections inside <main>. The achievement banner and the project detail
  window are mounted once here, because anything on the page can trigger them.
*/
import Nav from './components/Nav.jsx'
import Achievement from './components/Achievement.jsx'
import Hero from './components/Hero.jsx'
import QuoteBox from './components/QuoteBox.jsx'
import ProjectsSection from './components/ProjectsSection.jsx'
import SkillsSection from './components/SkillsSection.jsx'
import AboutSection from './components/AboutSection.jsx'
import ContactForm from './components/ContactForm.jsx'
import Footer from './components/Footer.jsx'
import ChatWidget from './components/ChatWidget.jsx'
import ProjectModal from './components/ProjectModal.jsx'

function App() {
  return (
    <>
      <Nav />
      <Achievement />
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
      <ProjectModal />
    </>
  )
}

export default App
