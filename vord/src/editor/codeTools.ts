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
}

export function normalizeCodeLanguage(language: string | null | undefined): string {
  const normalized = language?.toLowerCase() ?? ''
  if (normalized === 'js' || normalized === 'jsx') return 'javascript'
  if (normalized === 'ts' || normalized === 'tsx') return 'typescript'
  if (normalized === 'py') return 'python'
  if (normalized === 'c' || normalized === 'c++' || normalized === 'cc' || normalized === 'h') return 'cpp'
  if (normalized === 'cs' || normalized === 'c#') return 'csharp'
  if (['sh', 'bash', 'zsh'].includes(normalized)) return 'shell'
  if (normalized === 'c' || normalized === 'c++') return 'cpp'
  if (normalized === 'cs' || normalized === 'c#') return 'csharp'
  return normalized
}

/** A guess for blocks left on "auto"; empty means plain text. */
export function detectCodeLanguage(source: string): string {
  const text = source.trim()
  if (/^(\$\s*)?git\s+[a-z]/m.test(text) || /^(diff --git |@@ -\d)/m.test(text)) return 'git'
  if (/^(select\s[\s\S]*?\bfrom\b|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|(create|alter|drop)\s+(table|view|index)\b)/i.test(text)) return 'sql'
  if (/^<(!doctype|html|div|body)\b/i.test(text)) return 'html'
  if (/^\s*(def\s+\w+\(|from\s+\w+\s+import\b|print\()/m.test(text)) return 'python'
  if (/#include\s*[<"]/.test(text)) return 'cpp'
  if (/\b(const|let|function)\s+\w+|=>/.test(text)) return 'javascript'
  return ''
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
