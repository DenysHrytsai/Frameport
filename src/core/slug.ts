// Layer names -> URL slugs. Cyrillic follows the official Ukrainian romanization
// (KMU 2010), with a few Russian letters added so mixed text doesn't vanish.

const LETTERS: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
  ё: 'io',
  ы: 'y',
  э: 'e',
  ъ: '',
}

// At the start of a word these letters are romanized differently.
const WORD_START: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' }

const APOSTROPHES = new Set(["'", '’', 'ʼ'])

// Latin (with accents) + Cyrillic. Avoids \p{L}, which older JS engines (Figma's sandbox) may lack.
const LETTER = /[a-zÀ-ɏЀ-ӿ]/i

export function transliterate(text: string): string {
  const chars = [...text.toLowerCase()]
  let out = ''
  chars.forEach((c, i) => {
    const prev = chars[i - 1] ?? ''
    if (APOSTROPHES.has(c)) return
    const wordStart = !LETTER.test(prev) && !APOSTROPHES.has(prev)
    if (c === 'г' && prev === 'з')
      out += 'gh' // "зг" -> "zgh"
    else if (wordStart && c in WORD_START) out += WORD_START[c]
    else out += LETTERS[c] ?? c
  })
  return out
}

// Component name: "Menu — Відкрите" -> "MenuVidkryte". Never starts with a digit.
export function pascal(text: string, fallback = 'Component'): string {
  const name = slugify(text)
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
  if (!name) return fallback
  return /^[0-9]/.test(name) ? `${fallback}${name}` : name
}

// Returns '' when nothing usable is left; callers pick a fallback.
export function slugify(text: string): string {
  return transliterate(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics: "café" -> "cafe"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
