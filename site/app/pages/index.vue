<script setup lang="ts">
import { ArrowRight, Download, Github, Layers } from 'lucide-vue-next'
import { ArtAssets, ArtField, ArtPrototype, ArtRoutes, ArtTerminal, ArtTokens, ArtWarnings, ArtWidths } from '#components'

const FEATURES = [
  { title: 'Every frame becomes a page, with its own route.', tone: 'sky', art: ArtRoutes },
  { title: 'Prototype links, hovers and overlays keep working.', tone: 'white', art: ArtPrototype },
  { title: 'Three widths become one responsive page.', tone: 'grey', art: ArtWidths },
  { title: 'Name a layer input:email and get a real form field.', tone: 'navy', art: ArtField },
] as const

const ZIP = [
  { title: 'A Nuxt project that runs right away.', tone: 'white', art: ArtTerminal },
  { title: 'Colors and type land in @theme tokens.', tone: 'sky', art: ArtTokens },
  { title: 'Fonts and images ship inside the zip.', tone: 'grey', art: ArtAssets },
  { title: 'A warnings file says what was approximated.', tone: 'navy', art: ArtWarnings },
] as const
</script>

<template>
  <HomeHero />

  <HomeStatement first="From Figma frames" before="to" after="real sites" scene="--scene-1">
    <template #tile><StatementTile :tilt="6" /></template>
    <UiButton to="#export" :trailing-icon="ArrowRight">See how it works</UiButton>
  </HomeStatement>

  <HomeCardRail id="export" topic="Export" :icon="Layers" label="What the export does" class="scroll-mt-32">
    <HomeFeatureCard v-for="(card, i) in FEATURES" :key="card.title" :title="card.title" :tone="card.tone" :index="i">
      <component :is="card.art" />
    </HomeFeatureCard>
  </HomeCardRail>

  <HomeStatement first="Code a developer" before="would" after="keep" scene="--scene-2">
    <template #tile><StatementTile kind="code" :tilt="-5" /></template>
    <UiButton to="/docs" :trailing-icon="ArrowRight">Read the docs</UiButton>
  </HomeStatement>

  <HomeCardRail topic="Inside the zip" :icon="Layers" label="What is inside the zip">
    <HomeFeatureCard v-for="(card, i) in ZIP" :key="card.title" :title="card.title" :tone="card.tone" :index="i">
      <component :is="card.art" />
    </HomeFeatureCard>
  </HomeCardRail>

  <HomeStatement first="Ready when" before="your" after="design is." scene="--scene-3" dark>
    <template #tile><StatementTile tone="ice-300" :tilt="-4" /></template>
    <div class="mt-[29px] flex gap-3">
      <UiButton to="/sign-in" variant="brand" size="lg" :icon="Download">Install for Figma</UiButton>
      <UiButton to="https://github.com/DenysHrytsai/Frameport" variant="surface" size="lg" :icon="Github">Source on GitHub</UiButton>
    </div>
    <p class="scene-caption text-sm text-ice-800">Free · MIT · Runs in Figma on your computer</p>
  </HomeStatement>
</template>
