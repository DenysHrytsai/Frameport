# Run the project

Unzip the export and open a terminal in its folder:

```
npm install
npm run dev
```

The site opens at `http://localhost:3000` and reloads as you edit the code.

## Build for production

```
npm run build
npm run preview      ← the built site, locally
```

The output in `.output/` runs on any Node host; `npm run generate` makes a static site instead,
for hosts like Netlify, Vercel or GitHub Pages.

## Checking the code

```
npm run typecheck
npm run lint         ← ESLint
npm run format       ← Prettier, Tailwind classes in their usual order
```

The generated code passes the first two with no errors. What comes next (data, forms, a backend) is
yours: the project is a plain Nuxt 4 app with TypeScript and Tailwind v4.
