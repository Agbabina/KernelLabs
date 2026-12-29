export interface CodeIssue {
  from: number
  to: number
  message: string
}

/** Every language a code block can be set to. `id` is what the note stores. */
export interface CodeLanguage {
  id: string
  label: string
  /** Also accepted when typed in a Markdown fence or picked from the list. */
  aliases?: string[]
  /** Offered by autocompletion inside the block. */
  keywords: string[]
}

const JS_KEYWORDS = ['async', 'await', 'break', 'class', 'const', 'continue', 'else', 'export', 'false', 'for', 'function', 'if', 'import', 'let', 'new', 'null', 'return', 'this', 'throw', 'true', 'try', 'var', 'while', 'yield', 'console', 'console.log', 'Promise', 'JSON']

export const CODE_LANGUAGES: CodeLanguage[] = [
  { id: 'javascript', label: 'JavaScript', aliases: ['js', 'jsx', 'node', 'mjs', 'cjs'], keywords: JS_KEYWORDS },
  { id: 'typescript', label: 'TypeScript', aliases: ['ts', 'tsx', 'mts'], keywords: [...JS_KEYWORDS, 'interface', 'type', 'enum', 'implements', 'readonly', 'string', 'number', 'boolean'] },
  { id: 'python', label: 'Python', aliases: ['py', 'python3', 'ipython'], keywords: ['and', 'as', 'assert', 'class', 'def', 'del', 'elif', 'else', 'False', 'for', 'from', 'if', 'import', 'in', 'is', 'lambda', 'None', 'not', 'or', 'pass', 'print', 'raise', 'return', 'self', 'True', 'try', 'while', 'with', 'yield'] },
  { id: 'java', label: 'Java', keywords: ['boolean', 'break', 'class', 'else', 'extends', 'false', 'for', 'if', 'implements', 'import', 'int', 'interface', 'new', 'null', 'package', 'private', 'public', 'return', 'static', 'String', 'this', 'true', 'void', 'while', 'System', 'System.out.println'] },
  { id: 'cpp', label: 'C++', aliases: ['c', 'c++', 'cc', 'h', 'hpp'], keywords: ['bool', 'break', 'class', 'const', 'continue', 'else', 'false', 'for', 'if', 'include', 'int', 'namespace', 'new', 'nullptr', 'private', 'public', 'return', 'std', 'string', 'true', 'using', 'vector', 'void', 'while', 'cout', 'cin', 'main'] },
  { id: 'csharp', label: 'C#', aliases: ['cs', 'c#'], keywords: ['async', 'await', 'bool', 'break', 'class', 'else', 'false', 'for', 'if', 'int', 'interface', 'namespace', 'new', 'null', 'private', 'public', 'return', 'static', 'string', 'this', 'true', 'using', 'var', 'void', 'while', 'Console', 'Console.WriteLine'] },
  { id: 'go', label: 'Go', aliases: ['golang'], keywords: ['break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'for', 'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type', 'var', 'append', 'cap', 'close', 'copy', 'delete', 'len', 'make', 'new', 'panic', 'print', 'println', 'recover'] },
  { id: 'rust', label: 'Rust', aliases: ['rs'], keywords: ['as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while', 'Some', 'None', 'Ok', 'Err', 'Vec', 'String', 'Option', 'Result'] },
  { id: 'r', label: 'R', keywords: ['function', 'if', 'else', 'for', 'while', 'in', 'library', 'return', 'TRUE', 'FALSE', 'NULL', 'NA', 'c', 'data.frame', 'ggplot'] },
  { id: 'ruby', label: 'Ruby', aliases: ['rb'], keywords: ['def', 'end', 'if', 'elsif', 'else', 'unless', 'while', 'do', 'begin', 'rescue', 'class', 'module', 'attr_accessor', 'puts', 'nil', 'true', 'false', 'lambda', 'yield', 'require'] },
  { id: 'kotlin', label: 'Kotlin', aliases: ['kt'], keywords: ['fun', 'val', 'var', 'if', 'else', 'when', 'for', 'while', 'class', 'object', 'interface', 'data', 'return', 'import', 'package', 'null', 'true', 'false', 'println'] },
  { id: 'swift', label: 'Swift', keywords: ['func', 'let', 'var', 'if', 'else', 'guard', 'for', 'while', 'class', 'struct', 'enum', 'protocol', 'return', 'import', 'nil', 'true', 'false', 'print'] },
  { id: 'sql', label: 'SQL', keywords: ['SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'JOIN', 'LEFT', 'INNER', 'ON', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'AS', 'AND', 'OR', 'NOT', 'NULL', 'COUNT', 'SUM', 'AVG'] },
  { id: 'shell', label: 'Shell', aliases: ['sh', 'bash', 'zsh', 'console'], keywords: ['echo', 'if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'do', 'done', 'case', 'esac', 'function', 'export', 'local', 'return', 'readonly'] },
  { id: 'html', label: 'HTML / XML', aliases: ['xml', 'xhtml', 'svg', 'vue'], keywords: [] },
  { id: 'css', label: 'CSS', aliases: ['scss', 'less'], keywords: ['color', 'background', 'margin', 'padding', 'display', 'position', 'flex', 'grid', 'font-size', 'width', 'height', 'border', 'transition', 'important'] },
  { id: 'json', label: 'JSON', aliases: ['jsonc'], keywords: ['true', 'false', 'null'] },
  { id: 'yaml', label: 'YAML', aliases: ['yml'], keywords: ['true', 'false', 'null', 'yes', 'no'] },
  { id: 'lua', label: 'Lua', keywords: ['local', 'function', 'end', 'if', 'then', 'else', 'elseif', 'for', 'while', 'do', 'return', 'nil', 'true', 'false', 'print'] },
  { id: 'haskell', label: 'Haskell', aliases: ['hs'], keywords: ['module', 'where', 'import', 'data', 'type', 'newtype', 'class', 'instance', 'deriving', 'let', 'in', 'do', 'case', 'of', 'otherwise', 'Just', 'Nothing', 'return'] },
  { id: 'julia', label: 'Julia', aliases: ['jl'], keywords: ['function', 'end', 'if', 'else', 'elseif', 'for', 'while', 'return', 'using', 'import', 'struct', 'mutable', 'begin', 'let', 'do', 'println', 'nothing', 'true', 'false'] },
  { id: 'latex', label: 'LaTeX', aliases: ['tex'], keywords: ['\\begin', '\\end', '\\section', '\\frac', '\\int', '\\sum', '\\textbf', '\\emph', '\\left', '\\right'] },
  { id: 'matlab', label: 'MATLAB', aliases: ['octave'], keywords: ['function', 'end', 'if', 'else', 'elseif', 'for', 'while', 'return', 'disp', 'fprintf', 'zeros', 'ones', 'length', 'size', 'plot'] },
]

const BY_ID = new Map(CODE_LANGUAGES.map((language) => [language.id, language]))
const ALIASES = new Map(CODE_LANGUAGES.flatMap((language) => (language.aliases ?? []).map((alias) => [alias, language.id] as const)))

export function normalizeCodeLanguage(language: string | null | undefined): string {
  const normalized = language?.toLowerCase().replace(/^\./, '') ?? ''
  return BY_ID.has(normalized) ? normalized : ALIASES.get(normalized) ?? normalized
}

export function codeCompletions(language: string): string[] {
  return BY_ID.get(normalizeCodeLanguage(language))?.keywords ?? []
}

export function findDelimiterIssues(source: string, language: string): CodeIssue[] {
  const kind = normalizeCodeLanguage(language)
  const issues: CodeIssue[] = []
  const stack: { value: string; at: number }[] = []
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
  let quote = ''
  let quoteStart = -1
  let quoteLength = 1
  let escaped = false
  const lineComment = ['python', 'r', 'ruby', 'shell', 'yaml'].includes(kind) ? '#' : ''
  const blockComment = ['javascript', 'typescript', 'java', 'cpp', 'csharp', 'go', 'rust', 'kotlin', 'swift'].includes(kind)
  const backtick = kind === 'javascript' || kind === 'typescript' || kind === 'shell'

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    const next = source[i + 1]

    if (quote) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (source.startsWith(quote.repeat(quoteLength), i)) {
        i += quoteLength - 1
        quote = ''
        quoteStart = -1
        quoteLength = 1
      }
      continue
    }

    if (blockComment && char === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (blockComment && char === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      if (end < 0) {
        issues.push({ from: i, to: Math.min(i + 2, source.length), message: 'Unclosed block comment' })
        break
      }
      i = end + 1
      continue
    }
    if (lineComment && char === '#') {
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (char === '"' || char === "'" || (char === '`' && backtick)) {
      quote = char
      quoteStart = i
      quoteLength = kind === 'python' && source.slice(i, i + 3) === char.repeat(3) ? 3 : 1
      if (quoteLength === 3) i += 2
      continue
    }
    if (char === '(' || char === '[' || char === '{') stack.push({ value: char, at: i })
    else if (char in pairs) {
      const opener = stack[stack.length - 1]
      if (!opener || opener.value !== pairs[char]) {
        issues.push({ from: i, to: i + 1, message: `Unexpected closing '${char}'` })
      } else {
        stack.pop()
      }
    }
  }

  if (quote) {
    issues.push({ from: quoteStart, to: source.length, message: 'Unclosed string literal' })
  }
  for (const opener of stack) {
    issues.push({ from: opener.at, to: opener.at + 1, message: `Missing closing '${opener.value === '(' ? ')' : opener.value === '[' ? ']' : '}'}`'` })
  }
  return issues
}

/** Guess a useful editor mode when a code block is left on "auto". */
export function detectCodeLanguage(source: string): string {
  const text = source.trim()
  if (!text) return 'javascript'
  if (/^\s*<!DOCTYPE html|<\/[a-z][\w-]*\s*>/i.test(text)) return 'html'
  if (/^\s*(?:SELECT\s[\s\S]+?\bFROM\b|INSERT\s+INTO\b|CREATE\s+TABLE\b)/im.test(text)) return 'sql'
  if (/^\s*package\s+\w+/m.test(text) || /\bfunc\s+(?:\([^)]*\)\s*)?\w+\s*\(/.test(text) || /\b(?:fmt\.Println|go\s+func)\b/.test(text)) return 'go'
  if (/^\s*(?:use\s+[\w:]+|fn\s+main\s*\(|pub\s+(?:fn|struct|enum)|let\s+mut\s+)/m.test(text) || /\b(?:println!|eprintln!|impl\s+\w+|trait\s+\w+)\b/.test(text)) return 'rust'
  if (/^\s*(from\s+\w+\s+import|import\s+\w+|def\s+\w+\s*\(|class\s+\w+\s*[:(]|print\s*\()/m.test(text) || /\bself\s*\./.test(text)) return 'python'
  if (/#include\s*[<"]|std::|\b(cout|cin)\s*<</.test(text)) return 'cpp'
  if (/\b(public|private|protected)\s+static\s+void\s+main\s*\(/.test(text) || /System\.out\.println/.test(text)) return 'java'
  if (/\b(using\s+System;|namespace\s+\w+|Console\.WriteLine|public\s+class\s+\w+\s*\{)/.test(text)) return 'csharp'
  if (/\b(interface|type)\s+\w+\s*(=|\{)|:\s*(string|number|boolean)(\[\])?\b/.test(text)) return 'typescript'
  return 'javascript'
}
