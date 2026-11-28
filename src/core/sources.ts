// The generated files behind one page or overlay, for the panel's code view. Pure.

const pascal = (s: string) => s.replace(/(^|[-_])(\w)/g, (_, __, c: string) => c.toUpperCase())

// Nuxt's auto-import name of a component file: app/components/sections/HomeHero.vue -> SectionsHomeHero.
export function componentName(path: string): string | null {
  const m = /^app\/components\/(.+)\.vue$/.exec(path)
  return m ? m[1].split('/').map(pascal).join('') : null
}

// The file itself, then the components and composables it uses (and theirs), then the layout if it has one.
export function sourcesOf(files: Record<string, string>, file: string): string[] {
  const byName = new Map<string, string>()
  for (const path of Object.keys(files)) {
    const name = componentName(path)
    if (name) byName.set(name, path)
    const composable = /^app\/composables\/(use\w+)\.ts$/.exec(path)
    if (composable) byName.set(composable[1], path)
  }
  const out: string[] = []
  const visit = (path: string) => {
    if (out.includes(path) || files[path] === undefined) return
    out.push(path)
    const code = files[path]
    for (const [, name] of code.matchAll(/<([A-Z][A-Za-z0-9]*)/g)) {
      const dep = byName.get(name)
      if (dep) visit(dep)
    }
    for (const [, name] of code.matchAll(/\b(use[A-Z]\w*)\s*[(<]/g)) {
      const dep = byName.get(name)
      if (dep) visit(dep)
    }
  }
  visit(file)
  if (file.startsWith('app/pages/') && !/layout:\s*false/.test(files[file] ?? '') && files['app/layouts/default.vue'] !== undefined)
    visit('app/layouts/default.vue')
  return out
}
