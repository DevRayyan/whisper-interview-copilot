export interface Block {
  type: 'text' | 'code'
  content: string
  lang?: string
}

/** Splits an answer into plain paragraphs and fenced code blocks. An unfinished fence (still streaming) counts as code. */
export function splitBlocks(text: string): Block[] {
  const blocks: Block[] = []
  const parts = text.split('```')
  parts.forEach((part, i) => {
    if (i % 2 === 0) {
      const t = part.replace(/^\n+|\s+$/g, '')
      if (t) blocks.push({ type: 'text', content: t })
    } else {
      const nl = part.indexOf('\n')
      const first = nl === -1 ? part : part.slice(0, nl)
      const hasLang = nl !== -1 && /^[\w+#.-]{0,20}$/.test(first.trim())
      const code = (hasLang ? part.slice(nl + 1) : part).replace(/\s+$/, '')
      blocks.push({ type: 'code', content: code, lang: hasLang && first.trim() ? first.trim() : undefined })
    }
  })
  return blocks
}

/** Puts a new piece of transcript after what we already heard, with one space between them. */
export function joinHeard(heard: string, piece: string): string {
  const p = piece.trim()
  if (!p) return heard
  return heard.trim() ? `${heard.trim()} ${p}` : p
}

const PHANTOM = /^(thank you|thanks|thanks for watching|thank you for watching|you|bye|okay|ok|\.+)[.!\s]*$/i

/** False for an empty transcript or the filler words a speech model invents when it only hears noise. */
export function isRealSpeech(text: string): boolean {
  const t = text.trim()
  return t.length > 2 && !PHANTOM.test(t)
}

/** Two-letter language code for the speech model, or undefined to let it detect the language. */
export function speechLanguage(language: string): string | undefined {
  const map: Record<string, string> = { English: 'en', Urdu: 'ur', Hindi: 'hi', Arabic: 'ar', Spanish: 'es', French: 'fr', German: 'de' }
  return map[language]
}

export const LANGUAGES = ['English', 'Urdu', 'Hindi', 'Arabic', 'Spanish', 'French', 'German']
