/*
  main.jsx — entry point. Mounts <App /> into #root. App.css brings in the
  global styles and, through tokens.css, the colours and fonts.
*/
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './App.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
