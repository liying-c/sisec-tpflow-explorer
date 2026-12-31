<script setup>
import { computed, ref, watch } from 'vue'
import { api } from '../api.js'
import { EXAMPLES, LABELS, QUESTIONS, TOOLS, compareSong, countChanges, guideLayout, rankOf } from '../guide.js'
import ScoreMatrix from './ScoreMatrix.vue'

const props = defineProps({
  stage: { type: Object, required: true },
  raw: { type: Function, required: true },
  color: { type: Function, required: true },
  selected: { type: Set, required: true },
  selectedTrack: { type: String, default: '' },
})
const emit = defineEmits(['select', 'setTrack', 'resetCategories', 'compareTime'])
const names = computed(() => props.stage.systems.map(s => s.system))
const hasMix = computed(() => names.value.includes('MIX'))
const canCompare = computed(() => TOOLS.every(s => names.value.includes(s)))
const examples = computed(() => EXAMPLES.map(id => props.stage.tracks.find(t => t.track_id === id)).filter(Boolean))
const song = computed(() => props.stage.tracks.find(t => t.track_id === props.selectedTrack))
const lastSong = ref('')
watch(song, t => { if (t) lastSong.value = t.track_id }, { immediate: true })
const preferredRow = defineModel('row', { type: String, required: true })
const focus = computed({
  get: () => names.value.includes(preferredRow.value) ? preferredRow.value : names.value[0],
  set: system => { preferredRow.value = system },
})
function showSong() {
  emit('setTrack', lastSong.value || examples.value[0]?.track_id || props.stage.tracks[0].track_id)
}
function pickTrack(id) {
  emit('setTrack', props.selectedTrack === id ? '' : id)
}

const lookup = computed(() => new Map(props.stage.tracks.map(t => [t.track_id, compareSong(props.raw, t.track_id)])))
const comparisons = computed(() => {
  const [left, right, bottomLeft, bottomRight] = layout.value.order
  const pairs = [['上排', left, right]]
  if (layout.value.paired) pairs.push(['左欄', left, bottomLeft], ['右欄', right, bottomRight])
  return pairs.map(([label, a, b]) => ({ label, a, b, ...countChanges(lookup.value.values(), a, b) }))
})
const current = computed(() => lookup.value.get(props.selectedTrack))
const rank = (name, metric) => rankOf(props.stage.anchor, name, metric)
const db = value => Number.isFinite(value) ? value.toFixed(3) : '—'
function readout(metric) {
  if (!song.value) {
    const n = rank(focus.value, metric)
    return focus.value + (n ? ' 第 ' + n + ' 名' : ' 無分數')
  }
  const winner = current.value[metric].winner
  return !winner ? '無法比較' : winner === '=' ? '平手' : '工具 ' + winner + ' 領先'
}

// 導覽與圖 7 共用後端，但導覽不改動使用者在圖 7 建好的樹。
const groups = ref([])
const failed = ref(false)
const attempts = ref(0)
const layout = computed(() => guideLayout(groups.value))
function split(stage, mode, k) {
  const idx = [stage.systems, stage.tracks, stage.metrics].map(axis => axis.map((_, i) => i))
  return api.split({ ...stage.scope, idx, mode, k })
}
watch([() => props.stage, attempts], async ([stage], _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  groups.value = []
  failed.value = false
  try {
    const result = await split(stage, 2, 2)
    if (!active) return
    if (result.ok) groups.value = result.children.map(c => c.idx[2].map(i => stage.metrics[i]))
    else failed.value = true
  } catch {
    if (active) failed.value = true
  }
}, { immediate: true })

const columnNote = computed(() => {
  if (!song.value || !canCompare.value || !layout.value.paired) return ''
  const [left, right, belowLeft, belowRight] = layout.value.order
  function explain(side, top, bottom) {
    const a = current.value[top].winner, b = current.value[bottom].winner
    if (!a || !b || a === '=' || b === '=') return side + '欄有平手或缺值'
    return side + '欄' + (a === b ? '兩項都是 ' + a + ' 領先' :
      '的「' + LABELS[top] + '」由 ' + a + ' 領先，「' + LABELS[bottom] + '」換成 ' + b + ' 領先')
  }
  const winners = layout.value.order.map(m => current.value[m].winner)
  if (['A', 'B'].includes(winners[0]) && winners.every(w => w === winners[0])) {
    return '這首歌四項都由 ' + winners[0] + ' 領先。換一首歌，結果還會一樣嗎？'
  }
  return explain('左', left, belowLeft) + '。' + explain('右', right, belowRight) + '。'
})

// 展開時才查詢系統分群。同群只代表得分模式相近，可以再逐項檢查。
const explore = ref(false)
const peers = ref(null)
watch([() => props.stage, explore], async ([stage, open], _, onCleanup) => {
  peers.value = null
  if (!hasMix.value) { explore.value = false; return }
  if (!open) return
  let active = true
  onCleanup(() => { active = false })
  try {
    const result = await split(stage, 0, 3)
    if (!active) return
    const mix = names.value.indexOf('MIX')
    const group = result.children?.find(c => c.idx[0].includes(mix))
    peers.value = group ? group.idx[0].map(i => names.value[i]) : []
  } catch {
    if (active) peers.value = []
  }
})
</script>

<template>
  <figure class="guide" aria-labelledby="guide-question">
    <div class="actions" role="group" aria-label="選擇讀法與歌曲">
      <div class="seg">
        <button :class="{ on: !song }" :aria-pressed="!song" @click="emit('setTrack', '')">↔　橫看 {{ stage.tracks.length }} 首歌</button>
        <button :class="{ on: !!song }" :aria-pressed="!!song" @click="showSong">↕　直看一首歌</button>
      </div>
      <div class="songs">
        <button v-for="t in examples" :key="t.track_id" :aria-pressed="selectedTrack === t.track_id"
          @click="emit('setTrack', t.track_id)">{{ t.title }}</button>
        <label class="song-menu">全部曲目
          <select aria-label="選擇歌曲" :value="selectedTrack" @change="emit('setTrack', $event.target.value)">
            <option value="">返回橫看 {{ stage.tracks.length }} 首歌</option>
            <option v-for="t in stage.tracks" :key="t.track_id" :value="t.track_id">{{ t.title }} · {{ t.artist }}</option>
          </select>
        </label>
      </div>
    </div>
    <p v-if="!hasMix || !canCompare" class="notice">
      目前篩選未包含{{ !hasMix ? '原曲 MIX' : '' }}{{ !hasMix && !canCompare ? '和' : '' }}{{ !canCompare ? '範例工具 JY3、TAK1' : '' }}。
      <button @click="emit('resetCategories'); focus = 'MIX'">恢復全部類別</button>
    </p>
    <h2 id="guide-question" aria-live="polite">
      <template v-if="song && canCompare && layout.paired">〈{{ song.title }}〉同一欄的兩項評分，會選出同一個工具嗎？</template>
      <template v-else-if="song">〈{{ song.title }}〉同一首歌，各項評分有什麼差別？</template>
      <template v-else-if="focus === 'MIX'">原曲連伴奏都沒拿掉，為什麼有一項能拿第一？</template>
      <template v-else>{{ focus }} 去除伴奏和避免新增瑕疵的表現一樣好嗎？</template>
    </h2>
    <div class="key">
      <span v-if="song">
        <b>{{ layout.paired ? '同欄的指標屬於同一群' : '細框標出同一首歌' }}</b>
        <template v-if="canCompare">　圓圈標出 A（JY3）和 B（TAK1）</template>
        <template v-if="hasMix">　短線標出原曲 MIX</template>
      </span>
      <label v-else><b>先看上排</b>　細框標出
        <select v-model="focus" aria-label="橫看哪個系統">
          <option v-for="s in names" :key="s" :value="s">{{ s === 'MIX' ? '原曲 MIX' : s }}</option>
        </select>
        　每列一個系統，每欄一首歌
      </label>
      <span class="scale">百分位低<i :style="{ background: 'linear-gradient(to right,' + [0,.25,.5,.75,1].map(color).join(',') + ')' }"></i>高</span>
    </div>

    <div class="quad" :class="{ across: !song, down: song && layout.paired }">
      <section v-for="m in layout.order" :key="m" class="tile" :data-metric="m">
        <h3><span>{{ QUESTIONS[m] }} <small>{{ m }}</small></span>
          <strong v-if="!song || canCompare">{{ readout(m) }}</strong>
        </h3>
        <ScoreMatrix :stage="stage" :metric="m" :color="color" :selected="selected" :track="selectedTrack" :focus="focus"
          @select="emit('select', $event)" @select-track="pickTrack" />
      </section>
    </div>
    <figcaption>
      <p v-if="song" class="ranking">細框標出同一首歌，各項分數越高越好。<template v-if="hasMix && canCompare">MIX 保留原曲，只有 A 和 B 比高低。</template></p>
      <p v-else class="ranking">名次依 {{ stage.tracks.length }} 首歌的分數中位數計算，包含目前 {{ names.length }} 個系統與基準。藍色表示各項分數的相對高低。</p>
      <p class="finding" role="status">
        <template v-if="song && columnNote">{{ columnNote }}</template>
        <template v-else-if="!song && focus === 'MIX'">MIX 沒有加工，幾乎沒新增怪聲，伴奏卻全都還在。少了瑕疵，不代表人聲分得乾淨。</template>
        <template v-else-if="!song">先比較上排的兩個名次，看看 {{ focus }} 去掉伴奏的表現和減少怪聲的表現是否相近。</template>
        <template v-else>同一位置的格子，都對應同一個系統在同一首歌的評分。</template>
        <button v-if="!song && canCompare && examples.length" class="try-song" @click="emit('setTrack', examples[0].track_id)">接著直看〈{{ examples[0].title }}〉</button>
      </p>
      <p v-if="layout.paired" class="method"><strong>為什麼排成四宮格？</strong> 橫看上排，比較「拿掉伴奏」和「避免怪聲」。直看時，每欄是 TPFlow 找出的一組指標。它們在許多系統和歌曲上的分數起伏相近，單首歌仍可能有例外。</p>
      <p v-else-if="failed" class="method">暫時無法取得分群，先看四項分數。<button @click="attempts++">重試分群</button></p>
      <p v-else-if="groups.length" class="method">目前兩群是 {{ groups.map(g => g.join('、')).join(' 和 ') }}，無法按上排問題配成兩欄，所以不畫分群外框。</p>
      <p v-else class="method">正在比較各項評分的變化…</p>
    </figcaption>

    <details v-if="song && (canCompare || hasMix)">
      <summary>查看〈{{ song.title }}〉的原始分數{{ hasMix ? '，含未分離的 MIX' : '' }}</summary>
      <table>
        <caption>單位為 dB。每一列只比較同一項評分。</caption>
        <thead><tr>
          <th>評分</th><th v-if="canCompare">A（JY3）</th><th v-if="canCompare">B（TAK1）</th>
          <th v-if="hasMix">MIX</th>
        </tr></thead>
        <tbody>
          <tr v-for="m in layout.order" :key="m">
            <th scope="row">{{ LABELS[m] }} {{ m }}</th>
            <td v-if="canCompare" :class="{ better: current[m].winner === 'A' }">{{ db(current[m].a) }}</td>
            <td v-if="canCompare" :class="{ better: current[m].winner === 'B' }">{{ db(current[m].b) }}</td>
            <td v-if="hasMix">{{ db(current[m].mix) }}</td>
          </tr>
        </tbody>
      </table>
      <a v-if="canCompare" href="#timeline" @click="emit('compareTime')">在圖 4 逐秒比較 A、B{{ hasMix ? ' 與 MIX' : '' }} 的人聲分數</a>
    </details>
    <details v-if="canCompare">
      <summary>換一項評分，兩個工具有幾首歌會互換領先？</summary>
      <p>以 JY3（A）和 TAK1（B）逐曲比較，只統計兩項評分都能分出高下的歌曲。</p>
      <ul>
        <li v-for="c in comparisons" :key="c.label">{{ c.label }}的{{ LABELS[c.a] }}和{{ LABELS[c.b] }}，{{ c.total }} 首中有 <strong>{{ c.changed }} 首</strong>換人領先。</li>
      </ul>
    </details>
    <details>
      <summary>怎麼讀顏色、名次和分群？</summary>
      <p>每列是一個系統或基準，每欄是一首歌。四張圖都依人聲整體還原分數排列，系統由高到低，歌曲由難到易。點格子選歌，點左側的列標連動選取系統。虛線標出已選的系統。</p>
      <p>四項都以分數高為佳。各指標分別用全部系統與歌曲的分數算百分位，再用藍色色階表示。橫看時按各系統的逐曲中位數排名，直看只比較同一項評分的原始 dB 值。MIX 是每一首歌未經分離的版本。</p>
      <p>本頁使用已算好的人聲評分。把「系統 × 歌曲 × 指標」排成三維資料，沿每個方向各取一組數字，相乘來近似原來的百分位。再對剩下的差異重複兩次，讓每個指標都有三個特徵值，用 k-means 分成兩群。<a href="#stage-4">到圖 7 自己分群</a></p>
    </details>
    <details v-if="hasMix" @toggle="explore = $event.target.open">
      <summary>如果改成分系統，誰和原曲 MIX 同群？</summary>
      <p v-if="!peers">正在把系統分成三群…</p>
      <p v-else-if="!peers.length">無法取得系統分群，請收合後重試。</p>
      <template v-else>
        <p>把系統分成三群，下面是 MIX 所在的那一群。看最後一欄，即使整體模式相近，個別指標的名次仍可能相差很大。只有 MIX 已知完全沒做分離。</p>
        <table>
          <caption>各項名次，與目前 {{ names.length }} 個系統及基準比較</caption>
          <thead><tr><th>系統</th><th>去伴奏 SIR</th><th>少瑕疵 SAR</th><th>整體 SDR</th><th>立體聲 ISR</th></tr></thead>
          <tbody>
            <tr v-for="s in peers" :key="s" :class="{ selected: selected.has(s) }">
              <th scope="row"><button :aria-pressed="selected.has(s)" @click="emit('select', s)">{{ s }}</button></th>
              <td v-for="m in Object.keys(QUESTIONS)" :key="m">{{ rank(s, m) ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </details>
  </figure>
</template>

<style scoped>
.guide { --accent: light-dark(#096359, #7bdcca); --gap: 12px; margin: 12px 0 0; scroll-margin-top: 14px; }
.actions, .songs, .key, .tile h3, .scale { display: flex; flex-wrap: wrap; align-items: center; }
.actions, .key, .tile h3 { justify-content: space-between; gap: 6px 10px; }
.actions { padding-block: 9px; border-block: 1px solid var(--grid); margin-bottom: 10px; }
.seg button { font-size: .94rem; padding: 7px 14px; font-weight: 600; }
.songs { gap: 5px; }
.songs button { border-radius: 20px; padding: 6px 11px; }
.songs button[aria-pressed=true] { background: var(--surface-2); border-color: var(--text-primary); font-weight: 600; }
select { font: inherit; font-size: .82rem; padding: 5px; color: var(--text-primary); background: var(--surface-1);
  border: 1px solid var(--grid); border-radius: 5px; }
.song-menu { position: relative; padding: 5px 9px; font-size: .82rem; border: 1px solid var(--grid); border-radius: 6px; }
.song-menu::after { content: ' ▾'; }
.song-menu select { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }
.song-menu:focus-within { outline: 2px solid var(--accent); }
.guide h2 { font-size: 1.18rem; letter-spacing: -.01em; }
.key, .method, .notice, details { font-size: .88rem; color: var(--text-secondary); }
.key { margin: 3px 0 8px; min-height: 31px; }
.key b { color: var(--accent); }
.key select { padding: 2px 3px; }
.scale { gap: 6px; font-size: .78rem; }
.scale i { width: 75px; height: 9px; border-radius: 2px; }
.quad { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(2, 1fr);
  position: relative; gap: var(--gap); }
.tile { padding: 9px 14px 7px; min-width: 0; background: var(--surface-2); border-radius: 8px; }
.tile h3 { font-size: .96rem; margin: 0 0 9px; }
.tile h3 small { font-weight: 500; font-size: .77rem; color: var(--text-secondary); }
.tile h3 strong { font-variant-numeric: tabular-nums; font-size: .9rem; }
.across .tile:nth-child(-n+2) strong, .down .tile strong { color: var(--accent); }
/* 讓外框只標示「要一起讀的兩張圖」，不調換任何格子的位置。 */
.across::before, .down::before, .down::after { content: ''; position: absolute; pointer-events: none;
  border: 2px solid var(--accent); border-radius: 9px; box-sizing: border-box; }
.across::before { inset: 0 0 calc((100% + var(--gap)) / 2); }
.down::before { inset: 0 calc((100% + var(--gap)) / 2) 0 0; }
.down::after { inset: 0 0 0 calc((100% + var(--gap)) / 2); }
.ranking { text-align: right; font-size: .8rem; color: var(--text-secondary); margin: 6px 0 0; }
.try-song { margin-left: 4px; border-color: var(--accent); color: var(--accent); }
.finding { margin: 9px 0 5px; font-size: .96rem; font-weight: 550; }
.method { margin: 4px 0 12px; }
details { border-top: 1px solid var(--grid); padding-block: 9px; }
details p { margin: 8px 0; }
summary, .method strong { color: var(--text-primary); }
caption { text-align: left; font-size: .78rem; }
tbody tr { cursor: auto; }
td { font-variant-numeric: tabular-nums; }
td.better { color: var(--accent); font-weight: 700; }
details a { display: inline-block; margin-top: 8px; }
@media (min-width: 826px) and (max-height: 800px) {
  .actions { margin-bottom: 7px; padding-block: 6px; }
  .guide h2 { font-size: 1.08rem; }
  .key { margin-block: 2px 5px; }
  .tile { padding-block: 6px 8px; }
  .tile h3 { margin-bottom: 5px; }
}
@media (max-width: 825px) {
  .actions { gap: 10px; }
  .tile h3 { display: grid; gap: 2px; font-size: .9rem; }
  .tile h3 strong { font-size: .83rem; }
}
@media (max-width: 620px) {
  .guide { --gap: 6px; margin-top: 12px; }
  .guide h2 { font-size: 1rem; }
  .seg button, .songs button, .song-menu { padding: 5px 7px; font-size: .76rem; }
  .tile { padding: 8px; }
  .ranking { text-align: left; }
  .tile h3 { align-content: space-between; font-size: .8rem; }
  .tile h3 > span { display: flex; flex-direction: column; justify-content: space-between; }
  .tile h3 small { display: block; font-size: .71rem; }
  .tile h3 strong { font-size: .77rem; }
  th, td { padding: 4px; font-size: .7rem; }
}
@media (max-width: 380px) {
  .tile h3 > span { min-height: 4.5em; }
}
</style>
