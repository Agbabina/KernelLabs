import './fonts.css'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@xyflow/react/dist/style.css'
import 'katex/dist/katex.min.css'
import './styles.css'
import './styles-editor.css'
import './landing/landing.css'

createRoot(document.getElementById('root')!).render(<App />)
