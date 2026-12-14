import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/main.css'
import './styles/glass.css'
import './styles/aero.css'
import './styles/dorfic.css'
import './styles/fullscreen.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
