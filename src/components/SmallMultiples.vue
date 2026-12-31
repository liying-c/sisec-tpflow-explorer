<script setup>
import { computed } from 'vue'
import { interpolateBlues } from 'd3'
import { guideLayout, readingPairs, winnerName, metricTitle, METRIC_INFO, MIX_METRICS } from '../guide.js'
import { AXES, tone } from '../partitions.js'
import ScoreMatrix from './ScoreMatrix.vue'

const props = defineProps({
  stage: Object, groups: Array, mode: Number, tools: Array, metric: String, otherMetric: String,
  song: Object, scores: Object, heat: Boolean, hasMix: Boolean, showMix: Boolean, comparison: Object,
})
const emit = defineEmits(['pair','mix','track','explain'])
const metricGroups = computed(() => props.mode === 2
  ? props.groups.map(n => n.idx[2].map(i => props.stage.metricKeys[i])) : [])
const layout = computed(() => guideLayout(metricGroups.value))
const order = computed(() => layout.value.order.filter(m => props.stage.metrics.includes(m)))
const directions = computed(() => readingPairs(order.value))
const selectedPair = computed(() => props.showMix ? MIX_METRICS : [props.metric,props.otherMetric].filter(Boolean))
const active = computed(() => props.showMix ? null :
  directions.value.find(d => d.metrics.every(m => selectedPair.value.includes(m))))
const track = computed(() => props.song.track_id)
const mixHere = computed(() => props.stage.systems.some(s => s.system === 'MIX'))
const canFocusMix = computed(() => props.hasMix && MIX_METRICS.every(m => order.value.includes(m)))
const participants = computed(() => (props.hasMix ? [...props.tools,'MIX'] : props.tools).filter(Boolean))
const selected = computed(() => new Set(props.showMix ? ['MIX'] : props.tools.filter(Boolean)))
const barColor = name => name === 'MIX' ? 'var(--mix)' : name === props.tools[0] ? 'var(--a)' : 'var(--b)'
const current = computed(() => props.comparison.songs.find(t => t.track_id === track.value))
const rank = (m, name) => props.scores.ranking(track.value, m).get(name)?.rank
const rankText = r => r ? '第 ' + r + ' 名' : '缺分'
const blocks = computed(() => order.value.map(m => {
  const group = metricGroups.value.findIndex(g => g.includes(m))
  const values = props.scores.ranking(track.value,m)
  return { m, tone: group >= 0 ? tone(props.groups[group]) : null,
    bars:participants.value.map(name => ({ name, ...values.get(name) })) }
}))
const message = computed(() => {
  if (props.showMix) {
    const result = m => rank(m, 'MIX') ? '排' + rankText(rank(m, 'MIX')) : '缺分'
    return '原曲的「' + metricTitle('SIR') + '」' + result('SIR') + '，「' + metricTitle('SAR') + '」' + result('SAR') + '。'
  }
  if (!props.tools.every(Boolean)) return '這組不足兩種方法，請回到上層比較。'
  const a = metricTitle(props.metric), b = metricTitle(props.otherMetric)
  const { winner, second, changed } = current.value
  if (!b) return a + '的結果是' + winnerName(winner, props.tools) + '。'
  if (changed === null) return '這首歌有平手或缺分，無法判斷兩項是否由同一種方法領先。'
  const first = winnerName(winner, props.tools)
  return changed ? first + ' 在「' + a + '」領先，' + winnerName(second, props.tools) + ' 在「' + b + '」領先。'
    : first + ' 在「' + a + '」和「' + b + '」都領先。'
})
const tip = computed(() => {
  if (props.showMix) return 'MIX 沒做分離，沒有因此多出的怪聲，伴奏卻全都還在。只看「避免怪聲」，就能把原曲當清唱嗎？'
  if (props.stage.systems.every(s => s.category === 'oracle')) return '這組沒有參賽方法。這裡用的是已知答案算出的參考版本。'
  if (active.value?.key === 'across') return '橫看上排，左邊的 SIR 看伴奏還剩多少，右邊的 ISR 看人聲的左右位置準不準。'
  if (active.value && layout.value.paired) return '直看同一欄。TPFlow 把這兩項分在一起，因為它們在不同評測版本和歌曲上的分數起伏相近。單曲仍可能有不同結果。'
  if (active.value && props.mode === 2) return '上下比較框內的兩項。圓點同色才代表同組。'
  if (active.value) return '上下比較框內的兩項。想知道哪些評分的分數起伏相似，可以在分組樹選「評分」。'
  return props.otherMetric ? '框起來的是你選的兩項評分。選其他讀法可以重新對照。' : '這個範圍只有一項評分。回到上層可以再選其他評分。'
})
function color(value) { return interpolateBlues(.14 + .81 * value) }
function setMetric(slot, m) {
  const pair = [...selectedPair.value]
  if (m === pair[1-slot]) pair[1-slot] = pair[slot]
  pair[slot] = m
  emit('pair', ...pair)
}
</script>

<template>
  <section class="reading" aria-label="比較人聲評分">
    <div class="paths" role="group" aria-label="選擇讀圖方向">
      <button v-if="canFocusMix" :aria-pressed="showMix" class="baseline" @click="emit('mix',!showMix)">看原曲 MIX</button>
      <button v-for="d in directions" :key="d.key" :aria-pressed="active?.key === d.key"
        @click="emit('pair', ...d.metrics)"><span aria-hidden="true">{{ d.arrow }}</span> {{ d.name }}</button>
      <details v-if="order.length > 2">
        <summary>自選兩項</summary>
        <p v-if="showMix" class="minor">自選評分後，會回到兩種方法的比較。</p>
        <div class="pick">
          <label v-for="(item,i) in selectedPair" :key="i">第 {{ i + 1 }} 項
            <select :value="item" @change="setMetric(i,$event.target.value)">
              <option v-for="m in order" :key="m" :value="m">{{ metricTitle(m) }} · {{ METRIC_INFO[m].plain }}</option>
            </select>
          </label>
        </div>
      </details>
    </div>
    <div class="readout" role="status">
      <h2>〈{{ song.title }}〉{{ message }}</h2>
      <p>{{ tip }}</p>
    </div>
    <div class="tiles" :class="{ single: blocks.length === 1, focused: showMix }">
      <section v-for="block in blocks" :key="block.m" class="tile" :data-metric="block.m"
        :class="{ chosen: !showMix && selectedPair.includes(block.m), separate: !showMix && !active && selectedPair.includes(block.m) }">
        <h3>
          <i v-if="block.tone" class="dot" :style="{ '--tone':block.tone }"></i>
          <button class="metric-term" aria-haspopup="dialog" aria-controls="reading-guide"
            :aria-label="metricTitle(block.m) + '，' + METRIC_INFO[block.m].plain + '，查看定義'"
            @click="emit('explain',block.m)">
            <strong>{{ metricTitle(block.m) }}</strong>
            <span>{{ METRIC_INFO[block.m].plain }}</span>
          </button>
        </h3>
        <ScoreMatrix v-if="heat" :stage="stage" :metric="block.m" :track="track" :color="color" :selected="selected"
          :tools="tools" :baseline="showMix && mixHere" @select-track="emit('track', $event)" />
        <div v-else v-for="r in block.bars" :key="r.name" class="rank-line"
          :class="{ original:r.name === 'MIX' }" :style="{ '--bar':barColor(r.name) }">
          <b>{{ r.name === 'MIX' ? '原曲 MIX' : r.name }}</b>
          <div class="rail"><i v-if="r.rank" :style="{ width: (r.total-r.rank+1) / r.total * 100 + '%' }"></i></div>
          <span>{{ rankText(r.rank) }}</span>
        </div>
      </section>
      <div v-if="active" class="frame" aria-hidden="true" :style="{ gridArea:active.area }">
        <b>{{ active.arrow }}</b>
      </div>
    </div>
    <p v-if="heat" class="minor">一列是一個評測版本，一欄是一首歌。藍色越深，這一項的百分位越高。<template v-if="mixHere">「原」是未分離的 MIX。</template>直框標出同一首歌，點格子選歌。</p>
    <p v-else class="minor">長條越長，名次越前面。<template v-if="blocks[0]?.bars[0]?.total === 31">排名涵蓋 31 個評測版本，包括 25 個參賽版本、5 個參考版本和未分離的原曲 MIX。</template><template v-else>各項分開排名，只計入有分數的評測版本。</template></p>
    <p v-if="hasMix && !mixHere" class="minor">原曲是組外對照，熱圖只顯示組內的評測版本。{{ showMix && heat ? '可切回名次查看原曲。' : '' }}</p>
    <p v-if="order.length === 4" class="minor explanation">
      <template v-if="layout.paired">為什麼排成四宮格？上排比較兩項要求，直欄對照 TPFlow 找出的兩組相似評分。圓點顏色對應分組樹。</template>
      <template v-else-if="mode === 2">這次分群無法排成兩對。圓點顏色標示實際分組，同一欄不一定同組。</template>
      <template v-else>目前按照{{ AXES[mode] }}分組。要檢查直欄的兩項是否同組，請在分組樹選「評分」。</template>
    </p>
  </section>
</template>

<style scoped>
.paths { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin:8px 0; }
.paths button { font-size:.84rem; padding:4px 10px; }
.paths button[aria-pressed=true] { background:var(--tint); border-color:var(--accent); color:var(--accent); font-weight:650; }
.paths button span { font-size:1rem; line-height:1; }
.paths .baseline { margin-right:5px; }
.paths details { margin-left:auto; }
.paths details[open] { flex-basis:100%; }
.pick { display:flex; gap:10px; flex-wrap:wrap; font-size:.82rem; margin-top:6px; }
.readout { margin:10px 0; }
.readout h2 { font-size:1rem; }
.readout p { font-size:.85rem; color:var(--text-secondary); margin:2px 0; }
.tiles { position:relative; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.tiles.single { grid-template-columns:1fr; }
.tile { min-width:0; border:1px solid var(--grid); padding:8px 12px; border-radius:8px; }
.chosen { background:var(--tint); border-color:transparent; }
.tile h3 { font-size:.91rem; display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-bottom:6px; }
.metric-term { flex:1; display:flex; align-items:baseline; flex-wrap:wrap; gap:1px 9px; text-align:left;
  color:inherit; border:0; padding:0; background:none; font:inherit; }
.metric-term strong { text-decoration:underline dotted var(--connector); text-underline-offset:3px; }
.metric-term:hover strong, .metric-term:focus-visible strong { color:var(--accent); text-decoration-color:currentColor; }
.metric-term span { color:var(--text-secondary); font-weight:450; font-size:.8rem; }
.pick select { max-width:100%; }
.pick label { min-width:0; }
.rank-line { display:grid; grid-template-columns:64px minmax(0,1fr) 57px; gap:8px; font-size:.81rem; align-items:center; padding:1px 0; }
.rank-line b { color:var(--bar); }
.rank-line span { text-align:right; font-variant-numeric:tabular-nums; }
.rank-line .rail { height:10px; background:var(--grid); }
.focused .original { background:var(--surface-2); outline:1.5px solid var(--accent); border-radius:4px; padding-inline:4px; margin-inline:-4px; }
.focused .original b { color:var(--text-primary); }
.focused .rank-line:not(.original) { opacity:.62; }
.frame { position:absolute; inset:0; border:2px solid var(--accent); border-radius:9px; pointer-events:none; }
.separate { border-color:var(--accent); }
.frame b { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); border-radius:50%; background:var(--accent); color:var(--surface-1);
  height:24px; width:24px; display:grid; place-items:center; font:700 1rem/1 system-ui; }
.explanation { margin-top:3px; }
@media (max-width:1080px) {
  .tile h3 { align-items:baseline; }
  .metric-term span { flex-basis:100%; }
  .paths button { font-size:.8rem; padding:4px 6px; }
}
@media (max-width:640px) {
  .tiles { gap:8px; }
  .tile { padding:7px 6px; }
  .tile h3 { font-size:.79rem; gap:4px; }
  .metric-term span { font-size:.71rem; }
  .rank-line { font-size:.7rem; grid-template-columns:36px minmax(0,1fr) max-content; gap:3px; line-height:1.8; }
  .rank-line span { min-width:39px; white-space:nowrap; font-size:.66rem; letter-spacing:-.04em; }
  .focused .original { margin-inline:-2px; padding-inline:2px; }
  .original b { font-size:0; }
  .original b::before { content:'MIX'; font-size:.7rem; }
  .frame b { height:18px; width:18px; font-size:.75rem; }
  .paths { gap:4px; }
  .paths button { padding:4px 5px; font-size:.73rem; }
  .paths .baseline { margin:0; }
  .paths button span { font-size:.78rem; }
  .readout h2 { font-size:.91rem; }
  .readout p,.paths summary { font-size:.77rem; }
  .paths details { margin-left:0; }
}
</style>
