/*
  main.jsx — entry point. Mounts <App /> into #root, then loads the icon
  styles (see icons.js for why they are loaded separately).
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

// After the first render, so the icon styles never hold up first paint.
import('./icons.js')
