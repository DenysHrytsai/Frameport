// Debug tool: serializes the selection (and page context) to plain JSON so we can
// design the IR on real Figma data. Not part of the export pipeline.

// Properties we care about for code generation. Missing ones are skipped per node type.
const KEYS = [
  // geometry
  'x',
  'y',
  'width',
  'height',
  'rotation',
  'visible',
  'opacity',
  'blendMode',
  'isMask',
  'clipsContent',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'constraints',
  // auto layout (container)
  'layoutMode',
  'layoutWrap',
  'primaryAxisAlignItems',
  'counterAxisAlignItems',
  'counterAxisAlignContent',
  'itemSpacing',
  'counterAxisSpacing',
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'paddingBottom',
  'itemReverseZIndex',
  'strokesIncludedInLayout',
  'gridRowCount',
  'gridColumnCount',
  'gridRowGap',
  'gridColumnGap',
  // auto layout (child)
  'layoutSizingHorizontal',
  'layoutSizingVertical',
  'layoutAlign',
  'layoutGrow',
  'layoutPositioning',
  'gridRowSpan',
  'gridColumnSpan',
  'gridRowAnchorIndex',
  'gridColumnAnchorIndex',
  'gridChildHorizontalAlign',
  'gridChildVerticalAlign',
  // style
  'fills',
  'strokes',
  'strokeWeight',
  'strokeAlign',
  'strokeTopWeight',
  'strokeRightWeight',
  'strokeBottomWeight',
  'strokeLeftWeight',
  'dashPattern',
  'cornerRadius',
  'topLeftRadius',
  'topRightRadius',
  'bottomLeftRadius',
  'bottomRightRadius',
  'effects',
  'fillStyleId',
  'strokeStyleId',
  'effectStyleId',
  'textStyleId',
  'boundVariables',
  // text
  'characters',
  'fontName',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlignHorizontal',
  'textAlignVertical',
  'textAutoResize',
  'textCase',
  'textDecoration',
  'paragraphSpacing',
  'textTruncation',
  'maxLines',
  'hyperlink',
  // components
  'componentProperties',
  'componentPropertyDefinitions',
  'variantProperties',
  // prototype
  'reactions',
  'overflowDirection',
] as const

const TEXT_SEGMENT_FIELDS = [
  'fontName',
  'fontSize',
  'fontWeight',
  'fills',
  'lineHeight',
  'letterSpacing',
  'textDecoration',
  'textCase',
  'hyperlink',
] as const

// figma.mixed is a Symbol and would silently disappear in JSON.stringify.
function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value, (_, v) => (v === figma.mixed ? '__MIXED__' : v)))
}

async function dumpNode(node: SceneNode): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = { id: node.id, name: node.name, type: node.type }
  const props = node as unknown as Record<string, unknown>

  for (const key of KEYS) {
    if (!(key in node)) continue
    try {
      const value = props[key]
      if (value !== undefined) out[key] = value === figma.mixed ? '__MIXED__' : plain(value)
    } catch (e) {
      // Some getters throw (e.g. componentPropertyDefinitions on a variant inside a set).
      out[key] = `__ERROR__: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  // Grid track sizes are objects with getters, so JSON.stringify would drop their fields.
  if ('gridRowSizes' in node && node.layoutMode === 'GRID') {
    out.gridRowSizes = node.gridRowSizes.map((t) => ({ type: t.type, value: t.value }))
    out.gridColumnSizes = node.gridColumnSizes.map((t) => ({ type: t.type, value: t.value }))
  }

  if (node.type === 'TEXT' && Object.values(out).includes('__MIXED__')) {
    out.segments = plain(node.getStyledTextSegments([...TEXT_SEGMENT_FIELDS]))
  }

  if (node.type === 'INSTANCE') {
    const main = await node.getMainComponentAsync()
    out.mainComponent = main && {
      id: main.id,
      name: main.name,
      componentSet: main.parent?.type === 'COMPONENT_SET' ? main.parent.name : null,
    }
  }

  if ('children' in node) {
    out.children = await Promise.all(node.children.map(dumpNode))
  }

  return out
}

export async function dumpSelection(): Promise<string> {
  const page = figma.currentPage
  const selection = page.selection
  if (selection.length === 0) throw new Error('Select at least one layer to dump.')

  const result = {
    page: {
      name: page.name,
      flowStartingPoints: page.flowStartingPoints,
      topLevel: page.children.map((n) => ({
        id: n.id,
        name: n.name,
        type: n.type,
        width: 'width' in n ? n.width : null,
        height: 'height' in n ? n.height : null,
      })),
    },
    selection: await Promise.all(selection.map(dumpNode)),
  }
  return JSON.stringify(result, null, 2)
}
