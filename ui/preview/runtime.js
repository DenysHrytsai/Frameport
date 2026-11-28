// Runs inside the preview iframe, after Vue (global build) and the Tailwind browser build.
// A small stand-in for Nuxt: pages, the default layout, NuxtLink, useState and the other helpers
// the generated code uses. The project's own code (compile.ts) runs unchanged on top of it.
/* global Vue */
;(() => {
  const { createApp, h, ref, reactive, computed, watch, watchEffect, nextTick, Suspense, defineComponent } = Vue
  const post = (msg) => parent.postMessage({ fp: true, ...msg }, '*')
  let router = null

  function start({ payload, assets, path }) {
    // Figma's plugin frame has an opaque origin, where localStorage throws: keep it in memory instead.
    try {
      window.localStorage.getItem('')
    } catch {
      const data = new Map()
      const storage = {
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: (k) => data.delete(k),
        clear: () => data.clear(),
      }
      Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
    }

    // Images and icons: blob URLs instead of /images/…, everywhere the code mentions them.
    const urls = Object.entries(assets)
      .map(([file, data]) => [
        file.replace(/^public/, ''),
        URL.createObjectURL(new Blob([data], { type: file.endsWith('.svg') ? 'image/svg+xml' : 'image/png' })),
      ])
      .sort((a, b) => b[0].length - a[0].length)
    const local = (text) => urls.reduce((t, [from, to]) => t.split(from).join(to), text)

    const style = document.createElement('style')
    style.type = 'text/tailwindcss'
    style.textContent = local(payload.css)
    document.head.append(style)
    for (const href of payload.fonts) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.append(link)
    }

    // ---- router ----
    const parse = (to) => {
      const s = typeof to === 'string' ? to : `${to.path ?? route.path}${to.hash ?? ''}`
      const [p, hash = ''] = s.split('#')
      return { path: p || route.path, hash: hash ? `#${hash}` : '' }
    }
    const route = reactive({ path: '/', hash: '', fullPath: '/', query: {}, params: {} })
    const stack = []
    async function go(to, record = true) {
      const next = parse(to)
      const samePage = next.path === route.path
      if (record && !samePage) stack.push(route.fullPath)
      route.path = next.path
      route.hash = next.hash
      route.fullPath = next.path + next.hash
      post({ type: 'route', path: route.fullPath })
      await nextTick()
      if (next.hash) document.getElementById(next.hash.slice(1))?.scrollIntoView({ behavior: samePage ? 'smooth' : 'auto' })
      else if (!samePage) window.scrollTo(0, 0)
    }
    router = {
      push: (to) => go(to),
      replace: (to) => go(to, false),
      back: () => stack.length && go(stack.pop(), false),
      currentRoute: computed(() => route),
    }

    // ---- Nuxt helpers ----
    const states = new Map()
    const nuxt = {
      useState: (key, init) => {
        if (!states.has(key)) states.set(key, ref(init ? init() : undefined))
        return states.get(key)
      },
      useRoute: () => route,
      useRouter: () => router,
      navigateTo: (to) => router.push(to),
      useHead: (head) => {
        if (head?.title) document.title = head.title
      },
      definePageMeta: () => {},
      useRuntimeConfig: () => ({ public: { apiBase: '' } }),
      $fetch: (url, options = {}) => fetch((options.baseURL ?? '') + url, options).then((r) => r.json()),
      useAsyncData: async (_key, fn, options = {}) => {
        const data = ref(options.default ? options.default() : null)
        const error = ref(null)
        try {
          data.value = await fn()
        } catch (e) {
          error.value = e
        }
        return { data, error, pending: ref(false), refresh: async () => (data.value = await fn()) }
      },
    }
    const vueApi = { ref, reactive, computed, watch, watchEffect, nextTick, h }
    for (const name of ['onMounted', 'onBeforeUnmount', 'onUnmounted', 'shallowRef', 'toRef', 'toRefs', 'unref', 'readonly'])
      vueApi[name] = Vue[name]

    // ---- modules: app/**/*.ts and mocks/*.json, CommonJS ----
    const cache = {}
    const lazy =
      (path, name) =>
      (...args) =>
        load(path)[name](...args)
    const autos = { ...vueApi, ...nuxt }
    for (const [name, path] of Object.entries(payload.autoImports)) autos[name] = lazy(path, name)

    function resolve(spec, from) {
      let p = spec
      if (spec.startsWith('~~/')) p = spec.slice(3)
      else if (spec.startsWith('~/') || spec.startsWith('@/')) p = `app/${spec.slice(2)}`
      else if (spec.startsWith('.')) {
        const parts = from.split('/').slice(0, -1)
        for (const seg of spec.split('/')) {
          if (seg === '..') parts.pop()
          else if (seg !== '.') parts.push(seg)
        }
        p = parts.join('/')
      }
      return [p, `${p}.ts`, `${p}.js`, `${p}.json`, `${p}/index.ts`].find((c) => c in payload.modules)
    }
    // A module's own exports shadow the auto-imports of the same name.
    function run(code, path, extra = {}, module = { exports: {} }) {
      const scope = { ...autos, ...extra }
      for (const own of code.matchAll(/^\s*(?:async )?function (\w+)|^(?:const|let|var) (\w+)/gm)) delete scope[own[1] ?? own[2]]
      const names = Object.keys(scope)
      const require = (spec) => {
        const found = resolve(spec, path)
        if (!found) throw new Error(`Preview: cannot find "${spec}" from ${path}`)
        return load(found)
      }
      const result = new Function('require', 'exports', 'module', ...names, code)(
        require,
        module.exports,
        module,
        ...names.map((n) => scope[n]),
      )
      return { module, result }
    }
    function load(path) {
      if (cache[path]) return cache[path].exports
      const mod = payload.modules[path]
      const module = { exports: 'json' in mod ? JSON.parse(local(JSON.stringify(mod.json))) : {} }
      cache[path] = module // before running: modules that require each other get this one
      if (!('json' in mod)) run(local(mod.code), path, {}, module)
      return module.exports
    }

    // ---- components ----
    const defs = {}
    for (const [path, c] of Object.entries(payload.components)) {
      const body = `${local(c.code)}\nreturn { ${c.bindings.join(', ')} }`
      const wrapped = c.async ? `return (async () => {\n${body}\n})()` : body
      defs[path] = defineComponent({
        name: c.name,
        props: c.props,
        template: local(c.template),
        setup: (props) => run(wrapped, path, { props }).result,
      })
    }

    const NuxtLink = defineComponent({
      props: { to: [String, Object], target: String },
      setup(props, { slots }) {
        return () => {
          const href = typeof props.to === 'string' ? props.to : `${props.to?.path ?? ''}${props.to?.hash ?? ''}`
          const external = /^[a-z]+:/i.test(href)
          return h(
            'a',
            {
              href,
              target: external ? '_blank' : props.target,
              onClick: (e) => {
                if (external || e.defaultPrevented) return
                e.preventDefault()
                router.push(href)
              },
            },
            slots.default?.(),
          )
        }
      },
    })
    const page = computed(() => payload.pages[route.path])
    const NuxtPage = () =>
      h(Suspense, null, {
        default: () =>
          page.value
            ? h(defs[page.value.path], { key: route.path })
            : h('p', { style: 'padding:24px;font:14px sans-serif' }, `No page at ${route.path}`),
      })
    const NuxtLayout = (_, { slots }) =>
      payload.layout && page.value?.layout ? h(defs[payload.layout], null, { default: slots.default }) : slots.default?.()

    const root = payload.app ? defs[payload.app] : { render: () => h(NuxtLayout, null, { default: () => h(NuxtPage) }) }
    const app = createApp({ render: () => h(Suspense, null, { default: () => h(root) }) })
    app.config.errorHandler = (e) => post({ type: 'error', message: String(e?.message ?? e) })
    app.config.warnHandler = () => {}
    app.config.globalProperties.$router = router
    app.config.globalProperties.$route = route
    Object.assign(app.config.globalProperties, autos)
    app.component('NuxtLink', NuxtLink)
    app.component('NuxtPage', NuxtPage)
    app.component('NuxtLayout', NuxtLayout)
    app.component('ClientOnly', (_, { slots }) => slots.default?.())
    for (const [path, c] of Object.entries(payload.components)) if (path.startsWith('app/components/')) app.component(c.name, defs[path])
    // Plain links to pages (not NuxtLink) stay inside the preview too.
    document.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href^="/"]')
      if (!a || e.defaultPrevented) return
      e.preventDefault()
      router.push(a.getAttribute('href'))
    })
    go(path, false)
    app.mount('#app')
  }

  window.addEventListener('message', (e) => {
    if (e.source !== parent || !e.data?.fp) return
    try {
      if (e.data.type === 'load') start(e.data)
      if (e.data.type === 'go') router?.push(e.data.path)
    } catch (err) {
      post({ type: 'error', message: String(err?.message ?? err) })
    }
  })
  post({ type: 'ready' })
})()
