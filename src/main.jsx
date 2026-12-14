/*
  main.jsx — entry point. Mounts <App /> into #root. App.css brings in the
  global styles and, through tokens.css, the colours and fonts.
  The whole page sits inside one ErrorBoundary: if something outside the
  smaller boundaries in App.jsx ever fails to render, the visitor gets
  <CrashScreen /> (the name and the contact links) instead of a blank page.
*/
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import CrashScreen from './components/CrashScreen.jsx'
import './App.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary fallback={<CrashScreen />}>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
