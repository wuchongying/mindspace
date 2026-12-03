<script setup lang="ts">
/**
 * A small, swappable visual slot for the welcome area.
 *
 * Today it renders a few flat geometric shapes. When the product wants more
 * personality later (illustration, mascot, sticker, Lottie, confetti…), just
 * pass content into the default slot — WelcomeSection and the dashboard do not
 * need to change. `animated` can turn the floating motion on/off.
 */
withDefaults(
  defineProps<{
    day?: string
    month?: string
    weekday?: string
    animated?: boolean
  }>(),
  { day: '', month: '', weekday: '', animated: true },
)
</script>

<template>
  <div class="hero-visual" :class="{ 'is-animated': animated }">
    <slot>
      <div class="hero-visual__art" aria-hidden="true">
        <span class="shape shape--sun"></span>
        <span class="shape shape--card"><i></i><i></i><i></i></span>
        <span class="shape shape--tile"></span>
        <span class="shape shape--pill"></span>
        <span class="shape shape--dot"></span>
        <span class="shape shape--ring"></span>
        <span class="shape shape--star"></span>
      </div>
    </slot>

    <div class="hero-visual__foot">
      <div>
        <div class="eyebrow hero-visual__label">TODAY</div>
        <div class="hero-visual__date">{{ day }} <span>/ {{ month }}</span></div>
      </div>
      <span class="hero-visual__chip">{{ weekday }}</span>
    </div>
  </div>
</template>

<style scoped>
.hero-visual {
  position: relative;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 236px;
  padding: 20px;
  border-radius: var(--r-lg);
  background: var(--brand-soft);
  overflow: hidden;
}

.hero-visual__art {
  position: relative;
  flex: 1;
  min-height: 132px;
}

.shape {
  position: absolute;
  display: block;
  --rot: 0deg;
  transform: rotate(var(--rot));
}

.shape--sun {
  top: 0;
  right: 8px;
  width: 78px;
  height: 78px;
  border-radius: 50%;
  background: var(--fun-yellow);
  box-shadow: inset -10px -10px 0 rgba(226, 161, 43, 0.18);
  animation-delay: 0s;
}

.shape--card {
  left: 8px;
  top: 40px;
  width: 106px;
  height: 76px;
  border-radius: 14px;
  background: var(--surface);
  box-shadow: 0 12px 24px rgba(35, 72, 160, 0.13);
  --rot: -9deg;
  padding: 14px 13px;
  animation-delay: 0.5s;
}
.shape--card i {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: var(--brand-tint);
  margin-bottom: 9px;
}
.shape--card i:first-child {
  width: 62%;
  height: 8px;
  background: var(--brand);
}
.shape--card i:nth-child(2) {
  width: 88%;
}
.shape--card i:last-child {
  width: 48%;
  margin-bottom: 0;
}

.shape--tile {
  left: 6px;
  top: 2px;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--brand);
  --rot: 14deg;
  animation-delay: 1s;
}

.shape--pill {
  left: 44px;
  top: 8px;
  width: 44px;
  height: 13px;
  border-radius: 999px;
  background: var(--fun-lilac);
  --rot: -12deg;
  animation-delay: 1.5s;
}

.shape--dot {
  right: 30px;
  bottom: 10px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: var(--mint);
  animation-delay: 2s;
}

.shape--ring {
  right: 96px;
  bottom: 24px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 4px solid var(--sky);
  animation-delay: 2.4s;
}

.shape--star {
  right: 12px;
  bottom: 12px;
  width: 22px;
  height: 22px;
  background: var(--coral);
  clip-path: polygon(50% 0%, 60% 38%, 100% 50%, 60% 62%, 50% 100%, 40% 62%, 0% 50%, 40% 38%);
  animation-delay: 0.8s;
}

/* Longhand keeps each shape's own animation-delay intact */
.is-animated .shape {
  animation-name: bob;
  animation-duration: var(--fun-float-duration);
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}

@keyframes bob {
  0%,
  100% {
    transform: translateY(0) rotate(var(--rot));
  }
  50% {
    transform: translateY(-7px) rotate(var(--rot));
  }
}

.hero-visual__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  position: relative;
  z-index: 1;
}
.hero-visual__label {
  color: var(--brand);
}
.hero-visual__date {
  margin-top: 4px;
  font-family: var(--font-latin);
  font-size: 27px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.04em;
  color: var(--ink);
}
.hero-visual__date span {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--ink-2);
}
.hero-visual__chip {
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--surface);
  color: var(--brand);
  font-family: var(--font-latin);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  white-space: nowrap;
}

@media (max-width: 860px) {
  .hero-visual {
    min-height: 168px;
  }
  .hero-visual__art {
    min-height: 92px;
  }
  .shape--sun {
    width: 60px;
    height: 60px;
  }
  .shape--card {
    top: 22px;
    width: 96px;
    height: 66px;
    padding: 12px;
  }
  .hero-visual__date {
    font-size: 23px;
  }
}
</style>
