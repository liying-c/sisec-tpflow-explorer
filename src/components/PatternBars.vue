<script setup>
// 分群模型的摘要和偏差來自被勾選的節點。所有節點沿用同一個 0–100 刻度。
import { ref, computed, watch } from 'vue'
import { metricTitle } from '../guide.js'
import { AXES, biggestGap, comparableSystems, tone } from '../partitions.js'
const props = defineProps({
  stage: Object, profiles: Array, label: Function, tools: Array, song: Object, metric: String, mode: Number,
})
const emit = defineEmits(['pick'])
const axis = ref(2)
const deviations = ref(false)
watch(() => props.mode, m => { axis.value = m === 2 ? 0 : 2 }, { immediate:true })
const scale = x => Math.max(0, Math.min(100, 100 * x)) + '%'
function title(i) {
  if (axis.value === 0) return props.stage.systems[i].system === 'MIX' ? '原曲' : props.stage.systems[i].system
  if (axis.value === 1) return props.stage.tracks[i].title
  return metricTitle(props.stage.metrics[i])
}
const rows = computed(() => {
  const m = axis.value
  const clickable = props.profiles.map(p => new Set(comparableSystems(p.idx[0].map(i => props.stage.systems[i]))))
  const all = new Set(props.profiles.flatMap(p => p.idx[m]))
  return [...all].sort((a,b) => a-b).map(i => {
    const current = m === 0 ? props.tools.includes(props.stage.systems[i].system) : m === 1
      ? props.stage.tracks[i].track_id === props.song.track_id : props.stage.metrics[i] === props.metric
    return { i, title:title(i), current, cells:props.profiles.map((node, column) => {
      const values = node.summary.modes[m]
      const j = values.index.indexOf(i)
      if (j < 0) return null
      const v = values.model[j]
      const disabled = m === 0 && props.stage.systems[i].system !== 'MIX' && !clickable[column].has(props.stage.systems[i])
      return { node, v, disabled, q1: v + values.q1[j], q3: v + values.q3[j], med: v + values.med[j] }
    }) }
  })
})
const gap = computed(() => biggestGap(rows.value))
const common = computed(() => rows.value.some(row => row.cells.every(Boolean)))
</script>

<template>
  <section class="profile">
    <div class="finding" role="status">
      <h2 v-if="gap">各組共有的{{ AXES[axis] }}裡，「{{ gap.row.title }}」的估計分數差距最大，從 {{ gap.min }} 到 {{ gap.max }}。</h2>
      <h2 v-else-if="profiles.length === 1">正在看「{{ label(profiles[0]) }}」。在分組樹多勾一組，就能並排比較。</h2>
      <h2 v-else-if="!common">這幾組沒有共同的{{ AXES[axis] }}。換個角度比較看看。</h2>
      <h2 v-else>各組共有的{{ AXES[axis] }}，估計值四捨五入後都相同。</h2>
      <span>每欄是樹上打勾的一組。長條越長，這組的估計分數越高。點長條進入該組，看單曲名次。<template v-if="axis === 0">點參賽方法會把它換到第一個比較位置。</template></span>
    </div>
    <div class="selectors">
      <div class="switch" role="group" aria-label="摘要維度">
        <button v-for="(name,i) in AXES" :key="i" :aria-pressed="axis === i" @click="axis = i">按{{ name }}看</button>
      </div>
      <label><input v-model="deviations" type="checkbox"> 看估計誤差</label>
    </div>
    <p v-if="deviations" class="minor">細線表示把中間一半的實際偏差加回估計值後的範圍，黑點是加回偏差中位數的位置。線越長，組內差異越大。</p>
    <div class="table-wrap">
      <table :style="{ minWidth: (100 + profiles.length * 118) + 'px' }">
        <thead><tr>
          <th>{{ AXES[axis] }}</th>
          <th v-for="n in profiles" :key="n.path" :style="{ '--tone': tone(n) }">
            <i class="dot"></i> {{ label(n) }}
            <small v-if="deviations">未解釋 {{ (100 * n.summary.unexplained).toFixed(1) }}%</small>
          </th>
        </tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.i" :class="{ current:row.current }">
            <th scope="row">{{ row.title }}<small v-if="row === gap?.row">最大差距</small></th>
            <td v-for="(c, j) in row.cells" :key="j">
              <button v-if="c" :style="{ '--tone': tone(c.node) }" :aria-label="label(c.node) + ' ' + row.title + ' ' + Math.round(100*c.v)"
                :disabled="c.disabled" :title="c.disabled ? '這是利用已知答案算出的參考版本' : ''"
                @click="emit('pick', axis, row.i, c.node)">
                <span class="bar"><i :style="{ width: scale(c.v) }"></i>
                  <template v-if="deviations">
                    <b :style="{ left: scale(c.q1), right: scale(1-c.q3) }"></b>
                    <em :style="{ left: scale(c.med) }"></em>
                  </template>
                </span>
                {{ Math.round(100 * c.v) }}
              </button>
              <span v-else>—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="minor">數字是分群模型估計的平均百分位。「—」表示這組沒有該項目。底色標出你選的{{ AXES[axis] }}。</p>
  </section>
</template>

<style scoped>
.table-wrap { overflow:auto; max-height:310px; margin-top:8px; }
thead th { position:sticky; top:0; background:var(--surface-1); z-index:1; }
tbody th { width:127px; overflow-wrap:anywhere; }
small { display:block; }
tbody small { color:var(--accent); }
button { font-size:.79rem; }
td button { display:flex; align-items:center; gap:6px; width:100%; padding:4px; background:transparent; border:1px solid transparent; }
td button:enabled:hover { border-color:var(--tone); }
td button:disabled { opacity:1; }
.current { background:var(--tint); }
.bar { flex:1; position:relative; display:block; height:10px; background:var(--grid); }
.bar i { display:block; height:100%; background:var(--tone); }
.bar b, .bar em { position:absolute; top:50%; height:1.5px; background:#101923; box-shadow:0 0 0 .6px white; }
.bar em { border-radius:50%; width:6px; height:6px; transform:translate(-50%, -50%); }
</style>
