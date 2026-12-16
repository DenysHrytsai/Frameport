// Static files of the generated Nuxt 4 + Tailwind v4 project. Pure.

import { fontFile, fontSource } from '../fonts.ts'
import { fontToken, IMAGE_QUALITY, num } from './tailwind.ts'
import type { TextToken, ThemeColor } from './tokens.ts'

// A text style as Tailwind v4 theme variables: text-<name> sets size, line height, tracking, weight.
function textTheme(name: string, t: TextToken): string[] {
  const v = `--text-${name}`
  const lh =
    t.lineHeight === 'auto' ? 'normal' : t.lineHeight.unit === 'px' ? `${num(t.lineHeight.value)}px` : num(t.lineHeight.value / 100)
  const ls = t.letterSpacing.unit === 'px' ? `${num(t.letterSpacing.value)}px` : `${num(t.letterSpacing.value / 100)}em`
  return [
    `  ${v}: ${num(t.size)}px;`,
    `  ${v}--line-height: ${lh};`,
    ...(t.letterSpacing.value ? [`  ${v}--letter-spacing: ${ls};`] : []),
    ...(t.weight ? [`  ${v}--font-weight: ${t.weight};`] : []),
  ]
}

const PAGE_PADDING = (
  [
    ['px', 'padding-inline'],
    ['pl', 'padding-left'],
    ['pr', 'padding-right'],
  ] as const
).flatMap(([name, prop]) => [
  `@utility ${name}-page-* {`,
  `  ${prop}: max(calc(--value(integer) * 1px), calc((100% - --modifier(integer) * 1px) / 2 + --value(integer) * 1px));`,
  '}',
])

// Versions verified on npm (2026-11-17). Bump deliberately, then re-run the smoke build.
const VERSIONS = {
  nuxt: '^4.6.4',
  vue: '^3.5.45',
  'vue-router': '^5.5.1',
  tailwindcss: '^4.3.5',
  '@tailwindcss/vite': '^4.3.5',
  '@nuxt/image': '^2.2.1',
  '@nuxt/fonts': '^1.2.2',
  '@nuxt/eslint': '^1.17.0',
  eslint: '^10.16.0',
  'eslint-config-prettier': '^10.1.9',
  prettier: '^3.10.1',
  'prettier-plugin-tailwindcss': '^0.8.1',
  typescript: '^5.9.3', // vue-tsc needs the TypeScript 5 API
  'vue-tsc': '^3.3.14',
}
const { nuxt, vue, 'vue-router': vueRouter, '@nuxt/image': nuxtImage, '@nuxt/fonts': nuxtFonts, ...DEV_VERSIONS } = VERSIONS // the rest are dev tools

export interface FontUsage {
  family: string
  weights: Set<number>
  italicWeights: Set<number>
  layer?: { id: string; name: string } // first text layer using it, for warnings
  uses: number // text runs set in it
  symbols?: string // characters Google's subsets may leave out (arrows, math): loaded with text=
  subsets?: Set<string> // Google's character sets its texts need besides latin (fontSubsets)
}

// ponytail: the common scripts only; a letter of another set (cyrillic-ext) shows in a fallback font.
const SUBSETS: [string, RegExp][] = [
  ['latin-ext', /[\u0100-\u024f]/],
  ['cyrillic', /[\u0400-\u045f\u0490\u0491]/],
  ['greek', /[\u0370-\u03ff]/],
  ['vietnamese', /[\u1ea0-\u1ef9]/],
]
export const fontSubsets = (text: string) => SUBSETS.filter(([, re]) => re.test(text)).map(([s]) => s)

// ponytail: symbol blocks (U+2070-U+2DFF) asked for by text=, whether or not a subset has them;
// a character the font itself lacks still shows in a fallback font.
export const isSymbol = (ch: string) => ch.codePointAt(0)! >= 0x2070 && ch.codePointAt(0)! < 0x2e00

// The font most of the text is set in: the page's own (--font-sans), so texts need no class for it.
export const bodyFont = (fonts: FontUsage[]) => fonts.reduce<FontUsage | undefined>((a, f) => (!a || f.uses > a.uses ? f : a), undefined)

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`
// { rel: 'preconnect', href: '…' }: a flat object as code, the way Prettier writes it.
const jsObject = (o: Record<string, string>) =>
  `{ ${Object.entries(o)
    .map(([k, v]) => `${/^[a-z]\w*$/i.test(k) ? k : `'${k}'`}: '${v.replace(/'/g, "'")}'`)
    .join(', ')} }`

// One stylesheet per family: an unknown (non-Google) family then fails alone.
export function googleFontUrl(f: FontUsage): string {
  const family = f.family.trim().replace(/ /g, '+')
  const normal = [...f.weights].sort((a, b) => a - b)
  const italic = [...f.italicWeights].sort((a, b) => a - b)
  const axes = italic.length
    ? `ital,wght@${[...normal.map((w) => `0,${w}`), ...italic.map((w) => `1,${w}`)].join(';')}`
    : `wght@${normal.join(';')}`
  return `https://fonts.googleapis.com/css2?family=${family}:${axes}&display=swap`
}

// A Google font for @nuxt/fonts, which downloads it at build time and serves it with the site:
// no stylesheet from Google that holds the page back, no visitor's address sent to Google.
function fontFamily(f: FontUsage): string {
  const weights = [...new Set([...f.weights, ...f.italicWeights])].sort((a, b) => a - b)
  const styles = [...(f.weights.size ? ['normal'] : []), ...(f.italicWeights.size ? ['italic'] : [])]
  const subsets = ['latin', ...[...(f.subsets ?? [])].sort()]
  const list = (xs: string[]) => xs.map((x) => `'${x}'`).join(', ')
  return `{ name: '${f.family}', provider: 'google', weights: [${weights.join(', ')}], styles: [${list(styles)}], subsets: [${list(subsets)}] }`
}

// Every weight/style of a font that isn't on Google Fonts, as a file the project expects.
function fontFaces(f: FontUsage): { weight: number; italic: boolean; file: string }[] {
  const faces = (weights: Set<number>, italic: boolean) =>
    [...weights].sort((a, b) => a - b).map((weight) => ({ weight, italic, file: fontFile(f.family, weight, italic) }))
  return [...faces(f.weights, false), ...faces(f.italicWeights, true)]
}

const fontFaceCss = (f: FontUsage) =>
  fontFaces(f).flatMap(({ weight, italic, file }) => [
    '@font-face {',
    `  font-family: "${f.family}";`,
    `  src: url("${file}") format("woff2");`,
    `  font-weight: ${weight};`,
    `  font-style: ${italic ? 'italic' : 'normal'};`,
    '  font-display: swap;',
    '}',
    '',
  ])

function fontsReadme(fonts: FontUsage[]): string {
  return [
    '# Fonts',
    '',
    "These fonts aren't on Google Fonts, so they can't be linked. Put their files here (`.woff2`)",
    'with exactly these names; until then the browser shows a fallback font.',
    '',
    ...fonts.flatMap((f) => [
      `## ${f.family}`,
      '',
      ...fontFaces(f).map(
        ({ weight, italic, file }) => `- \`${file.slice('/fonts/'.length)}\` (weight ${weight}${italic ? ', italic' : ''})`,
      ),
      '',
    ]),
    'Fonts in another format (`.ttf`, `.otf`) can be converted to `.woff2`, or the `src` in',
    '`app/assets/css/main.css` changed to match. Check the font license allows use on the web.',
    '',
  ].join('\n')
}

// ponytail: the language guessed from the letters of the texts (uk, pl, other Cyrillic → ru, else en);
// a language setting in the panel when a design needs another.
export function guessLang(text: string): string {
  if (/[іїєґ]/i.test(text)) return 'uk'
  if (/[а-яё]/i.test(text)) return 'ru'
  if (/[ąćęłńśźż]/i.test(text)) return 'pl'
  return 'en'
}

// stickyTop: height of a header that stays on screen; anchor links stop below it.
// bgImages: resized background photos (/_ipx/…): nothing links to them, so they're prerendered by name.
// colors: named colors from Figma variables/styles, as [name, value] (--color-<name>).
// lang: the <html lang> (guessLang). pageTransitions: some page has the prototype's transition.
export function projectFiles(
  name: string,
  fonts: FontUsage[],
  stickyTop = 0,
  colors: ThemeColor[] = [],
  textStyles: [string, TextToken][] = [],
  eases: [string, string][] = [],
  bgImages: string[] = [],
  lang = 'en',
  pageTransitions = false,
): Record<string, string> {
  const body = bodyFont(fonts)
  const google = fonts.filter((f) => fontSource(f.family) === 'google')
  const local = fonts.filter((f) => fontSource(f.family) === 'files')
  // Symbols are in none of Google's subsets: a face for just those characters, from Google (text=).
  const fontLinks = google
    .filter((f) => f.symbols)
    .map((f) => ({ rel: 'stylesheet', href: `${googleFontUrl(f)}&text=${encodeURIComponent(f.symbols!)}` }))
  const head = fontLinks.length
    ? [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        ...fontLinks,
      ]
    : []

  return {
    'package.json': json({
      name,
      private: true,
      type: 'module',
      scripts: {
        dev: 'nuxt dev',
        build: 'nuxt build',
        generate: 'nuxt generate',
        preview: 'nuxt preview',
        postinstall: 'nuxt prepare',
        lint: 'eslint .',
        format: 'prettier --write .',
        typecheck: 'nuxt typecheck',
      },
      dependencies: {
        nuxt,
        vue,
        'vue-router': vueRouter,
        '@nuxt/image': nuxtImage,
        ...(google.length ? { '@nuxt/fonts': nuxtFonts } : {}),
      },
      devDependencies: DEV_VERSIONS,
    }),

    'nuxt.config.ts': [
      "import tailwindcss from '@tailwindcss/vite'",
      '',
      'export default defineNuxtConfig({',
      "  compatibilityDate: '2026-11-17',",
      '  devtools: { enabled: true },',
      `  modules: ['@nuxt/eslint', '@nuxt/image'${google.length ? ", '@nuxt/fonts'" : ''}],`,
      `  image: { quality: ${IMAGE_QUALITY} },`,
      ...(google.length ? ['  fonts: {', '    families: [', ...google.map((f) => `      ${fontFamily(f)},`), '    ],', '  },'] : []),
      "  css: ['~/assets/css/main.css'],",
      '  vite: { plugins: [tailwindcss()] },',
      // Built JS and CSS also as .br/.gz files, sent compressed to browsers that take them.
      '  nitro: {',
      '    compressPublicAssets: true,',
      ...(bgImages.length ? ['    prerender: {', '      routes: [', ...bgImages.map((u) => `        '${u}',`), '      ],', '    },'] : []),
      '  },',
      '  app: {',
      // Nuxt wraps a page in <Transition> only when it has one, and a freshly mounted <Transition>
      // doesn't play: every page gets one (without CSS: instant) so the pages' own can play.
      ...(pageTransitions ? ["    pageTransition: { name: 'page', mode: 'out-in' },"] : []),
      '    head: {',
      `      htmlAttrs: { lang: '${lang}' },`,
      ...(head.length ? ['      link: [', ...head.map((l) => `        ${jsObject(l)},`), '      ],'] : []),
      '    },',
      '  },',
      '})',
      '',
    ].join('\n'),

    // Formatting is Prettier's job: eslint-config-prettier turns off the rules that disagree with it.
    'eslint.config.mjs': [
      "import prettier from 'eslint-config-prettier/flat'",
      "import withNuxt from './.nuxt/eslint.config.mjs'",
      '',
      'export default withNuxt(prettier)',
      '',
    ].join('\n'),

    '.prettierrc.json': json({
      semi: false,
      singleQuote: true,
      printWidth: 120,
      plugins: ['prettier-plugin-tailwindcss'],
      tailwindStylesheet: './app/assets/css/main.css',
    }),

    'tsconfig.json': json({
      files: [],
      references: [
        { path: './.nuxt/tsconfig.app.json' },
        { path: './.nuxt/tsconfig.server.json' },
        { path: './.nuxt/tsconfig.shared.json' },
        { path: './.nuxt/tsconfig.node.json' },
      ],
    }),

    'app/assets/css/main.css': [
      '@import "tailwindcss";',
      '',
      '@theme {',
      ...(body ? [`  --font-sans: "${body.family}", sans-serif;`] : []),
      ...fonts.map((f) => `  --font-${fontToken(f.family)}: "${f.family}", sans-serif;`),
      ...colors.map(([n, v]) => `  --color-${n}: ${v};`),
      ...textStyles.flatMap(([n, t]) => textTheme(n, t)),
      ...eases.map(([n, v]) => `  --ease-${n}: ${v};`),
      '}',
      '',
      '/* Full-width sections: backgrounds reach the screen edges while the content keeps the',
      '   design width. px-page-24/1440: 24px at least, more to center a 1440px design. */',
      ...PAGE_PADDING,
      '',
      '/* A clickable block is a <button>: its text aligns as in the design, not centered */',
      '@layer base {',
      '  button {',
      '    text-align: inherit;',
      '  }',
      '}',
      '',
      ...(local.length ? ['/* Fonts not on Google Fonts: files in public/fonts/ */', ...local.flatMap(fontFaceCss)] : []),
      ...(['dark', 'light'] as const).flatMap((scheme) => {
        const vars = colors.filter((c) => c[2]?.scheme === scheme).map(([n, , o]) => `    --color-${n}: ${o!.value};`)
        return vars.length
          ? [
              `/* The design's ${scheme} mode (Figma variable modes), set by the prototype's "Set variable mode" buttons */`,
              `:root[data-scheme='${scheme}'] {`,
              ...vars.map((v) => v.slice(2)),
              '}',
              '',
            ]
          : []
      }),
      '/* "Scroll to" links from the prototype */',
      'html {',
      '  scroll-behavior: smooth;',
      ...(stickyTop ? [`  scroll-padding-top: ${stickyTop}px;`] : []),
      '}',
      '',
    ].join('\n'),

    '.gitignore': [
      'node_modules',
      '.nuxt',
      '.output',
      '.data',
      '.nitro',
      '.cache',
      'dist',
      '.env',
      '.env.*',
      '!.env.example',
      '*.log',
      '',
    ].join('\n'),

    'README.md': [
      `# ${name}`,
      '',
      'Generated by [Frameport](https://github.com/DenysHrytsai/Frameport) from a Figma design.',
      '',
      '```bash',
      'npm install',
      'npm run dev',
      '```',
      '',
      'Stack: Nuxt 4, TypeScript, Tailwind CSS v4.',
      '',
      '`npm run lint` (ESLint), `npm run typecheck`, `npm run format` (Prettier, Tailwind classes in their usual order).',
      '',
      '- `app/pages/` — one page per Figma frame (file-based routing)',
      '- `app/layouts/default.vue` — header and footer shared by the pages',
      '- `app/components/sections/` — the blocks of each page, one component per section',
      '- `app/components/ui/` — blocks repeated across the design (cards, list items), with props',
      '- `app/components/overlays/` — frames opened as overlays in the prototype (menus, modals)',
      '- `app/assets/css/main.css` — Tailwind entry and theme (fonts)',
      ...(google.length ? ['- `nuxt.config.ts` — Google fonts (`fonts`): downloaded at the first build and served with the site'] : []),
      '- `public/images/`, `public/icons/` — exported images and SVG icons (images are served through `@nuxt/image`: WebP, sized per breakpoint)',
      ...(local.length ? ['- `public/fonts/` — fonts not on Google Fonts: add their files, see its README'] : []),
      '',
    ].join('\n'),

    ...(local.length ? { 'public/fonts/README.md': fontsReadme(local) } : {}),
  }
}
