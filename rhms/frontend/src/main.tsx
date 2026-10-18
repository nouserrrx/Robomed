import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// Enregistrement du Service Worker pour le Mode Terrain Hors-Ligne (PWA)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        console.log('[RoBomed RHMS] Service Worker enregistré avec succès:', reg.scope)
      })
      .catch((err) => {
        console.warn('[RoBomed RHMS] Échec enregistrement Service Worker:', err)
      })
  })
}
