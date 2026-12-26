// The docs menu: groups and the order the articles are read in. Each slug is a file in the repo's docs/.
export const DOCS_NAV = [
  {
    title: 'Getting started',
    items: [
      { slug: 'install', title: 'Install' },
      { slug: 'first-export', title: 'First export' },
      { slug: 'run-the-project', title: 'Run the project' },
      { slug: 'saved-projects', title: 'Saved projects' },
    ],
  },
  {
    title: 'Preparing a design',
    items: [
      { slug: 'frames-and-pages', title: 'Frames and pages' },
      { slug: 'responsive-pages', title: 'Responsive pages' },
      { slug: 'prototype', title: 'Prototype' },
      { slug: 'components', title: 'Components' },
      { slug: 'fonts-and-images', title: 'Fonts and images' },
    ],
  },
  {
    title: 'Reference',
    items: [
      { slug: 'notation', title: 'Layer notation' },
      { slug: 'issues', title: 'Issues' },
      { slug: 'not-supported', title: 'What is not supported' },
    ],
  },
]

export const DOCS_ORDER = DOCS_NAV.flatMap((group) => group.items.map((item) => ({ ...item, group: group.title })))
