<script setup>
import { computed, ref, watch } from 'vue'
import { AXES, UNITS, tone } from '../partitions.js'

const props = defineProps({
  root: Object, nodes: Array, focus: Object, label: Function, busy: Boolean, compare: Array, profile: Boolean,
  activeTrack: Number, activeMetrics: Array, activeTools: Array, tools: Array,
})
const emit = defineEmits(['select', 'split', 'undo', 'compare', 'restart'])
const mode = ref(2), k = ref(2)
const refine = ref(false)
watch(() => props.focus, n => {
  refine.value = false
  mode.value = n.mode ?? [2, 1, 0].find(i => n.idx[i].length >= 2) ?? null
  k.value = n.children.length || 2
}, { immediate: true })
const active = computed(() => props.root.mode)
const explanation = [
  '把分數起伏相似的評測版本放在一起。原曲 MIX 也算一個評測版本。',
  '把各評測版本得分相似的歌放在一起。點組名就能只看這些歌。',
  'TPFlow 把分數起伏相近的評分放在一起。選一組可以只看組內評分。',
]
const parent = n => props.nodes.find(p => p.path === n.path.slice(0, -1))
const summary = computed(() => props.focus.children.length ? props.focus : parent(props.focus))
function stems(n) {
  const offsets = []
  for (let a = parent(n), d = 1; a?.path && d < 4; a = parent(a), d++) {
    if (parent(a).children.at(-1) !== a) offsets.push(-10 - 16 * d)
  }
  return offsets
}
const axis = n => parent(n).mode
const size = n => {
  const m = n.path ? axis(n) : n.mode ?? 1
  return n.idx[m].length + ' ' + UNITS[m]
}
function contains(node) {
  if (!node.path) return ''
  if (!node.idx[1].includes(props.activeTrack) || !node.idx[2].some(i => props.activeMetrics.includes(i))) return ''
  const m = axis(node)
  if (m === 1) return node.idx[m].includes(props.activeTrack) ? '這首歌' : ''
  if (m === 2) return node.idx[m].filter(i => props.activeMetrics.includes(i)).length === 2 ? '兩項都在這組' : '比較中'
  return props.activeTools.map((index, i) => node.idx[0].includes(index) ? props.tools[i] : '').filter(Boolean).join('、')
}
function chooseAxis(m) {
  if (active.value === m) emit('select', '')
  else emit('restart', m, m === 2 ? 2 : 3)
}
</script>

<template>
  <aside class="tree" aria-label="TPFlow 分組樹">
    <h2>把什麼分組？ <small>TPFlow</small></h2>
    <div class="switch" role="group" aria-label="從全部資料開始分組">
      <button v-for="m in [1, 0, 2]" :key="m" :aria-pressed="active === m" :disabled="busy"
        @click="chooseAxis(m)">{{ AXES[m] }}</button>
    </div>
    <p class="aside-note">{{ explanation[active] || '從上方選一項，開始為這批資料分組。' }}</p>
    <p v-if="nodes.some(n => n.path && n.children.length)" class="aside-note">切換上方的分組方式會從全部資料重新開始。</p>
    <p v-if="profile" class="compare-note">勾選想並排比較的組別，最多四組。</p>
    <div class="branches" aria-label="分組結果">
      <div v-for="n in nodes" :key="n.path" class="branch" :class="{ child: n.path, last: n.path && parent(n).children.at(-1) === n }"
        :style="{ '--depth': Math.min(4, n.path.length), '--tone': tone(n) }">
        <i v-for="x in stems(n)" :key="x" class="stem" :style="{ left: x + 'px' }"></i>
        <input v-if="profile" type="checkbox" :aria-label="'比較' + label(n)" :checked="compare.includes(n.path)"
          :disabled="compare.includes(n.path) ? compare.length === 1 : compare.length === 4" @change="emit('compare', n.path)" />
        <button class="node-button" :aria-pressed="n.path === focus.path" :disabled="busy" @click="emit('select', n.path)">
          <span class="node-line">
            <strong>{{ n.path ? label(n) : '全部資料' }}</strong>
            <span v-if="n.path" class="dot" aria-hidden="true"></span>
          </span>
          <span class="node-sub">{{ size(n) }}<span v-if="n.mode !== null"> · 依{{ AXES[n.mode] }}分 {{ n.children.length }} 組</span>
            <em v-if="contains(n)">{{ contains(n) }}</em>
          </span>
        </button>
      </div>
    </div>
    <div class="tree-controls">
      <button :aria-expanded="refine" :disabled="busy" @click="refine = !refine">
        {{ focus.children.length ? '調整分組' : '繼續分這一組' }} {{ refine ? '−' : '＋' }}
      </button>
      <button v-if="root.children.length" :disabled="busy" @click="emit('undo')">合併回去</button>
    </div>
    <div v-if="refine" class="refine">
      <p v-if="focus.children.length">重新分組會取代這一組下面的分支。</p>
      <label>依
        <select v-model="mode" aria-label="再分組的依據">
          <option v-for="(title, i) in AXES" :key="i" :value="i" :disabled="focus.idx[i].length < 2">{{ title }}</option>
          <option :value="null">自動選擇</option>
        </select>
      </label>
      <label>分成
        <select v-model="k" aria-label="群數">
          <option v-for="n in [2,3,4]" :key="n" :value="n" :disabled="mode !== null && focus.idx[mode].length < n">{{ n }} 組</option>
        </select>
      </label>
      <button :disabled="busy || (mode !== null && focus.idx[mode].length < k)" @click="emit('split', mode, k)">{{ focus.children.length ? '重新分組' : '確認分組' }}</button>
    </div>
    <slot />
    <details v-if="summary?.reductions" class="diagnostic">
      <summary>分組後，摘要準了多少？</summary>
      <p>把同一批資料分成 {{ summary.children.length }} 組，分別做摘要。相較只用一份摘要，估計誤差減少了</p>
      <p v-for="r in summary.reductions" :key="r.mode" :class="{ chosen: r.mode === summary.mode }">
        按{{ AXES[r.mode] }}分　{{ (r.reduction * 100).toFixed(1) }}% {{ r.mode === summary.mode ? '（目前）' : '' }}
      </p>
      <p>誤差指摘要跟實際分數的差距，跟分離人聲的好壞無關。</p>
    </details>
  </aside>
</template>

<style scoped>
.tree { padding: 20px; background: var(--side); border-right: 1px solid var(--grid); min-width: 0; }
.tree h2 { margin: 0 0 10px; font-size: 1rem; }
.tree h2 small { float:right; font-size:.76rem; color:var(--text-muted); line-height:24px; }
.diagnostic { margin-top:14px; color:var(--text-secondary); font-size:.8rem; }
.diagnostic p { margin:6px 0; }
.diagnostic .chosen { color:var(--accent); font-weight:650; }
.switch { width: 100%; }
.switch button { flex: 1; white-space: nowrap; }
.aside-note, .refine p, .compare-note { color: var(--text-secondary); font-size: .83rem; line-height: 1.65; margin: 10px 0 14px; }
.compare-note { color: var(--accent); }
.branches { max-height: 425px; overflow: auto; padding: 3px; margin: 0 -3px; }
.branch { display:flex; gap: 4px; align-items: center; margin-left: calc(var(--depth) * 16px); position: relative; }
.branch.child { padding-top: 7px; }
.child::before { content:''; position:absolute; left:-10px; top:0; height:55%; width:10px;
  border-left: 1px solid var(--connector); border-bottom: 1px solid var(--connector); border-radius: 0 0 0 5px; }
.child:not(.last)::after, .stem { content:''; position:absolute; left:-10px; top:0; height:100%; border-left:1px solid var(--connector); pointer-events:none; }
.node-button { text-align: left; flex: 1; min-width: 0; padding: 9px 11px; border-radius: 8px; border-left: 3px solid var(--tone); }
.node-button[aria-pressed=true] { border-color:var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background:var(--tint); }
.node-line, .node-sub { display:flex; justify-content: space-between; gap: 5px; align-items: center; }
.node-line strong { overflow-wrap:anywhere; font-size: .87rem; }
.node-sub { font-size:.77rem; color:var(--text-secondary); margin-top:3px; flex-wrap: wrap; }
.node-sub em { margin-left: auto; color:var(--accent); font-size:.72rem; font-style:normal; font-weight:600; }
.tree-controls, .refine { display:flex; align-items:center; gap:6px; margin-top:12px; flex-wrap:wrap; }
.tree-controls button { font-size:.78rem; padding:5px 8px; }
.refine { font-size: .8rem; padding-bottom:6px; }
.refine p { margin:0; }
.refine select { max-width:110px; font-size:.8rem; }
@media (max-width:800px) {
  .tree { border:0; border-top:1px solid var(--grid); padding:16px; }
}
</style>
