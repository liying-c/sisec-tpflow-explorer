<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import { loadFrames } from './api.js'
import { UNITS } from './partitions.js'
import { useExplorer } from './useExplorer.js'
import { EXAMPLES, LABELS, MIX_METRICS, METRIC_INFO, methodName, metricTitle } from './guide.js'
import ReadingGuide from './components/ReadingGuide.vue'
import { CATEGORIES } from './series.js'
import { tip } from './tooltip.js'
import PartitionTree from './components/PartitionTree.vue'
import GroupLens from './components/GroupLens.vue'
import MethodPair from './components/MethodPair.vue'
import SmallMultiples from './components/SmallMultiples.vue'
import Timeline from './components/Timeline.vue'
import PatternBars from './components/PatternBars.vue'

const {
  stage, root, path, focus, nodes, groups, groupMode, label, select, split, undo, reset, load,
  compare, toggleCompare, profiles, slice, scores, view, track, song, metric, tools, visibleMetrics, toolChoices,
  chooseMetric, chooseTool, chooseTrack, localPair, otherMetric, choosePair, baseline, hasMix, showMix, busy, error, info,
} = useExplorer()
const tabs = computed(() => ({ rank: visibleMetrics.value.length === 4 ? '名次四宮格' : '看名次', grid: '評分熱圖', time: '逐秒看', profile: '比較各組' }))
const comparison = computed(() => scores.value.winners(focus.value.idx[1], tools.value, metric.value, otherMetric.value))
const examples = computed(() => EXAMPLES.map(id => slice.value.tracks.find(t => t.track_id === id)).filter(Boolean))
const ranks = computed(() => scores.value.ranking(track.value, metric.value))
const activeSystems = computed(() => tools.value.map(name => stage.value.systems.findIndex(s => s.system === name)))
const activeMetrics = computed(() => {
  const keys = showMix.value ? MIX_METRICS : view.value === 'time' ? [metric.value] : [metric.value, otherMetric.value]
  return keys.filter(Boolean).map(m => stage.value.metrics.indexOf(m))
})
const rows = computed(() => [...tools.value, 'MIX'].flatMap((system, slot) => {
  if (!system || !ranks.value.has(system)) return []
  const name = methodName(system)
  return [{ system, name, slot, color: ['var(--a)', 'var(--b)', 'var(--mix)'][slot], ...ranks.value.get(system) }]
}))
const frames = shallowRef(null), frameError = ref(false)
watch([view, track, stage], async ([v, id, data], prev, onCleanup) => {
  frames.value = null
  frameError.value = false
  if (!data || v !== 'time' || !data.tracks.some(t => t.track_id === id)) return
  let active = true
  onCleanup(() => { active = false })
  try {
    const next = await loadFrames(id)
    if (active) frames.value = next
  } catch {
    if (active) frameError.value = true
  }
}, { immediate: true })

const guide = ref(null)
const settings = ref(null), pending = ref([])
function configure() {
  pending.value = stage.value.categories.slice()
  settings.value.showModal()
}
function filter() {
  settings.value.close()
  if (pending.value.slice().sort().join() !== stage.value.categories.slice().sort().join()) load(pending.value)
}
function restart(mode, k) {
  split(mode, k, true)
}
function usePoint(name) {
  if (toolChoices.value.some(s => s.system === name)) chooseTool(0, name)
}
function viewItem(axis, key, node) {
  // 不同分支可包含同一項評分。點長條一定要進入長條所屬的節點。
  if (focus.value.path !== node.path) select(node.path)
  if (axis === 1) chooseTrack(stage.value.tracks[key].track_id)
  if (axis === 2) chooseMetric(stage.value.metrics[key])
  if (axis === 0) usePoint(stage.value.systems[key].system)
  view.value = 'rank'
}
function viewTrack(id) {
  chooseTrack(id)
  if (view.value === 'profile') view.value = 'rank'
}
function viewTab(next) {
  if (!['rank','grid'].includes(next)) baseline.value = false
  view.value = next
}
</script>

<template>
  <main>
    <header>
      <div class="masthead">
        <span>SiSEC 2018 <span class="divider">/</span> 人聲分離實驗室</span>
        <nav>
          <button v-if="stage" @click="configure">資料與分組原理</button>
          <button :disabled="busy" @click="reset">回到範例</button>
        </nav>
      </div>
      <h1>去掉伴奏，還能保留人聲的立體感嗎？</h1>
      <ReadingGuide ref="guide" />
    </header>
    <p v-if="error" role="alert" class="notice">{{ error }} <button @click="reset">重新載入</button></p>
    <p v-if="!root && busy" role="status">正在讀取 50 首歌的人聲評分並分組…</p>
    <div v-if="root" class="workspace" :aria-busy="busy">
      <PartitionTree id="groups" :nodes="nodes" :focus="focus" :root="root" :label="label"
        :active-tools="activeSystems" :tools="tools" :active-track="stage.tracks.findIndex(t => t.track_id === track)"
        :active-metrics="activeMetrics" :compare="compare" :profile="view === 'profile'" :busy="busy"
        @select="select" @split="split" @restart="restart" @undo="undo" @compare="toggleCompare">
        <p v-if="busy || info" class="notice" role="status">{{ busy ? '正在分組…' : info }}</p>
        <p class="scope">目前範圍<br><strong>{{ slice.systems.length }} {{ UNITS[0] }} · {{ slice.tracks.length }} {{ UNITS[1] }} · {{ slice.metrics.length }} {{ UNITS[2] }}</strong></p>
        <a class="mobile-link" href="#compare">看這組的結果 ↑</a>
      </PartitionTree>
      <article id="compare">
        <div v-if="path" class="scope-line">
          <span>只看「{{ label(focus) }}」</span>
          <button @click="select('')">回到全部</button>
        </div>
        <MethodPair v-if="view !== 'profile'" :stage="stage" :tools="tools" :choices="toolChoices" :local-pair="localPair" @choose="chooseTool" />
        <div class="choice">
          <strong>選一首歌</strong>
          <div class="choices">
            <button v-for="t in examples" :key="t.track_id" :aria-pressed="track === t.track_id" @click="viewTrack(t.track_id)">{{ t.title }}</button>
            <label class="song-list">{{ examples.includes(song) ? '選其他歌' : song.title }} ▾
              <select aria-label="歌曲清單" :value="track" @change="viewTrack($event.target.value)">
                <option v-for="t in slice.tracks" :key="t.track_id" :value="t.track_id">{{ t.title }} · {{ t.artist }}</option>
              </select>
            </label>
          </div>
        </div>
        <div class="view-head">
          <div class="switch" role="group" aria-label="查看同一批資料">
            <button v-for="(title, key) in tabs" :key="key" :aria-pressed="view === key" @click="viewTab(key)">{{ title }}</button>
          </div>
          <a class="mobile-link" href="#groups">切換分組 ↓</a>
        </div>
        <SmallMultiples v-if="view === 'rank' || view === 'grid'" :stage="slice" :groups="groups" :mode="groupMode"
          :tools="tools" :metric="metric" :other-metric="otherMetric" :scores="scores" :song="song" :comparison="comparison"
          :heat="view === 'grid'" :has-mix="hasMix" :show-mix="showMix" @explain="guide.open($event)" @mix="baseline = $event" @pair="choosePair" @track="chooseTrack" />
        <div v-else-if="view === 'time'" class="time">
          <div class="choice">
            <strong>逐秒評分</strong>
            <div class="choices metric-buttons">
              <button v-for="m in visibleMetrics" :key="m" :aria-pressed="metric === m" @click="chooseMetric(m)">
                {{ metricTitle(m) }}<small>{{ METRIC_INFO[m].plain }}</small>
              </button>
            </div>
          </div>
          <p class="minor">線越高，這一秒的「{{ metricTitle(metric) }}」分數越好。拖曳可放大，雙擊還原。<button class="text-action" aria-haspopup="dialog" @click="guide.open(metric)">看評分定義</button></p>
          <Timeline v-if="frames" :frames="frames" :systems="rows" target="vocals" :metric="metric" :track-label="song.title" />
          <p v-else>{{ frameError ? '這首歌的逐秒資料無法載入，請換歌或切回名次。' : '讀取逐秒分數…' }}</p>
        </div>
        <PatternBars v-else :profiles="profiles" :stage="stage" :label="label" :tools="tools"
          :song="song" :metric="metric" :mode="groupMode" @pick="viewItem" />

        <details v-if="view !== 'profile'" class="tools">
          <summary>查看這首歌的原始分數</summary>
          <p class="minor">代號來自評測資料。每列只比較同一項分數，單位為 dB，越高越好。</p>
          <table>
            <thead><tr><th>〈{{ song.title }}〉</th><th v-for="row in rows" :key="row.system">{{ row.system }}</th></tr></thead>
            <tbody><tr v-for="m in visibleMetrics" :key="m">
              <th>{{ LABELS[m] }} · {{ m }}</th>
              <td v-for="row in rows" :key="row.system">{{ Number.isFinite(scores.raw(row.system, track, m)) ? scores.raw(row.system, track, m).toFixed(3) : '—' }}</td>
            </tr></tbody>
          </table>
        </details>
        <GroupLens v-if="view !== 'profile'" :stage="stage" :focus="focus" :groups="groups" :mode="groupMode" :label="label" :scores="scores"
          :tools="tools" :song="song" :metric="metric" :ranks="ranks" :other-metric="otherMetric" :show-mix="showMix"
          :comparison="comparison" :time="view === 'time'" @track="viewTrack" @select="select" @tool="usePoint" />
      </article>
    </div>
    <footer>1151 VIS 期末專案　·　<a href="https://github.com/sigsep/sigsep-mus-2018">SiSEC 評測資料</a>　·　<a href="https://dongyu.tech/resource/paper/2018_tpflow_vis.pdf">TPFlow 原論文</a>　·　<a href="https://github.com/liying-c/sisec-tpflow-explorer">GitHub</a></footer>
    <dialog ref="settings" aria-labelledby="how-title">
      <template v-if="stage">
        <div class="masthead"><h2 id="how-title">這些結果從哪裡來？</h2><button @click="settings.close()">關閉</button></div>
        <p>SiSEC 2018 提供 50 首歌的評分。每首歌都有單獨的人聲軌可以當作答案。每首歌有 31 個評測版本，包含 25 個參賽版本、5 個用已知答案算出的參考版本，以及未分離的原曲 MIX。每個評測版本都跟這條人聲軌比較。</p>
        <p>「看原曲 MIX」可以先看什麼都不分離會得到幾分。改用橫看或直看時，原曲仍是對照，只比較兩種分離方法誰領先。</p>
        <h3>為什麼分在一起？</h3>
        <p>以歌曲為例。把每首歌在各個評測版本和各項評分上的表現排在一起，TPFlow 會找出表現相似的歌。選一組可以再分，切到「比較各組」就能檢查它們像在哪裡。</p>
        <p>分組看的是這批資料的全部評測版本。藍色和橘色標出正在比較的兩種方法，灰色原曲留作對照。橫讀上排，比較去伴奏與保留人聲的左右位置。直讀每一欄，檢查同組評分在單首歌上是否也由同一方法領先。改變讀法不會改變分組。</p>
        <details>
          <summary>分析方法與限制</summary>
          <p>評測版本 × 歌曲 × 評分構成三維資料。每項分數先各自換成全資料的百分位，缺值用 0.5 補入分群模型。用連續三次 rank-one 分解的加權向量做特徵，再沿指定維度做 k-means。各群分別重做 rank-one 摘要，呈現預測值和偏差。自動選擇使用誤差降幅，可能偏向項目較少的維度。</p>
          <p>名次與比較用原始逐曲分數，平手和缺分不計入兩項皆能分出高下的歌曲數。評分是訊號量測，並不等同聽眾的偏好。若歌曲缺少人聲，這些指標也未必有聽覺意義。</p>
        </details>
        <h3>納入哪些評測版本？</h3>
        <label v-for="c in CATEGORIES" :key="c.key" class="filter"><input type="checkbox" v-model="pending" :value="c.key"> {{ c.key === 'oracle' ? '原曲與五個參考版本' : c.name }}</label>
        <button :disabled="!pending.length || busy" @click="filter">套用並重新分組</button>
      </template>
    </dialog>
    <div v-if="tip.show" class="tooltip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }" v-html="tip.html"></div>
  </main>
</template>
