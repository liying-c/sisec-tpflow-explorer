<script setup>
import { computed, ref } from 'vue'
import { METRIC_INFO, METRIC_ORDER, metricTitle } from '../guide.js'

const dialog = ref(null)
const selected = ref(null)
// 從圖表開啟時，把該項提到最前面。查詞不改動分支、選曲或正在比較的兩項。
const entries = computed(() => selected.value
  ? [selected.value, ...METRIC_ORDER.filter(m => m !== selected.value)]
  : METRIC_ORDER)
function open(metric = null) {
  selected.value = metric
  dialog.value.showModal()
  dialog.value.scrollTop = 0
}
defineExpose({ open })
</script>

<template>
  <div class="intro">
    <div>
      <p><strong>SiSEC 2018</strong> 是一場音源分離評測。參賽團隊從歌曲中取出人聲，再跟單獨錄下的人聲軌比對。</p>
      <p>這裡用 50 首歌的成績比較分離方法。<strong>原曲 MIX</strong> 完全沒做分離，保留了人聲和伴奏。</p>
    </div>
    <button aria-haspopup="dialog" aria-controls="reading-guide" @click="open()">四項評分怎麼看？</button>
  </div>
  <dialog id="reading-guide" ref="dialog" aria-labelledby="guide-title">
    <div class="masthead">
      <h2 id="guide-title">把一首歌變成清唱，怎麼評分？</h2>
      <button autofocus @click="dialog.close()">關閉</button>
    </div>
    <p>SiSEC 2018 的音樂分離評測用同一批歌測試各隊的方法。這裡只看人聲，把每個結果和原本人聲軌比對。每一項都是分數越高越好。</p>
    <ul>
      <li v-for="m in entries" :key="m" :class="{ current: m === selected }">
        <h3>{{ metricTitle(m) }} <span>{{ METRIC_INFO[m].plain }}</span></h3>
        <p>{{ METRIC_INFO[m].detail }}</p>
        <small lang="en">{{ METRIC_INFO[m].term }}</small>
      </li>
    </ul>
    <p class="example"><strong>從〈My Own〉開始試試看。</strong>按「看原曲 MIX」，對照去除伴奏 SIR 和避免怪聲 SAR。原曲明明還有伴奏，為什麼有一項排第一？</p>
    <a href="https://github.com/sigsep/sigsep-mus-eval/blob/master/museval/metrics.py" target="_blank" rel="noopener noreferrer">查看 museval 評分定義 ↗</a>
  </dialog>
</template>

<style scoped>
.intro { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px 16px;
  padding:9px 14px; margin-top:10px; background:var(--tint); border-left:3px solid var(--accent); border-radius:0 8px 8px 0; }
.intro p { font-size:.88rem; }
.intro strong, .example strong { color:var(--text-primary); }
.intro button { color:var(--accent); background:transparent; border-color:var(--accent); font-weight:600; }
.intro button:hover { background:var(--surface-1); }
dialog { width:min(94vw,660px); max-height:88dvh; overscroll-behavior:contain; }
.masthead { flex-wrap:nowrap; }
.masthead button { flex-shrink:0; }
ul { list-style:none; margin:12px 0; padding:0; }
li { padding:9px 10px; border-top:1px solid var(--grid); }
li.current { background:var(--tint); border-left:3px solid var(--accent); }
h3 { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 16px; margin:0; font-size:.97rem; }
h3 span { font-weight:500; color:var(--accent); font-size:.89rem; }
li p { margin:3px 0 0; font-size:.86rem; }
small { display:block; color:var(--text-muted); font-size:.76rem; }
.example { border-top:1px solid var(--grid); padding-top:10px; }
a { font-size:.82rem; }
@media (max-width:600px) {
  .intro { padding:8px 11px; }
  .intro p { font-size:.81rem; }
  .intro button { font-size:.8rem; padding:4px 8px; }
  dialog { padding:14px; }
  h2 { font-size:1rem; }
  li { padding:8px 5px; }
}
</style>
