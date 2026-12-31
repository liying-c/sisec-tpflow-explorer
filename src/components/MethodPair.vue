<script setup>
import { computed, ref, shallowRef } from 'vue'
import { api } from '../api.js'
import { LABELS, metricTitle, METHODS, TOOLS, methodName, methodSource, selectionEvidence } from '../guide.js'
import { CATEGORY } from '../series.js'

const props = defineProps({ stage: Object, tools: Array, choices: Array, localPair: Boolean })
const emit = defineEmits(['choose'])
const meta = shallowRef([])
const dialog = ref(null)
const evidence = computed(() => selectionEvidence(props.stage.anchor))
const demo = computed(() => evidence.value.complete &&
  TOOLS.every(id => props.tools.includes(id) && evidence.value.codes.includes(id)))
const active = computed(() => props.tools.filter(Boolean).map(code => {
  const info = meta.value.find(s => s.system === code)
  const category = props.choices.find(s => s.system === code)?.category
  return { code, name: methodName(code), description: METHODS[code]?.description,
    team: info?.authors, category: CATEGORY[category]?.name }
}))
const focusMetric = computed(() => {
  const rows = evidence.value.rows.filter(r => r.leaders[0] === 'JY3')
  return rows.length === 1 ? rows[0] : null
})
const closePair = computed(() => evidence.value.rows.find(r => r.metric === 'ISR'))
async function explain() {
  dialog.value.showModal()
  if (meta.value.length) return
  // 署名是補充資訊，離線時仍可看到內建的方法說明和數據。
  try { meta.value = (await api.meta()).systems } catch { /* 保留原始提交連結 */ }
}
const choiceLabel = s => METHODS[s.system]?.name || s.system + ' · ' + CATEGORY[s.category]?.short
</script>

<template>
  <div class="method-pair">
    <div class="choice">
      <strong>比較方法</strong>
      <div class="choices">
        <label v-for="(code,i) in tools" :key="i" class="song-list method" :class="i ? 'b' : 'a'">
          <i></i>{{ methodName(code) || '無其他方法' }}<span v-if="choices.length > 1">▾</span>
          <select :value="code" :disabled="choices.length < 2" :aria-label="'第' + (i + 1) + '個分離方法'"
            @change="emit('choose', i, $event.target.value)">
            <option v-if="!code" :value="null">無其他方法</option>
            <option v-for="s in choices" :key="s.system" :value="s.system">{{ choiceLabel(s) }}</option>
          </select>
        </label>
        <button v-if="active.length" class="text-action" @click="explain">{{ demo ? '為什麼選這兩種？' : '看方法說明' }}</button>
      </div>
    </div>
    <p v-if="demo && focusMetric" class="minor">
      {{ evidence.size }} 種方法只用指定資料訓練。比較 {{ stage.tracks.length }} 首歌的中位數，<b :class="tools[0] === 'JY3' ? 'a' : 'b'">JY3</b> 的{{ metricTitle(focusMetric.metric) }} 分數最高，<b :class="tools[0] === 'TAK1' ? 'a' : 'b'">TAK1</b> 在其他三項最高。
    </p>
    <p v-else-if="localPair" role="status" class="minor">原本的配對不全在目前範圍，暫時改用範圍內的評測版本。恢復原範圍就能再看原配對。</p>
    <p v-else-if="!demo" class="minor">目前使用自選配對。換方法時，分組和歌曲保持不變。</p>
    <dialog ref="dialog" aria-labelledby="about-methods">
      <div class="masthead">
        <h2 id="about-methods">{{ demo ? '為什麼選這兩種方法？' : '這些方法怎麼分離人聲？' }}</h2>
        <button @click="dialog.close()">關閉</button>
      </div>
      <p v-if="demo">SiSEC 2018 有 25 個參賽版本。我們先挑出只用主辦方資料、用分開的人聲和伴奏當範例來學習的 {{ evidence.size }} 種方法，讓訓練資料的來源一致。再找出各項分數在 {{ stage.tracks.length }} 首歌中，中位數最高的方法。四項合起來剛好是這兩種。</p>
      <p v-else-if="localPair">保留組內仍有的方法，空位優先用範例方法補上，再按整體還原的中位數由高到低取用。只有參考版本時才比較參考版本。</p>
      <section v-for="method in active" :key="method.code">
        <h3 :class="method.code === tools[0] ? 'a' : 'b'">{{ method.name }}</h3>
        <p v-if="method.description">{{ method.description }}</p>
        <p class="source"><span v-if="method.team">{{ method.team }} · </span>{{ method.category }} · <a :href="methodSource(method.code)" target="_blank" rel="noopener noreferrer">原始提交說明 ↗</a></p>
      </section>
      <template v-if="demo">
        <h3>{{ evidence.size }} 種方法的比較</h3>
        <p>每種方法的 {{ stage.tracks.length }} 首歌依分數排序，取中間兩首的平均。每列各自比較，單位是 dB。</p>
        <div class="evidence">
          <table>
            <thead><tr><th>評分</th><th>最高中位數</th><th>第二高</th></tr></thead>
            <tbody>
              <tr v-for="row in evidence.rows" :key="row.metric">
                <th scope="row">{{ LABELS[row.metric] }} <small>{{ row.metric }}</small></th>
                <td><b :class="tools[0] === row.leaders[0] ? 'a' : 'b'">{{ row.leaders[0] }}</b> {{ row.value.toFixed(4) }}</td>
                <td>{{ row.runner }} {{ row.second?.toFixed(4) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="closePair?.runner">立體聲還原的前兩名只差 {{ (closePair.value - closePair.second).toFixed(4) }} dB。這是選例的依據，無法判斷聽眾能不能聽出差別。</p>
        <p>這張表固定看全部歌曲。回到主畫面，名次只看所選歌曲，會把目前納入的評測版本一起排名。TPFlow 負責把表現相近的資料分組。</p>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.method-pair { margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid var(--grid); }
.method-pair > .minor { margin:5px 0 0; }
.method { display:inline-flex; align-items:center; gap:6px; font-weight:650; }
.method i { width:8px; height:8px; border-radius:2px; background:currentColor; }
.method span { font-size:.75rem; }
.method-pair .text-action { font-size:.82rem; margin-left:5px; }
dialog { width:min(92vw,625px); max-height:87dvh; }
dialog .source { font-size:.76rem; }
dialog .source a { white-space:nowrap; }
.evidence { overflow:auto; }
td { font-variant-numeric:tabular-nums; }
td b { margin-right:4px; }
th small { color:var(--text-muted); }
@media(max-width:600px) {
  .method-pair .text-action { font-size:.77rem; margin-left:0; padding:0; }
  .method { gap:4px; }
  dialog { padding:15px; }
  td, th { font-size:.76rem; padding:5px 3px; }
}
</style>
