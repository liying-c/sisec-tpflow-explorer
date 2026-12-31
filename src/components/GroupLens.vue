<script setup>
// 歌曲呈現兩項評分是否指向同一個方法，方法用一維點圖，評分用並排比較。
import { computed } from 'vue'
import { LABELS, guideLayout, leader, methodName } from '../guide.js'
import { METRIC_ORDER, PREFERENCES, tone } from '../partitions.js'

const props = defineProps({
  stage: Object, focus: Object, groups: Array, mode: Number, label: Function, scores: Object,
  tools: Array, song: Object, metric: String, otherMetric: String, ranks: Map,
})
const emit = defineEmits(['track', 'select', 'metric', 'otherMetric', 'tool'])
const canCompare = computed(() => props.tools.every(Boolean))
const paired = computed(() => canCompare.value && !!props.otherMetric)
const alternatives = computed(() => METRIC_ORDER.filter(m =>
  m !== props.metric && props.focus.idx[2].includes(props.stage.metrics.indexOf(m))))
const bySong = computed(() => props.groups.map(node => ({
  node, ...props.scores.winners(node.idx[1], props.tools, props.metric, props.otherMetric),
})))
const allSongs = computed(() => bySong.value.flatMap(g => g.songs))
const current = computed(() => allSongs.value.find(t => t.track_id === props.song.track_id))
const total = computed(() => allSongs.value.filter(t => t.changed !== null).length)
const changes = computed(() => allSongs.value.filter(t => t.changed).length)
const groupMetrics = computed(() => props.groups.map(n => n.idx[2].map(i => props.stage.metrics[i])))
const layout = computed(() => guideLayout(groupMetrics.value))
const metricCards = computed(() => {
  const order = layout.value.paired ? layout.value.order : groupMetrics.value.flatMap(group => METRIC_ORDER.filter(m => group.includes(m)))
  return order.map(metric => {
    const node = props.groups[groupMetrics.value.findIndex(group => group.includes(metric))]
    const { a, b } = props.scores.winners(node.idx[1], props.tools, metric)
    const winner = leader(...props.tools.map(s => props.scores.raw(s, props.song.track_id, metric)))
    return { metric, node, a, b, winner }
  })
})
const versions = computed(() => props.groups.map(node => ({
  node, items: node.idx[0].map(i => {
    const { system, category } = props.stage.systems[i]
    const { rank, total } = props.ranks.get(system)
    return { system, category, rank, position: rank ? (total - rank) / Math.max(1, total - 1) * 100 : null }
  }).filter(i => i.position !== null),
})))
const mark = winner => winner === '=' ? '平手' : winner ? methodName(props.tools[winner === 'A' ? 0 : 1]) : '缺分'
function describe(t) {
  if (!canCompare.value) return t.title
  const first = t.title + '，' + LABELS[props.metric] + ' ' + mark(t.winner)
  return paired.value ? first + '，' + LABELS[props.otherMetric] + ' ' + mark(t.second) : first
}
</script>

<template>
  <section class="lens">
    <template v-if="mode === 1">
      <div class="lens-head">
        <h3>{{ paired ? '換個標準，還會選同一種方法嗎？' : '這組有哪些歌？' }}</h3>
        <strong v-if="paired" class="tally">{{ total ? total + ' 首中有 ' + changes + ' 首換了領先者' : '沒有可比較的歌曲' }}</strong>
      </div>
      <template v-if="paired && current">
        <div class="duet">
          <strong>〈{{ song.title }}〉</strong>
          <span>{{ PREFERENCES[metric] }} → <b :class="current.winner?.toLowerCase()">{{ mark(current.winner) }}</b></span>
          <span>
            <select v-if="alternatives.length > 1" :value="otherMetric" aria-label="第二項比較標準" @change="emit('otherMetric', $event.target.value)">
              <option v-for="m in alternatives" :key="m" :value="m">{{ PREFERENCES[m] }}</option>
            </select>
            <template v-else>{{ PREFERENCES[otherMetric] }}</template>
            → <b :class="current.second?.toLowerCase()">{{ mark(current.second) }}</b>
          </span>
        </div>
        <p class="minor">每格一首歌。「換」表示兩項分數各有不同的方法領先，「·」表示同一種方法領先。<template v-if="total < allSongs.length">「–」是平手或缺分，不列入計算。</template>點格子換歌。</p>
      </template>
      <p v-else class="minor">每格是一首歌，點選就能查看名次。要比較兩個標準，請選擇至少包含兩項評分與兩種方法的分組。</p>
      <div v-for="g in bySong" :key="g.node.path" class="group-line" :style="{ '--tone': tone(g.node) }">
        <button class="group-label" :aria-label="'只看' + label(g.node)" :title="label(g.node)" @click="emit('select', g.node.path)">
          <i class="dot"></i><span>{{ label(g.node) }}</span><small>{{ paired ? g.changed + ' / ' + g.total : g.songs.length + ' 首' }}</small>
        </button>
        <div class="song-cells">
          <button v-for="t in g.songs" :key="t.track_id" :class="{ changed: paired && t.changed }"
            :aria-pressed="song.track_id === t.track_id" :title="describe(t)"
            :aria-label="describe(t)" @click="emit('track', t.track_id)">
            {{ !paired || t.changed === false ? '·' : t.changed ? '換' : '–' }}
          </button>
        </div>
      </div>
    </template>
    <template v-else-if="mode === 0">
      <h3>哪些版本的表現接近？</h3>
      <p class="minor">每點一個版本。越靠右，這首歌在「{{ LABELS[metric] }}」的名次越前面。點組名比較組內的版本。</p>
      <div v-for="g in versions" :key="g.node.path" class="group-line" :style="{ '--tone': tone(g.node) }">
        <button class="group-label" @click="emit('select', g.node.path)"><i class="dot"></i><span>{{ label(g.node) }}</span><small>{{ g.items.length }} 個</small></button>
        <div class="dots">
          <button v-for="item in g.items" :key="item.system" :style="{ left: item.position + '%' }"
            :title="item.system + ' 第 ' + item.rank + ' 名'" :aria-label="item.system + ' 第 ' + item.rank + ' 名'"
            :class="{ marker: tools.includes(item.system) || item.system === 'MIX', leftMethod: item.system === tools[0], rightMethod: item.system === tools[1] }"
            :disabled="item.category === 'oracle'" @click="emit('tool', item.system)">
            {{ item.system === 'MIX' ? '原' : '' }}
            <span v-if="tools.includes(item.system)" class="point-label">{{ item.system }}</span>
          </button>
        </div>
      </div>
      <p class="minor">「原」是沒處理的版本。點參賽方法的圓點，就能替換第一種方法。</p>
    </template>
    <template v-else>
      <h3>換個評分，還是同一種方法領先嗎？</h3>
      <p class="minor">{{ layout.paired ? '上排左右比「伴奏剩多少」和「多出多少怪聲」。上下兩項是電腦找出的相似評分。' : '同色圓點代表同一組評分。' }}點一項切換評分。</p>
      <div class="mini-grid" :class="{ paired: layout.paired }">
        <button v-for="card in metricCards" :key="card.metric" :aria-pressed="card.metric === metric"
          :style="{ '--tone': tone(card.node) }" @click="emit('metric', card.metric)">
          <span><i class="dot"></i>{{ LABELS[card.metric] }}</span>
          <strong v-if="canCompare">{{ mark(card.winner) }}</strong>
          <small v-if="canCompare">組內領先曲數　{{ tools[0] }} {{ card.a }} 首 · {{ tools[1] }} {{ card.b }} 首</small>
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.lens { border-top:1px solid var(--grid); padding:16px 0 0; margin-top:15px; }
.lens-head, .tally { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:4px 12px; }
.tally { font-size:.86rem; color:var(--accent); }
.duet { display:flex; flex-wrap:wrap; align-items:center; gap:4px 15px; margin-block:7px; font-size:.88rem; }
.duet span { color:var(--text-secondary); }
.duet select { padding:3px 6px; font-size:.83rem; }
.group-line { display:grid; grid-template-columns:164px minmax(0,1fr); align-items:center; gap:12px; margin-top:6px; }
.group-label { display:flex; align-items:center; gap:6px; background:transparent; border-color:transparent;
  font-size:.8rem; text-align:left; padding:3px; }
.group-label:hover { border-color:var(--tone); }
.group-label span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.group-label small { white-space:nowrap; margin-left:auto; color:var(--text-secondary); font-size:.75rem; }
.song-cells { display:flex; flex-wrap:wrap; gap:3px; }
.song-cells button { width:clamp(16px,1.34vw,20px); height:22px; padding:0; font-weight:650; font-size:.68rem; border:0; border-radius:3px;
  background:var(--surface-2); color:var(--text-muted); }
.song-cells button.changed { background:var(--accent); color:var(--surface-1); }
.song-cells button:is(:hover,:focus-visible,[aria-pressed=true]) { outline:2px solid var(--text-primary); outline-offset:1px; z-index:1; }
.dots { position:relative; margin:0 12px; height:2px; background:var(--grid); }
.dots button { position:absolute; top:50%; transform:translate(-50%, -50%); border-radius:50%;
  font-size:.62rem; width:10px; height:10px; background:var(--tone); padding:0; border:none; opacity:1; }
.dots button.marker { height:18px; width:18px; color:var(--surface-1); background:var(--text-primary); z-index:1; }
.group-line:has(.dots) { min-height:50px; }
.dots button.leftMethod { background:var(--a); }
.dots button.rightMethod { background:var(--b); }
.point-label { position:absolute; left:50%; transform:translateX(-50%); font-weight:650; font-size:.71rem; }
.leftMethod .point-label { bottom:100%; color:var(--a); }
.rightMethod .point-label { top:100%; color:var(--b); }
.dots button:hover { outline:2px solid var(--text-primary); outline-offset:2px; }
.mini-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; margin-top:12px; }
.mini-grid button { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:2px 4px; text-align:left; padding:7px 10px; }
.mini-grid button[aria-pressed=true] { background:var(--tint); border-color:var(--accent); }
.mini-grid small { width:100%; font-size:.73rem; color:var(--text-secondary); }
.mini-grid i { margin-right:8px; }
.mini-grid.paired button { border-left:3px solid var(--tone); }
@media(max-width:1100px) { .group-line { grid-template-columns:133px minmax(0,1fr); } }
@media(max-width:650px) {
  .duet strong { width:100%; }
  .duet { align-items:baseline; flex-direction:column; }
  .group-line { grid-template-columns:1fr; gap:3px; margin:8px 0; }
  .group-line:has(.dots) { margin-bottom:30px; gap:26px; }
  .song-cells button { width:22px; height:25px; }
}
</style>
