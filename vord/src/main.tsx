import { ReviewGate } from './ui/ReviewGate'
import { Tour } from './ui/Tour'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/caveat'
import '@excalidraw/excalidraw/index.css'
import './fonts.css'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@xyflow/react/dist/style.css'
import 'katex/dist/katex.min.css'
import './styles.css'
import './flowly.css'
import './styles-editor.css'
import './landing/landing.css'
import './mobile.css'
import { MathAssist } from './MathAssist'
import { registerOffline } from './offline'

registerOffline()

createRoot(document.getElementById('root')!).render(
  <>
    <><App /><Tour /><ReviewGate /></>
    <MathAssist />
  </>
)