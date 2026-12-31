<script setup>
import { computed, ref, watch } from 'vue'
import { EXAMPLES, metricTitle, winnerName } from '../guide.js'
import { tone } from '../partitions.js'

const props = defineProps({
  stage: Object, groups: Array, mode: Number, label: Function, scores: Object, comparison: Object,
  tools: Array, song: Object, metric: String, otherMetric: String, ranks: Map, showMix: Boolean, time: Boolean,
})
const emit = defineEmits(['track', 'select', 'tool'])
const versions = computed(() => props.groups.map(node => ({
  node, items: node.idx[0].map(i => {
    const { system, category } = props.stage.systems[i]
    const { rank, total } = props.ranks.get(system)
    return { system, category, rank, position: rank ? (total - rank) / Math.max(1, total - 1) * 100 : null }
  }).filter(i => i.position !== null),
})))
const paired = computed(() => props.tools.every(Boolean) && props.otherMetric && !props.time)
const bySong = computed(() => props.groups.map(node => ({
  node, ...props.scores.winners(node.idx[1], props.tools, props.metric, props.otherMetric),
})))
const expanded = ref(false)
watch(() => props.comparison, () => { expanded.value = false })
const rows = computed(() => {
  const songs = props.comparison.songs
  const examples = EXAMPLES.map(id => songs.find(s => s.track_id === id)).filter(Boolean)
  const list = [...examples, ...songs.filter(s => !examples.includes(s))]
  if (expanded.value) return list
  const first = list.slice(0,3)
  const current = list.find(s => s.track_id === props.song.track_id)
  if (current && !first.includes(current)) first.unshift(current)
  return first
})
const mixRank = (t, m) => props.scores.ranking(t.track_id, m).get('MIX')?.rank
const mixText = (t, m) => mixRank(t,m) ? '第 ' + mixRank(t,m) + ' 名' : '缺分'
const mixSummary = computed(() => {
  const songs = props.comparison.songs
  const ranks = songs.map(t => mixRank(t,'SIR')).filter(Number.isFinite)
  const first = songs.filter(t => mixRank(t,'SAR') === 1).length
  if (!ranks.length) return '這組歌曲缺少原曲的去伴奏分數。'
  const lo = Math.min(...ranks), hi = Math.max(...ranks)
  const count = first === songs.length ? '這 ' + first + ' 首歌的原曲都' : songs.length + ' 首中，有 ' + first + ' 首的原曲'
  return count + '在「避免怪聲」排第 1 名，「去除伴奏」排第 ' + (lo === hi ? lo : lo + ' 到 ' + hi) + ' 名。'
})
const mark = winner => winnerName(winner, props.tools)
function playTrack(id) {
  emit('track', id)
  const chart = document.querySelector('#compare')
  if (chart?.getBoundingClientRect().top < 0) chart.scrollIntoView({ block:'start' })
}
</script>

<template>
  <section class="lens">
    <template v-if="mode === 0 && !showMix">
      <h3>哪些評測版本的表現接近？</h3>
      <p class="minor">每個點代表一個評測版本。越靠右，這首歌在「{{ metricTitle(metric) }}」的名次越前面。點組名就能比較組內的評測版本。</p>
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
      <p class="minor">「原」是未分離的 MIX。點參賽方法的圓點，就能替換第一種方法。</p>
    </template>
    <template v-else>
      <div class="lens-head">
        <h3>{{ showMix ? '其他歌的原曲也一樣嗎？' : paired ? '兩項評分各是哪種方法領先？' : '選一首歌查看結果' }}</h3>
        <strong v-if="!showMix && paired && comparison.total" class="tally">
          {{ comparison.total }} 首中，{{ comparison.changed }} 首由不同方法領先，{{ comparison.total - comparison.changed }} 首由同一方法領先
        </strong>
      </div>
      <p v-if="showMix" class="minor">{{ mixSummary }}</p>
      <p v-else-if="paired && comparison.total < comparison.songs.length" class="minor">有 {{ comparison.songs.length - comparison.total }} 首平手或缺分，未計入統計。</p>
      <div v-if="mode === 1 && groups.length > 1" class="song-groups">
        <button v-for="g in bySong" :key="g.node.path" :style="{ '--tone':tone(g.node) }" @click="emit('select',g.node.path)">
          <i class="dot"></i> 只看{{ label(g.node) }} {{ g.songs.length }} 首<small v-if="paired && !showMix"> · {{ g.changed }} 首不同</small>
        </button>
      </div>
      <div class="list" :class="{ expanded }">
        <table>
          <thead>
            <tr>
              <th scope="col">點歌名看圖</th>
              <template v-if="showMix"><th scope="col">{{ metricTitle('SIR') }}</th><th scope="col">{{ metricTitle('SAR') }}</th></template>
              <template v-else-if="tools.every(Boolean)">
                <th scope="col">{{ metricTitle(metric) }}</th>
                <th v-if="paired" scope="col">{{ metricTitle(otherMetric) }}</th>
              </template>
              <th v-else scope="col">演出者</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in rows" :key="t.track_id" :class="{ current:t.track_id === song.track_id }">
              <th scope="row"><button :aria-pressed="t.track_id === song.track_id" :aria-label="'查看〈' + t.title + '〉'" @click="playTrack(t.track_id)">{{ t.title }}</button></th>
              <template v-if="showMix"><td>{{ mixText(t,'SIR') }}</td><td>{{ mixText(t,'SAR') }}</td></template>
              <template v-else-if="tools.every(Boolean)">
                <td :class="t.winner?.toLowerCase()">{{ mark(t.winner) }}</td>
                <td v-if="paired" :class="t.second?.toLowerCase()">{{ mark(t.second) }}</td>
              </template>
              <td v-else>{{ t.artist }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <button v-if="expanded || rows.length < comparison.songs.length" class="more text-action" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收合歌曲清單 ↑' : '展開全部 ' + comparison.songs.length + ' 首 ↓' }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.lens { border-top:1px solid var(--grid); margin-top:12px; padding-top:12px; }
.lens-head,.song-groups { display:flex; align-items:center; flex-wrap:wrap; gap:5px 10px; }
.lens-head { justify-content:space-between; }
.tally { color:var(--accent); font-size:.82rem; }
.song-groups { margin-top:10px; }
.song-groups button { font-size:.78rem; padding:4px 6px; }
.list { margin-top:6px; }
.list.expanded { max-height:310px; overflow:auto; }
table { table-layout:fixed; }
th:first-child { width:42%; }
th,td { padding:5px 9px; }
thead th { font-weight:500; color:var(--text-secondary); position:sticky; top:0; background:var(--surface-1); }
.current { background:var(--tint); }
th button { border:none; background:transparent; text-align:left; font-size:inherit; padding:0; color:var(--accent); text-decoration:underline; text-underline-offset:3px; overflow-wrap:anywhere; }
td.a,td.b { font-weight:650; }
.more { font-size:.8rem; margin:8px 0 0; }
.group-line { display:grid; grid-template-columns:164px minmax(0,1fr); min-height:50px; align-items:center; gap:12px; }
.group-label { display:flex; align-items:center; gap:6px; background:transparent; border-color:transparent; font-size:.8rem; text-align:left; padding:3px; }
.group-label:hover { border-color:var(--tone); }
.group-label span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.group-label small { white-space:nowrap; margin-left:auto; color:var(--text-secondary); font-size:.75rem; }
.dots { position:relative; margin:0 12px; height:2px; background:var(--grid); }
.dots button { position:absolute; top:50%; transform:translate(-50%, -50%); border-radius:50%;
  font-size:.62rem; width:10px; height:10px; background:var(--tone); padding:0; border:none; opacity:1; }
.dots button.marker { height:18px; width:18px; color:var(--surface-1); background:var(--text-primary); z-index:1; }
.dots button.leftMethod { background:var(--a); }
.dots button.rightMethod { background:var(--b); }
.point-label { position:absolute; left:50%; transform:translateX(-50%); font-weight:650; font-size:.71rem; }
.leftMethod .point-label { bottom:100%; color:var(--a); }
.rightMethod .point-label { top:100%; color:var(--b); }
.dots button:hover { outline:2px solid var(--text-primary); outline-offset:2px; }
@media(max-width:650px) {
  .group-line { grid-template-columns:1fr; margin-bottom:30px; gap:26px; }
  th,td { padding:5px 3px; font-size:.76rem; }
  th:first-child { width:38%; }
  .tally { font-size:.78rem; }
}
</style>
