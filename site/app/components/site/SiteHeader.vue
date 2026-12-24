<!-- The menu on top of every page and, after signing in, the account photo in the right corner. It
     takes no room in the page, and the page stays clickable between and beside them.
     Only the narrowest phones have no room for the photo next to a centered menu: there it moves left. -->
<script setup lang="ts">
const { loggedIn } = useUserSession()
</script>

<template>
  <header class="pointer-events-none fixed inset-x-0 top-5 z-50 flex items-center justify-center" :class="{ 'max-[350px]:justify-start max-[350px]:pl-3': loggedIn }">
    <SiteNav class="pointer-events-auto" />
    <div v-if="loggedIn" class="pointer-events-auto absolute right-10 max-[560px]:right-3"><AccountMenu /></div>
  </header>
</template>
