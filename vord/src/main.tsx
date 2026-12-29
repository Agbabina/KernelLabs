import '@excalidraw/excalidraw/index.css'
import './fonts.css'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@xyflow/react/dist/style.css'
import 'katex/dist/katex.min.css'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)
