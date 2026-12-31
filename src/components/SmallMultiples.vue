<script setup>
import { computed } from 'vue'
import { interpolateBlues } from 'd3'
import { guideLayout, LABELS } from '../guide.js'
import { tone } from '../partitions.js'
import ScoreMatrix from './ScoreMatrix.vue'

const props = defineProps({
  stage: Object, groups: Array, mode: Number, tools: Array, metric: String, track: String,
})
const emit = defineEmits(['track', 'metric'])
function selectCell(id, metric) {
  emit('metric', metric)
  emit('track', id)
}
const layout = computed(() => {
  if (props.mode !== 2) return guideLayout([])
  // 這裡必須用原始張量的索引，不能以裁切後的欄號查分群。
  return guideLayout(props.groups.map(n => n.idx[2].map(i => props.stage.metricKeys[i])))
})
const order = computed(() => layout.value.order.filter(m => props.stage.metrics.includes(m)))
const selected = computed(() => new Set(props.tools.filter(Boolean)))
function color(value) { return interpolateBlues(.14 + .81 * value) }
function groupTone(m) {
  if (props.mode !== 2) return 'transparent'
  const n = props.groups.find(g => g.idx[2].includes(props.stage.metricKeys.indexOf(m)))
  return n ? tone(n) : 'transparent'
}
</script>

<template>
  <section>
    <p class="minor">每列一個版本，每欄一首歌。藍色越深，這項分數在全體中越高。細框標出選曲。點格子會一起選取歌曲和評分。</p>
    <p class="minor" v-if="layout.paired">上排對照兩個問題，同色邊線標出電腦分在一起的兩項評分。</p>
    <div class="tiles">
      <div v-for="m in order" :key="m" class="tile" :style="{ '--tone': groupTone(m) }">
        <button :aria-pressed="m === metric" @click="emit('metric', m)">{{ LABELS[m] }} <small>{{ m }}</small></button>
        <ScoreMatrix :stage="stage" :metric="m" :track="track" :color="color" :selected="selected"
          :tools="tools" @select-track="selectCell($event, m)" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.tiles { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; margin:10px 0; }
.tile { min-width:0; border-left:3px solid var(--tone); padding:4px 6px 10px 0; }
.tile:only-child { grid-column:1 / -1; }
.tile button { font-weight:600; font-size:.84rem; margin-bottom:9px; padding:3px 6px; }
.tile button[aria-pressed=true] { background:var(--tint); border-color:var(--accent); }
.tile small { color: var(--text-secondary); }
</style>
