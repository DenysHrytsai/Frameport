// Outside Figma (npm run ui:dev) nobody answers the UI's messages: play the plugin's part
// with sample data, so the panel can be designed in a normal browser. Not in the build.

import { generateProject, pageFile, usedPages } from '../src/core/generate/index.ts'
import type { IRDocument } from '../src/core/ir.ts'
import type { Issue } from '../src/core/lint.ts'
import type { CodeToUi, PageView, ProjectView, UiToCode } from '../src/core/messages.ts'
import sample from '../test/fixtures/sample.ir.json'

const reply = (msg: CodeToUi) => window.postMessage({ pluginMessage: msg, fromMock: true }, '*')

const issues: Issue[] = [
  { nodeId: '1', nodeName: 'imput:email', message: 'Unknown tag "imput", did you mean "input"?', severity: 'error', group: 'Notation' },
  {
    nodeId: '2',
    nodeName: '02 / Hero — Music & artist',
    message: "No auto layout: 6 layers placed by hand won't adapt to other screens.",
    severity: 'warning',
    group: 'Layout',
  },
  {
    nodeId: '3',
    nodeName: 'GOLUBENKO / Mobile / Refined',
    message: 'Only a mobile design: no frame for other widths has the same page name, so this one is used for all.',
    severity: 'warning',
    group: 'Pages',
  },
  {
    nodeId: '4',
    nodeName: 'Frame 12',
    message: 'Default layer name: give it a meaningful one for readable code.',
    severity: 'hint',
    group: 'Naming',
  },
  {
    nodeId: '5',
    nodeName: 'Label',
    message: '#090909 and #080808 look the same (#090909 in 14 layers). Same color?',
    severity: 'hint',
    group: 'Colors',
  },
]

// The test fixture through the real generator, the way src/plugin/code.ts does it.
function project(): ProjectView {
  const doc = structuredClone(sample) as unknown as IRDocument
  doc.pages = usedPages(doc.pages)
  const { files } = generateProject(doc, {}, 'sample-shop')
  const pages = new Map<string, PageView>()
  for (const p of doc.pages) {
    const page = pages.get(p.route) ?? { route: p.route, file: pageFile(p.route), issues: p.route === '/shop' ? 2 : 0, frames: [] }
    page.frames.push({ id: p.id, name: p.name, title: p.title, breakpoint: p.breakpoint, width: p.root.width })
    pages.set(p.route, page)
  }
  const overlays = (doc.overlays ?? []).map((o) => ({
    id: o.id,
    name: o.name,
    frame: o.root.name,
    file: `app/components/overlays/${o.name}.vue`,
    issues: 0,
  }))
  return { name: 'sample-shop', pages: [...pages.values()], overlays, files }
}

function check() {
  setTimeout(() => {
    reply({ type: 'check', issues, project: project() })
    reply({
      type: 'selection',
      count: 1,
      layer: {
        id: '9',
        name: 'Action / ПІДТВЕРДИТИ',
        figmaType: 'INSTANCE',
        info: {
          becomes: 'Link',
          code: '<NuxtLink to="/order-confirmation">',
          rows: [['Goes to', '/order-confirmation']],
        },
        route: '/shop',
        file: 'app/pages/shop.vue',
        issues: [],
      },
    })
  }, 400)
}

async function exportProject() {
  for (let i = 0; i <= 20; i += 4) {
    reply({ type: 'progress', message: `Exporting images ${i}/20…` })
    await new Promise((r) => setTimeout(r, 250))
  }
  reply({ type: 'error', message: 'This is a preview: export runs only inside Figma.' })
}

window.addEventListener('message', (e: MessageEvent) => {
  if (e.data?.fromMock) return // our own replies
  const msg = e.data?.pluginMessage as UiToCode | undefined
  if (msg?.type === 'check') check()
  if (msg?.type === 'export') void exportProject()
  if (msg?.type === 'preview') setTimeout(() => reply({ type: 'preview', files: project().files, assets: {} }), 300)
})

// Signed out, as on a first run: the Sign in screen talks to the site on localhost:3000.
reply({ type: 'account', account: null })
check()
