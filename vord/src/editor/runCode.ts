import { transform } from 'sucrase'

export const RUNNABLE = new Set(['javascript', 'typescript', 'python', 'csharp'])

const JS_WORKER = `const out=[];const show=(v)=>typeof v==='string'?v:JSON.stringify(v)??String(v);
for(const k of ['log','info','warn','error'])console[k]=(...a)=>out.push(a.map(show).join(' '));
onmessage=async(e)=>{try{await new (Object.getPrototypeOf(async()=>{}).constructor)(e.data)()}catch(x){out.push(String(x))}postMessage(out.join('\\n'))}`

const PY_WORKER = `importScripts('https://cdn.jsdelivr.net/pyodide/v0.28.3/full/pyodide.js');
onmessage=async(e)=>{const out=[];try{const py=await loadPyodide();py.setStdout({batched:(s)=>out.push(s)});py.setStderr({batched:(s)=>out.push(s)});await py.runPythonAsync(e.data)}catch(x){out.push(String(x))}postMessage(out.join('\\n'))}`

// The frame has its own empty origin, so code in it cannot read the app's notes or storage.
const FRAME = `<script>onmessage=(e)=>{const w=new Worker(URL.createObjectURL(new Blob([e.data.script])));w.onmessage=(m)=>parent.postMessage(m.data,'*');w.onerror=(x)=>parent.postMessage(x.message||'Could not start the runner.','*');w.postMessage(e.data.code)}<\/script>`

function inWorker(script: string, code: string, timeout: number): Promise<string> {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.hidden = true
  return new Promise((resolve) => {
    const done = (text: string) => {
      clearTimeout(timer)
      window.removeEventListener('message', receive)
      frame.remove()
      resolve(text || '(no output)')
    }
    const receive = (e: MessageEvent) => { if (e.source === frame.contentWindow) done(String(e.data)) }
    const timer = setTimeout(() => done('Stopped: took too long.'), timeout)
    window.addEventListener('message', receive)
    frame.onload = () => frame.contentWindow?.postMessage({ script, code }, '*')
    frame.srcdoc = FRAME
    document.body.append(frame)
  })
}

/** C# is compiled by the public Wandbox service, so the code leaves the device. */
async function csharp(code: string): Promise<string> {
  const signal = AbortSignal.timeout(30000)
  const list: { name: string; language: string }[] = await (await fetch('https://wandbox.org/api/list.json', { signal })).json()
  const compiler = list.find((item) => item.language === 'C#')?.name
  if (!compiler) return 'No C# compiler is available right now.'
  const response = await fetch('https://wandbox.org/api/compile.json', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ compiler, code }),
  })
  if (!response.ok) return `C# service error ${response.status}`
  const result = await response.json()
  return [result.compiler_message, result.program_message].filter(Boolean).join('\n') || '(no output)'
}

export async function runCode(language: string, code: string): Promise<string> {
  try {
    if (language === 'python') return await inWorker(PY_WORKER, code, 60000)
    if (language === 'csharp') return await csharp(code)
    const js = language === 'typescript' ? transform(code, { transforms: ['typescript'] }).code : code
    return await inWorker(JS_WORKER, js, 5000)
  } catch (error) {
    return String(error)
  }
}

/** Safe tidy-up: shared indent, trailing spaces and runs of blank lines. */
export function cleanCode(code: string): string {
  const lines = code.split('\n').map((line) => line.trimEnd())
  const indents = lines.filter(Boolean).map((line) => line.match(/^[ \t]*/)![0].length)
  const shared = indents.length ? Math.min(...indents) : 0
  return lines.map((line) => line.slice(shared)).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '')
}
