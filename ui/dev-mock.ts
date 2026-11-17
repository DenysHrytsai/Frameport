// Outside Figma (npm run ui:dev) nobody answers the UI's messages: play the plugin's part
// with sample data, so the panel can be designed in a normal browser. Not in the build.
import type { Issue } from '../src/core/lint.ts'
import type { CodeToUi, UiToCode } from '../src/core/messages.ts'

const reply = (msg: CodeToUi) => window.postMessage({ pluginMessage: msg }, '*')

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

function check() {
  setTimeout(() => {
    reply({ type: 'check', issues, summary: { pages: 9, overlays: 2 } })
    reply({
      type: 'selection',
      count: 1,
      layer: {
        id: '9',
        name: 'Action / ПІДТВЕРДИТИ',
        figmaType: 'INSTANCE',
        info: {
          becomes: 'Submit button',
          code: '<button type="submit">',
          rows: [
            ['Sends form', 'checkout'],
            ['On success', '/order-confirmation'],
          ],
        },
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
  const msg = e.data?.pluginMessage as UiToCode | undefined
  if (msg?.type === 'check') check()
  if (msg?.type === 'export') void exportProject()
})

check()
