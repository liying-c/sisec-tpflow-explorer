<script setup>
// 同一個分割結果的另一個讀法。歌曲用逐首勝負、工具用一維點圖、評分用並排比較。
import { computed } from 'vue'
import { LABELS, guideLayout, leader } from '../guide.js'
import { METRIC_ORDER, songExample, tone } from '../partitions.js'

const props = defineProps({
  stage: Object, focus: Object, groups: Array, mode: Number, label: Function, scores: Object,
  tools: Array, song: Object, metric: String, ranks: Map,
})
const emit = defineEmits(['track', 'select', 'metric', 'tool'])
const canCompare = computed(() => props.tools.every(Boolean))
const bySong = computed(() => props.groups.map(node => ({
  node, ...props.scores.winners(node.idx[1], props.tools, props.metric),
})))
const count = computed(() => props.scores.winners(props.focus.idx[1], props.tools, props.metric))
const example = computed(() => songExample(bySong.value, props.song.track_id))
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
const mark = winner => winner === '=' ? '平手' : winner ? winner + ' 領先' : '缺分'
</script>

<template>
  <section class="lens">
    <template v-if="mode === 1">
      <div class="lens-head">
        <h3>換一首歌也一樣嗎？</h3>
        <div v-if="canCompare" class="tally">
          <b class="a">A 贏 {{ count.a }} 首</b><b class="b">B 贏 {{ count.b }} 首</b>
          <span v-if="count.other">未分勝負 {{ count.other }} 首</span>
        </div>
      </div>
      <div v-if="example" class="example">
        {{ groups.length > 1 ? '跟這首歌同組的' : '目前的' }} {{ example.group.songs.length }} 首裡，<b :class="example.winner.toLowerCase()">{{ example.winner }} 贏了 {{ example.wins }} 首。</b>
        <button v-if="example.different" class="text-action" @click="emit('track', example.different.track_id)">找一首 {{ example.other }} 贏的歌 →</button>
        <button v-if="groups.length > 1" class="text-action" @click="emit('select', example.group.node.path)">只看這 {{ example.group.songs.length }} 首</button>
      </div>
      <p class="minor">{{ canCompare ? '每格一首歌，字母是這項評分較高的版本，外框標出選曲。' : '每格是一首歌。' }}點一格換歌，點組名只看這組。</p>
      <div v-for="g in bySong" :key="g.node.path" class="group-line" :style="{ '--tone': tone(g.node) }">
        <button class="group-label" :aria-label="'只看' + label(g.node)" @click="emit('select', g.node.path)">
          <i class="dot"></i><span>{{ label(g.node) }}</span><small>{{ g.songs.length }} 首</small>
        </button>
        <div class="song-cells">
          <button v-for="t in g.songs" :key="t.track_id" :class="{ winA: t.winner === 'A', winB: t.winner === 'B' }"
            :aria-pressed="song.track_id === t.track_id" :title="t.title + ' · ' + mark(t.winner)"
            :aria-label="t.title + '，' + mark(t.winner)" @click="emit('track', t.track_id)">
            {{ canCompare ? t.winner || '–' : '·' }}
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
            :class="{ marker: tools.includes(item.system) || item.system === 'MIX' }"
            :disabled="item.category === 'oracle'" @click="emit('tool', item.system)">
            {{ tools.includes(item.system) ? 'AB'[tools.indexOf(item.system)] : item.system === 'MIX' ? '原' : '' }}
          </button>
        </div>
      </div>
      <p class="minor">「原」是沒處理的版本。點一般工具的圓點，可換成工具 A。</p>
    </template>
    <template v-else>
      <h3>換個評分，還是同一個工具贏嗎？</h3>
      <p class="minor">{{ layout.paired ? '上排左右比「伴奏剩多少」和「多出多少怪聲」。上下兩項是電腦找出的相似評分。' : '同色圓點代表同一組評分。' }}點一項切換評分。</p>
      <div class="mini-grid" :class="{ paired: layout.paired }">
        <button v-for="card in metricCards" :key="card.metric" :aria-pressed="card.metric === metric"
          :style="{ '--tone': tone(card.node) }" @click="emit('metric', card.metric)">
          <span><i class="dot"></i>{{ LABELS[card.metric] }}</span>
          <strong v-if="canCompare">{{ mark(card.winner) }}</strong>
          <small v-if="canCompare">組內歌曲　A 贏 {{ card.a }} 首 · B 贏 {{ card.b }} 首</small>
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.lens { border-top:1px solid var(--grid); padding:16px 0 0; margin-top:15px; }
.lens-head, .tally { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:4px 12px; }
.tally { font-size:.84rem; }
.example { margin-top:5px; font-size:.88rem; }
.text-action { margin-right:6px; }
.group-line { display:grid; grid-template-columns:164px minmax(0,1fr); align-items:center; gap:12px; margin-top:6px; }
.group-label { display:flex; align-items:center; gap:6px; background:transparent; border-color:transparent;
  font-size:.8rem; text-align:left; padding:3px; }
.group-label:hover { border-color:var(--tone); }
.group-label span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.group-label small { white-space:nowrap; margin-left:auto; color:var(--text-secondary); font-size:.75rem; }
.song-cells { display:flex; flex-wrap:wrap; gap:3px; }
.song-cells button { width:clamp(16px,1.34vw,20px); height:22px; padding:0; font-weight:650; font-size:.68rem; border:0; border-radius:3px; }
.winA { color:var(--a); background:var(--a-bg); }
.winB { color:var(--b); background:var(--b-bg); }
.song-cells button:is(:hover,:focus-visible,[aria-pressed=true]) { outline:2px solid var(--text-primary); outline-offset:1px; z-index:1; }
.dots { position:relative; margin:0 12px; height:2px; background:var(--grid); }
.dots button { position:absolute; top:50%; transform:translate(-50%, -50%); border-radius:50%;
  font-size:.62rem; width:10px; height:10px; background:var(--tone); padding:0; border:none; opacity:1; }
.dots button.marker { height:18px; width:18px; color:var(--surface-1); background:var(--text-primary); z-index:1; }
.dots button:hover { outline:2px solid var(--text-primary); outline-offset:2px; }
.mini-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; margin-top:12px; }
.mini-grid button { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:2px 4px; text-align:left; padding:7px 10px; }
.mini-grid button[aria-pressed=true] { background:var(--tint); border-color:var(--accent); }
.mini-grid small { width:100%; font-size:.73rem; color:var(--text-secondary); }
.mini-grid i { margin-right:8px; }
.mini-grid.paired button { border-left:3px solid var(--tone); }
@media(max-width:1100px) { .group-line { grid-template-columns:133px minmax(0,1fr); } }
@media(max-width:650px) {
  .group-line { grid-template-columns:1fr; gap:3px; margin:8px 0; }
  .group-line:has(.dots) { margin-bottom:20px; gap:10px; }
  .song-cells button { width:22px; height:25px; }
}
</style>
