<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import { loadFrames } from './api.js'
import { useExplorer } from './useExplorer.js'
import { EXAMPLES, LABELS, leader } from './guide.js'
import { PREFERENCES } from './partitions.js'
import { CATEGORIES } from './series.js'
import { tip } from './tooltip.js'
import PartitionTree from './components/PartitionTree.vue'
import GroupLens from './components/GroupLens.vue'
import SmallMultiples from './components/SmallMultiples.vue'
import Timeline from './components/Timeline.vue'
import PatternBars from './components/PatternBars.vue'

const {
  stage, root, path, focus, nodes, groups, groupMode, label, select, split, undo, reset, load,
  compare, toggleCompare, profiles, slice, scores, view, track, song, metric, tools, visibleMetrics, toolChoices,
  chooseMetric, chooseTool, chooseTrack, localPair, busy, error, info,
} = useExplorer()
const tabs = { rank: '看名次', time: '逐秒看', grid: '看所有格子', profile: '比較各組' }
const examples = computed(() => EXAMPLES.map(id => slice.value.tracks.find(t => t.track_id === id)).filter(Boolean))
const ranks = computed(() => scores.value.ranking(track.value, metric.value))
const activeSystems = computed(() => tools.value.map(name => stage.value.systems.findIndex(s => s.system === name)))
const inGroup = name => slice.value.systems.some(s => s.system === name)
const rows = computed(() => [...tools.value, 'MIX'].flatMap((system, slot) => {
  if (!system || !ranks.value.has(system)) return []
  const isOracle = stage.value.systems.find(s => s.system === system)?.category === 'oracle'
  const name = system === 'MIX' ? '原曲' : (isOracle ? '參考 ' : '工具 ') + 'AB'[slot]
  return [{ system, name, slot, color: ['var(--a)', 'var(--b)', 'var(--mix)'][slot], ...ranks.value.get(system) }]
}))
const best = computed(() => leader(...tools.value.map(s => scores.value.raw(s, track.value, metric.value))))
const result = computed(() => {
  if (best.value === '=') return '這一項，兩個版本平手。'
  if (!best.value) return '這組沒有兩個可比較的工具。'
  const winner = rows.value[best.value === 'A' ? 0 : 1].name
  const phrase = { SIR: '留下的伴奏比較少', SAR: '新添的怪聲比較少', SDR: '的結果更接近單獨錄下的人聲', ISR: '保留的人聲位置比較準' }
  return winner + ' ' + phrase[metric.value] + '。'
})
const lesson = computed(() => {
  if (tools.value.some(t => !t)) return '選回上層，或改看全部版本。'
  if (toolChoices.value[0]?.category === 'oracle') return '這裡的 A、B 都利用了已知答案，僅供參考。'
  if (metric.value === 'SAR' && ranks.value.get('MIX')?.rank === 1) {
    return '原曲沒有加工，這項拿第一，伴奏卻全都還在。'
  }
  if (metric.value === 'SIR' && visibleMetrics.value.includes('SAR')) return '但加工也可能產生怪聲。試著換個標準。'
  return { SIR: '這一項只看還剩多少伴奏。', SAR: '這一項只看處理過程多出來的聲音。', SDR: '這項把漏進來的伴奏、怪聲和聲音失真一起考慮。', ISR: '這項比較人聲在左右聲道的分布和原本有多接近。' }[metric.value]
})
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
function viewMetric(m) {
  chooseMetric(m)
  if (view.value === 'profile') view.value = 'rank'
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
      <h1>把歌變成清唱，哪個工具比較好？</h1>
      <p>讓 A 和 B 兩個工具拿掉伴奏。用歌手單獨的人聲當答案，替兩個結果和沒處理的原曲打分數。</p>
    </header>
    <p v-if="error" role="alert" class="notice">{{ error }} <button @click="reset">重新載入</button></p>
    <p v-if="!root && busy" role="status">正在讀取 50 首歌的人聲評分，找出表現相近的歌曲…</p>
    <div v-if="root" class="workspace" :aria-busy="busy">
      <PartitionTree id="groups" :nodes="nodes" :focus="focus" :root="root" :label="label"
        :active-tools="activeSystems" :active-track="stage.tracks.findIndex(t => t.track_id === track)"
        :active-metric="stage.metrics.indexOf(metric)" :compare="compare" :profile="view === 'profile'" :busy="busy"
        @select="select" @split="split" @restart="restart" @undo="undo" @compare="toggleCompare">
        <p v-if="busy || info" class="notice" role="status">{{ busy ? '正在分組…' : info }}</p>
        <p class="scope">目前範圍<br><strong>{{ slice.systems.length }} 個版本 · {{ slice.tracks.length }} 首歌 · {{ slice.metrics.length }} 項評分</strong></p>
        <a class="mobile-link" href="#compare">看這組的結果 ↑</a>
      </PartitionTree>
      <article id="compare">
        <div v-if="path" class="scope-line">
          <span>只看「{{ label(focus) }}」</span>
          <button @click="select('')">回到全部</button>
        </div>
        <p v-if="localPair" role="status" class="minor">這組改用組內的版本比較。A 是 {{ tools[0] || '空缺' }}，B 是 {{ tools[1] || '空缺' }}。</p>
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
        <div class="choice">
          <strong>你更在意</strong>
          <div class="choices">
            <button v-for="m in visibleMetrics" :key="m" :aria-pressed="metric === m" @click="viewMetric(m)">{{ PREFERENCES[m] }}</button>
          </div>
        </div>
        <div v-if="view !== 'profile'" class="finding" role="status" aria-live="polite">
          <h2>〈{{ song.title }}〉{{ result }}</h2>
          <span>{{ lesson }}</span>
          <button v-if="metric === 'SIR' && visibleMetrics.includes('SAR') && best" class="text-action" @click="viewMetric('SAR')">改看怪聲 →</button>
        </div>
        <div class="view-head">
          <div class="switch" role="group" aria-label="查看同一批資料">
            <button v-for="(title, key) in tabs" :key="key" :aria-pressed="view === key" @click="view = key">{{ title }}</button>
          </div>
          <a class="mobile-link" href="#groups">切換分組 ↓</a>
        </div>
        <div v-if="view === 'rank'" class="ranking">
          <div v-for="row in rows" :key="row.system" class="rank-row" :style="{ '--bar': row.color }">
            <span><b>{{ row.name }}</b> <small>{{ row.system === 'MIX' ? '未處理' : row.system }}</small></span>
            <div class="rail"><i v-if="row.rank" :style="{ width: (row.total - row.rank + 1) / row.total * 100 + '%' }"></i></div>
            <strong>{{ row.rank ? '第 ' + row.rank + ' 名' : '缺分' }}</strong>
          </div>
          <p class="minor">這首歌有 {{ rows[0]?.total ?? 0 }} 個版本能比「{{ PREFERENCES[metric] }}」，這裡列出其中 {{ rows.length }} 個。長條越長，名次越前面。<template v-if="ranks.has('MIX') && !inGroup('MIX')">原曲是組外對照。</template></p>
        </div>
        <div v-else-if="view === 'time'" class="time">
          <p class="minor">線越高，這一秒的「{{ LABELS[metric] }}」分數越好。拖曳選擇一段時間，雙擊還原。</p>
          <Timeline v-if="frames" :frames="frames" :systems="rows" target="vocals" :metric="metric" :track-label="song.title" />
          <p v-else>{{ frameError ? '這首歌的逐秒資料無法載入，請換歌或切回名次。' : '讀取逐秒分數…' }}</p>
        </div>
        <SmallMultiples v-else-if="view === 'grid'" :stage="slice" :groups="groups" :mode="groupMode"
          :tools="tools" :metric="metric" :track="track" @metric="chooseMetric" @track="chooseTrack" />
        <PatternBars v-else :profiles="profiles" :stage="stage" :label="label" :tools="tools"
          :song="song" :metric="metric" :mode="groupMode" @pick="viewItem" />

        <details v-if="view !== 'profile'" class="tools">
          <summary>換工具或查看原始分數</summary>
          <div class="selectors">
            <label v-for="(s,i) in tools" :key="i">工具 {{ 'AB'[i] }}
              <select :value="s" :disabled="toolChoices.length < 2" @change="chooseTool(i, $event.target.value)">
                <option v-if="!s" :value="null">無</option>
                <option v-for="choice in toolChoices" :key="choice.system" :value="choice.system">{{ choice.system }}</option>
              </select>
            </label>
          </div>
          <p class="minor">工具代號來自評測資料。每列只比較同一項分數，單位為 dB，越高越好。</p>
          <table>
            <thead><tr><th>〈{{ song.title }}〉</th><th v-for="row in rows" :key="row.system">{{ row.system }}</th></tr></thead>
            <tbody><tr v-for="m in visibleMetrics" :key="m">
              <th><button class="text-action" @click="viewMetric(m)">{{ LABELS[m] }} · {{ m }}</button></th>
              <td v-for="row in rows" :key="row.system">{{ Number.isFinite(scores.raw(row.system, track, m)) ? scores.raw(row.system, track, m).toFixed(3) : '—' }}</td>
            </tr></tbody>
          </table>
        </details>
        <GroupLens v-if="view !== 'profile'" :stage="stage" :focus="focus" :groups="groups" :mode="groupMode" :label="label" :scores="scores"
          :tools="tools" :song="song" :metric="metric" :ranks="ranks"
          @track="viewTrack" @metric="viewMetric" @select="select" @tool="usePoint" />
      </article>
    </div>
    <footer>1151 VIS 期末專案　·　<a href="https://github.com/sigsep/sigsep-mus-2018">SiSEC 評測資料</a>　·　<a href="https://dongyu.tech/resource/paper/2018_tpflow_vis.pdf">TPFlow 原論文</a>　·　<a href="https://github.com/liying-c/sisec-tpflow-explorer">GitHub</a></footer>
    <dialog ref="settings" aria-labelledby="how-title">
      <template v-if="stage">
        <div class="masthead"><h2 id="how-title">這些結果從哪裡來？</h2><button @click="settings.close()">關閉</button></div>
        <p>SiSEC 2018 提供 50 首歌的評分。這裡只看人聲。每首歌有 25 個參賽版本、5 個利用已知答案算出的參考版本，以及原曲 MIX。工具 A、B 預設是 JY3 和 TAK1。</p>
        <h3>為什麼分在一起？</h3>
        <p>以歌曲為例。把每首歌在不同工具、不同評分上的表現排在一起，TPFlow 會找出表現相似的歌。選一組可以再分，切到「比較各組」就能檢查它們像在哪裡。</p>
        <p>分組看的是這批資料的全部版本。藍色 A 和橘色 B 只用來核對兩個版本的逐曲結果，灰色原曲不算勝場。樹上的圓點對應圖表裡的同一組。同組的歌也可能有不同工具勝出。</p>
        <details>
          <summary>分析方法與限制</summary>
          <p>系統 × 歌曲 × 評分構成三維資料。每項分數先各自換成全資料的百分位，缺值用 0.5 補入分群模型。用連續三次 rank-one 分解的加權向量做特徵，再沿指定維度做 k-means。各群分別重做 rank-one 摘要，呈現預測值和偏差。自動選擇使用誤差降幅，可能偏向項目較少的維度。</p>
          <p>名次與勝負用原始逐曲分數，平手和缺分都不算勝場。評分是訊號量測，並不等同聽眾的偏好。若歌曲缺少人聲，這些指標也未必有聽覺意義。</p>
        </details>
        <h3>納入哪些版本？</h3>
        <label v-for="c in CATEGORIES" :key="c.key" class="filter"><input type="checkbox" v-model="pending" :value="c.key"> {{ c.key === 'oracle' ? '原曲與五個參考版本' : c.name }}</label>
        <button :disabled="!pending.length || busy" @click="filter">套用並重新分組</button>
      </template>
    </dialog>
    <div v-if="tip.show" class="tooltip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }" v-html="tip.html"></div>
  </main>
</template>
