<script setup>
// 底圖只跟著資料、指標與色階更新。換歌、切換讀法只移動上面的框。
import { computed, onBeforeUnmount } from 'vue'
import { TOOLS } from '../guide.js'
import { showTip, moveTip, hideTip } from '../tooltip.js'

const props = defineProps({
  stage: { type: Object, required: true },
  metric: { type: String, required: true },
  color: { type: Function, required: true },
  selected: { type: Set, required: true },
  focus: { type: String, required: true },
  track: { type: String, required: true },
})
const emit = defineEmits(['select', 'selectTrack'])
const metricIndex = computed(() => props.stage.metrics.indexOf(props.metric))
const column = computed(() => props.stage.tracks.findIndex(t => t.track_id === props.track))
const rows = computed(() => props.stage.systems.map(({ system }, i) => ({ system, i })))
const marks = computed(() => {
  const labels = column.value < 0
    ? { [props.focus]: props.focus }
    : { [TOOLS[0]]: 'A', [TOOLS[1]]: 'B', MIX: 'MIX' }
  return rows.value.filter(r => labels[r.system]).map(r => ({ ...r, label: labels[r.system] }))
})
const cw = 10, rh = 7
const width = computed(() => props.stage.tracks.length * cw)
const height = computed(() => rows.value.length * rh)
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function inspect(event) {
  if (event.pointerType === 'touch') return
  const { i, j } = event.target.dataset
  if (i === undefined) return hideTip()
  const { systems, tracks, pct, raw } = props.stage
  const db = raw[i][j][metricIndex.value]
  const p = pct[i][j][metricIndex.value]
  const value = Number.isFinite(db) ? db.toFixed(3) + ' dB' : '無資料'
  const rank = Number.isFinite(p) ? ' · 第 ' + Math.round(p * 100) + ' 百分位' : ''
  showTip(event, '<b>' + escape(systems[i].system) + '</b> · ' + escape(tracks[j].artist) +
    ' – ' + escape(tracks[j].title) + '<br>' + props.metric + ' ' + value + rank +
    '<br><span class="tip-muted">點格子選曲，點左側列標選系統</span>')
}
function pick(event) {
  const j = event.target.dataset.j
  if (j === undefined) return
  hideTip()
  emit('selectTrack', props.stage.tracks[j].track_id)
}
onBeforeUnmount(hideTip)
</script>

<template>
  <div class="matrix">
    <div class="labels">
      <button v-for="{ system, i, label } in marks" :key="system" class="row-tag"
        :aria-label="'連動選取 ' + system" :aria-pressed="selected.has(system)" :title="system"
        :style="{ top: (i + .5) / rows.length * 100 + '%' }"
        @click="emit('select', system)">
        {{ label }}
      </button>
    </div>
    <div class="plot">
      <svg preserveAspectRatio="none" :style="{ height: 'calc(var(--row-height) * ' + rows.length + ')' }"
        :viewBox="[0, 0, width, height].join(' ')" role="img"
        :aria-label="metric + ' 熱圖，每列一個系統，每欄一首歌'"
        @pointerover="inspect" @pointermove="moveTip" @pointerleave="hideTip" @click="pick">
        <g v-memo="[stage, metric, color]">
          <g v-for="(row, i) in stage.pct" :key="i" :transform="'translate(0,' + i * rh + ')'">
            <rect v-for="(cell, j) in row" :key="j" :data-i="i" :data-j="j" :x="j * cw + .2" y=".2"
              :width="cw - .4" :height="rh - .4"
              :fill="Number.isFinite(cell[metricIndex]) ? color(cell[metricIndex]) : 'var(--surface-2)'" />
          </g>
        </g>
        <g pointer-events="none" fill="none">
          <rect v-for="{ i } in rows.filter(r => selected.has(r.system))" :key="i"
            :y="i * rh" :width="width" :height="rh" stroke="var(--select)" stroke-dasharray="4 3" />
          <g v-for="outer in [true, false]" :key="String(outer)" :stroke="outer ? 'white' : '#10233c'"
            :stroke-width="outer ? 2.8 : 1.2">
            <rect v-if="column < 0 && marks.length" vector-effect="non-scaling-stroke" x="-.5" :y="marks[0].i * rh - .5"
              :height="rh + 1" :width="width + 1" rx="1.8" />
            <rect v-if="column >= 0" vector-effect="non-scaling-stroke" :x="column * cw - .5" y="-.5"
              :height="height + 1" :width="cw + 1" rx="1.8" />
          </g>
        </g>
      </svg>
      <template v-if="column >= 0">
        <span v-for="{ i, label } in marks" :key="label" class="pin" :class="{ baseline: label === 'MIX' }"
          :style="{ left: (column + .5) / stage.tracks.length * 100 + '%', top: (i + .5) / rows.length * 100 + '%' }" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.matrix { --row-height: clamp(3.5px, .58vw, 5.5px); display: grid; grid-template-columns: 36px minmax(0, 1fr); align-items: stretch; }
svg { display: block; width: 100%; height: auto; overflow: visible; cursor: crosshair; }
.labels, .plot { position: relative; }
.pin { position: absolute; pointer-events: none; transform: translate(-50%, -50%); width: 7px; height: 7px;
  border: 1.5px solid #10233c; border-radius: 50%; outline: 1px solid white; }
.baseline { height: 2px; width: 10px; border-radius: 0; border: 0; background: #10233c; }
.row-tag { position: absolute; inset-inline: 0 4px; height: 14px; transform: translateY(-50%); display: flex; align-items: center; justify-content: end;
  padding: 0; border: 0; color: var(--text-primary); font-size: 11px; font-weight: 700; background: transparent; }
.row-tag[aria-pressed=true] { border-left: 3px solid var(--text-primary); border-radius: 0; }
.row-tag:is(:hover, :focus-visible) { color: var(--accent); text-decoration: underline; }
@media (min-width: 826px) and (max-height: 800px) {
  .matrix { --row-height: 4.5px; }
}
@media (max-width: 620px) {
  .matrix { grid-template-columns: 25px minmax(0, 1fr); }
  .row-tag { font-size: 10px; }
}
</style>
