export interface CodeIssue {
  from: number
  to: number
  message: string
}

const KEYWORDS: Record<string, string[]> = {
  javascript: ['async', 'await', 'class', 'const', 'else', 'export', 'false', 'for', 'function', 'if', 'import', 'let', 'new', 'null', 'return', 'this', 'throw', 'true', 'try', 'var', 'while', 'console', 'console.log', 'Promise', 'JSON'],
  typescript: ['async', 'await', 'class', 'const', 'else', 'export', 'false', 'for', 'function', 'if', 'import', 'interface', 'let', 'new', 'null', 'return', 'this', 'throw', 'true', 'type', 'try', 'var', 'while', 'console', 'console.log', 'Promise', 'JSON'],
  java: ['boolean', 'break', 'class', 'else', 'false', 'for', 'if', 'import', 'int', 'interface', 'new', 'null', 'package', 'private', 'public', 'return', 'static', 'String', 'this', 'true', 'void', 'while', 'System', 'System.out.println'],
  cpp: ['bool', 'class', 'const', 'else', 'false', 'for', 'if', 'include', 'int', 'namespace', 'new', 'nullptr', 'private', 'public', 'return', 'std', 'string', 'true', 'using', 'vector', 'void', 'while', 'cout', 'cin', 'main'],
  csharp: ['async', 'await', 'bool', 'class', 'else', 'false', 'for', 'if', 'int', 'interface', 'namespace', 'new', 'null', 'private', 'public', 'return', 'static', 'string', 'this', 'true', 'using', 'var', 'void', 'while', 'Console', 'Console.WriteLine'],
  python: ['and', 'as', 'class', 'def', 'elif', 'else', 'False', 'for', 'from', 'if', 'import', 'in', 'is', 'lambda', 'None', 'not', 'or', 'pass', 'print', 'raise', 'return', 'self', 'True', 'try', 'while', 'with', 'yield'],
  go: ['break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'for', 'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type', 'var', 'append', 'cap', 'close', 'copy', 'delete', 'len', 'make', 'new', 'panic', 'print', 'println', 'recover'],
  rust: ['as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while', 'Some', 'None', 'Ok', 'Err', 'Vec', 'String', 'Option', 'Result'],
}

export function normalizeCodeLanguage(language: string | null | undefined): string {
  const normalized = language?.toLowerCase().replace(/^\./, '') ?? ''
  if (normalized === 'js' || normalized === 'jsx') return 'javascript'
  if (normalized === 'ts' || normalized === 'tsx') return 'typescript'
  if (normalized === 'py') return 'python'
  if (normalized === 'c' || normalized === 'c++' || normalized === 'cc' || normalized === 'h') return 'cpp'
  if (normalized === 'cs' || normalized === 'c#') return 'csharp'
  if (normalized === 'rs') return 'rust'
  return normalized
}

export function codeCompletions(language: string): string[] {
  return KEYWORDS[normalizeCodeLanguage(language)] ?? []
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

    if (char === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      if (end < 0) {
        issues.push({ from: i, to: Math.min(i + 2, source.length), message: 'Unclosed block comment' })
        break
      }
      i = end + 1
      continue
    }
    if (kind === 'python' && char === '#') {
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (char === '"' || char === "'" || (char === '`' && (kind === 'javascript' || kind === 'typescript'))) {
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
    issues.push({ from: opener.at, to: opener.at + 1, message: `Missing closing '${opener.value === '(' ? ')' : opener.value === '[' ? ']' : '}'}'` })
  }
  return issues
}

/** Guess a useful editor mode when a code block is left on "auto". */
export function detectCodeLanguage(source: string): string {
  const text = source.trim()
  if (!text) return 'javascript'
  if (/^\s*package\s+\w+/m.test(text) || /\bfunc\s+(?:\([^)]*\)\s*)?\w+\s*\(/.test(text) || /\b(?:fmt\.Println|go\s+func)\b/.test(text)) return 'go'
  if (/^\s*(?:use\s+[\w:]+|fn\s+main\s*\(|pub\s+(?:fn|struct|enum)|let\s+mut\s+)/m.test(text) || /\b(?:println!|eprintln!|impl\s+\w+|trait\s+\w+)\b/.test(text)) return 'rust'
  if (/^\s*(from\s+\w+\s+import|import\s+\w+|def\s+\w+\s*\(|class\s+\w+\s*[:(]|print\s*\()/m.test(text) || /\bself\s*\./.test(text)) return 'python'
  if (/#include\s*[<"]|std::|\b(cout|cin)\s*<</.test(text)) return 'cpp'
  if (/\b(public|private|protected)\s+static\s+void\s+main\s*\(/.test(text) || /System\.out\.println/.test(text)) return 'java'
  if (/\b(using\s+System;|namespace\s+\w+|Console\.WriteLine|public\s+class\s+\w+\s*\{)/.test(text)) return 'csharp'
  if (/\b(interface|type)\s+\w+\s*(=|\{)|:\s*(string|number|boolean)(\[\])?\b/.test(text)) return 'typescript'
  return 'javascript'
}
