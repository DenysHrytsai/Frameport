<!-- An example site, a made-up lamp shop: a still picture that is really a responsive page and answers
     to the size of its own box. Its colors are its own. -->
<script setup lang="ts">
import { ArrowRight, Menu, Search, ShoppingBag } from 'lucide-vue-next'

const LAMPS = [
  { name: 'morel', width: 757, height: 866 },
  { name: 'pebble', width: 614, height: 879 },
  { name: 'trio', width: 493, height: 900 },
  { name: 'stem', width: 290, height: 900 },
]
</script>

<template>
  <div class="site">
    <div class="room">
      <p class="brand"><span>Moon</span><span>let</span></p>
      <ul class="lamps" aria-hidden="true">
        <li v-for="{ name, width, height } in LAMPS" :key="name" :class="name">
          <img :src="`/home/lamp-${name}.webp`" :width="width" :height="height" alt="" draggable="false" />
          <img class="mirror" :src="`/home/lamp-${name}.webp`" :width="width" :height="height" alt="" draggable="false" />
        </li>
      </ul>
      <div class="bar">
        <svg class="mark" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" /><path d="M27 24.5A10 10 0 1 1 17.5 11a8 8 0 0 0 9.5 13.5z" /></svg>
        <div class="links"><b>Lamps</b><span>Rooms</span><span>Journal</span></div>
        <div class="tools">
          <span class="search"><Search :size="22" /><span>Search</span></span>
          <span class="bag"><ShoppingBag :size="22" /><i>2</i></span>
          <Menu :size="24" class="menu" />
        </div>
      </div>
      <span class="buy">Take one home<ArrowRight :size="22" /></span>
    </div>
  </div>
</template>

<style scoped>
.site {
  --ink: #1f1a3d;
  height: 100%;
  container-type: size;
  color: var(--ink);
  font-size: 16px;
  font-weight: 500;
}

/* The wall, lit from the middle, and a glossy floor. */
.room {
  --floor: 17cqh;
  --feet: 10cqh;
  --u: min(1cqh, 0.67cqw); /* the lamps and the name are measured in it, so a tall box does not cut them */
  position: relative;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  background: linear-gradient(#9d8fec, #b7abf5 60%) bottom / 100% var(--floor) no-repeat, radial-gradient(90cqw 80cqh at 50% 62%, #d6ceff, #b7abf5 60%, #a99bf0);
}

.brand {
  position: absolute;
  inset: auto 0.075em calc(var(--feet) + 31 * var(--u)) 0;
  z-index: -1;
  font-size: min(27.4cqw, 61cqh);
  font-weight: 600;
  letter-spacing: -0.075em;
  line-height: 0.72;
  text-align: center;
  white-space: nowrap;
}

.lamps {
  position: absolute;
  inset: auto 0 var(--feet);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3cqw;
  padding-right: 10cqw;
}

.lamps li {
  position: relative;
  flex: none;
  height: var(--tall);
}

.lamps img {
  position: relative;
  width: auto;
  max-width: none;
  height: 100%;
}

/* The light each lamp throws on the wall. */
.lamps li::before {
  content: "";
  position: absolute;
  inset: -22cqh -20cqh 0;
  background: radial-gradient(closest-side, rgb(255 236 200 / 0.5), rgb(255 214 170 / 0.17) 50%, transparent);
}

.lamps .mirror {
  position: absolute;
  top: calc(100% - 0.6cqh);
  left: 0;
  scale: 1 -1;
  opacity: 0.45;
  mask-image: linear-gradient(transparent 76%, #000);
}

.morel {
  --tall: calc(45 * var(--u));
}
.pebble {
  --tall: calc(42 * var(--u));
}
.trio {
  --tall: calc(58 * var(--u));
}
.stem {
  --tall: calc(51 * var(--u));
}

.bar {
  position: absolute;
  inset: 22px 24px auto;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
}

.mark {
  width: 42px;
  fill: var(--ink);
}

.mark path {
  fill: #ffe2b8;
}

.links,
.tools {
  display: flex;
  align-items: center;
  gap: 4px;
}

.links > *,
.search,
.bag {
  border-radius: 99px;
  padding: 10px 18px;
  font-weight: 500;
}

.links b {
  background: var(--ink);
  color: #f4f2fd;
}

.tools {
  justify-content: flex-end;
}

.search {
  display: flex;
  gap: 10px;
  min-width: 190px;
  background: rgb(255 255 255 / 0.45);
}

.bag {
  position: relative;
  padding: 10px 14px;
}

.bag i {
  position: absolute;
  top: 0;
  right: 2px;
  min-width: 20px;
  border-radius: 99px;
  background: var(--ink);
  color: #fff;
  font-size: 13px;
  font-style: normal;
  line-height: 20px;
  text-align: center;
}

.menu {
  display: none;
  margin: 0 10px 0 6px;
}

.buy {
  position: absolute;
  right: 24px;
  bottom: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-radius: 99px;
  background: var(--ink);
  color: #fff;
  padding: 16px 24px;
  font-size: 18px;
  white-space: nowrap;
}

/* No room beside the lamps: they step back and the button goes under them. */
@container (max-width: 1179px) {
  .room {
    --floor: 27cqh;
    --feet: 20cqh;
    --u: min(1cqh, 0.73cqw);
  }
  .brand {
    bottom: calc(var(--feet) + 28 * var(--u));
    font-size: min(27.4cqw, 44cqh);
  }
  .lamps {
    gap: 4cqw;
    padding-right: 0;
  }
  .buy {
    right: 50%;
    bottom: 3.4cqh;
    translate: 50%;
  }
}

/* Tablet: three lamps, the links fold into a menu. */
@container (max-width: 799px) {
  .room {
    --u: min(1cqh, 0.89cqw);
  }
  .brand {
    bottom: calc(var(--feet) + 37 * var(--u));
  }
  .stem,
  .links,
  .search span {
    display: none;
  }
  .bar {
    grid-template-columns: 1fr auto;
  }
  .search {
    min-width: 0;
    background: none;
    padding: 10px 12px;
  }
  .menu {
    display: block;
  }
}

/* Phone: the name on two lines, two lamps in front of it, the button from edge to edge. */
@container (max-width: 539px) {
  .room {
    --u: min(1cqh, 2cqw);
  }
  .brand {
    inset: auto 0 calc(var(--feet) + 25 * var(--u)) 14px;
    font-size: min(37.5cqw, 27cqh);
    line-height: 0.78;
    text-align: left;
  }
  .brand span {
    display: block;
  }
  .lamps {
    justify-content: flex-end;
    padding-right: 20px;
    gap: 5cqw;
  }
  .morel,
  .search {
    display: none;
  }
  .pebble {
    --tall: calc(30 * var(--u));
  }
  .trio {
    --tall: calc(47 * var(--u));
  }
  .buy {
    right: 14px;
    left: 14px;
    translate: none;
  }
}
</style>
