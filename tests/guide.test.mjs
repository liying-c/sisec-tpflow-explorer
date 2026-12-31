import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { csvParse, median } from 'd3'
import { EXAMPLES, TOOLS, METRIC_INFO, METRIC_ORDER, metricTitle, compareSong, countChanges, guideLayout, leader, rankOf,
  comparisonMetric, selectionEvidence, methodName, readingPairs, winnerName } from '../src/guide.js'

const rows = csvParse(readFileSync(new URL('../public/data/scores_track.csv', import.meta.url), 'utf8'))
  .filter(row => row.target === 'vocals')
const byTrack = new Map()
for (const row of rows) {
  if (!byTrack.has(row.track_id)) byTrack.set(row.track_id, new Map())
  byTrack.get(row.track_id).set(row.system, row)
}
const raw = (system, track, metric) => {
  const field = byTrack.get(track)?.get(system)?.[metric]
  return field ? Number(field) : NaN
}
const songs = [...byTrack.keys()].map(id => compareSong(raw, id))
const layout = guideLayout([['SDR', 'SIR'], ['SAR', 'ISR']])

test('由 50 首評分獨立驗證選例，限定同樣無額外資料的監督式方法', () => {
  const systems = csvParse(readFileSync(new URL('../public/data/systems.csv', import.meta.url), 'utf8'))
  const anchor = systems.map(system => ({
    ...system, ...Object.fromEntries(layout.order.map(m => [m, median([...byTrack.keys()], t => raw(system.system, t, m))])),
  }))
  const evidence = selectionEvidence(anchor)
  assert.equal(evidence.size, 13)
  assert.equal(evidence.complete, true)
  assert.deepEqual(evidence.codes.sort(), [...TOOLS].sort())
  assert.deepEqual(evidence.rows.map(r => [r.metric, ...r.leaders]),
    [['SIR','TAK1'], ['ISR','JY3'], ['SDR','TAK1'], ['SAR','TAK1']])
  const stereo = evidence.rows.find(r => r.metric === 'ISR')
  assert.equal(stereo.runner, 'UHL2')
  assert.equal((stereo.value - stereo.second).toFixed(4), '0.0165')
  assert.deepEqual(TOOLS.map(methodName), ['中研院 JY3','Sony TAK1'])
  assert.equal(methodName('UHL2'), 'UHL2')
})

test('只有四項皆有明確最高者且合計兩種方法時才使用雙方法說明', () => {
  const a = { system:'a', category:'supervised', SIR:1, SAR:1, SDR:1, ISR:2 }
  const b = { system:'b', category:'supervised', SIR:2, SAR:2, SDR:2, ISR:1 }
  assert.equal(selectionEvidence([a,b]).complete, true)
  assert.equal(selectionEvidence([a,{...b,ISR:2}]).complete, false)
  assert.equal(selectionEvidence([a,{...b,category:'supervised+extra'}]).complete, false)
  assert.equal(selectionEvidence([]).complete, false)
})

test('改比較標準時不重複同一項，子群只有一項時關閉跨項比較', () => {
  assert.equal(comparisonMetric(layout.order, 'SIR'), 'ISR')
  assert.equal(comparisonMetric(layout.order, 'SAR'), 'SIR')
  assert.equal(comparisonMetric(layout.order, 'SIR','SAR'), 'SAR')
  assert.equal(comparisonMetric(['SAR','ISR'], 'SAR','SIR'), 'ISR')
  assert.equal(comparisonMetric(['SIR'], 'SIR','SIR'), null)
})

test('上排固定兩個問題，下排按實際分群配對，與群組回傳順序無關', () => {
  assert.deepEqual(layout, { order: ['SIR', 'ISR', 'SDR', 'SAR'], paired: true })
  assert.deepEqual(guideLayout([['ISR', 'SAR'], ['SIR', 'SDR']]), layout)
  assert.deepEqual(guideLayout([['SIR', 'SAR'], ['SDR', 'ISR']]), { order: ['SIR', 'ISR', 'SAR', 'SDR'], paired: true })
})

test('讀圖方向跟著圖上的位置，子群不足四項時不顯示方向按鈕', () => {
  const pairs = order => readingPairs(order).map(d => d.metrics)
  assert.deepEqual(pairs(layout.order), [['SIR','ISR'], ['SIR','SDR'], ['ISR','SAR']])
  const swapped = guideLayout([['SIR', 'SAR'], ['SDR', 'ISR']])
  assert.deepEqual(pairs(swapped.order), [['SIR','ISR'], ['SIR','SAR'], ['ISR','SDR']])
  assert.deepEqual(pairs(['SIR','SDR']), [])
})

test('分群未載入、三加一、上排同群時，都不標示直欄同群', () => {
  for (const groups of [[], [['SIR'], ['SDR', 'SAR', 'ISR']], [['SIR', 'ISR'], ['SDR', 'SAR']]]) {
    assert.deepEqual(guideLayout(groups), { order: layout.order, paired: false })
  }
})

test('每個指標各自排名，MIX 是每首歌的未分離基準', () => {
  const anchor = [...new Set(rows.map(row => row.system))].map(system => ({
    system, ...Object.fromEntries(layout.order.map(m => [m, median([...byTrack.keys()], t => raw(system, t, m))])),
  }))
  assert.equal(anchor.length, 31)
  assert.deepEqual(layout.order.map(m => rankOf(anchor, 'MIX', m)), [30, 29, 25, 1])
  assert.equal(rankOf(anchor, 'REP1', 'ISR'), 6)
  assert.equal(rankOf(anchor, 'HPLP', 'ISR'), 1)
  assert.ok(songs.every(s => layout.order.every(m => Number.isFinite(s[m].mix))))
  assert.equal(new Set(EXAMPLES.map(t => compareSong(raw, t).SIR.mix)).size, 3)
})

test('三首示範在相同位置顯示不同的領先組合，直接用原始分數比較', () => {
  const results = EXAMPLES.map(id => compareSong(raw, id))
  assert.deepEqual(results.map(s => layout.order.map(key => s[key].winner).join('')), ['BAAA', 'BBBB', 'ABBB'])
  assert.deepEqual(results[0].SIR, { a: 15.154, b: 20.165, mix: -2.038, winner: 'B' })
  assert.equal(leader(3.001, 3.002), 'B')
})

test('分開核對上排和兩個直欄的換人領先次數', () => {
  assert.deepEqual(countChanges(songs, 'SIR', 'ISR'), { changed: 33, total: 50 })
  assert.deepEqual(countChanges(songs, 'SIR', 'SDR'), { changed: 11, total: 50 })
  assert.deepEqual(countChanges(songs, 'ISR', 'SAR'), { changed: 16, total: 50 })
  assert.deepEqual(['A','B','=',null].map(w => winnerName(w, TOOLS)), ['JY3','TAK1','平手','缺分'])
})

test('篩選、同分與缺值不會產生虛假的領先者或名次', () => {
  const anchor = [{ system: 'A', SIR: 2 }, { system: 'B', SIR: 2 }, { system: 'X', SIR: NaN }]
  assert.equal(rankOf(anchor, 'B', 'SIR'), 1)
  assert.equal(rankOf(anchor, 'X', 'SIR'), null)
  assert.equal(rankOf(anchor, 'MIX', 'SIR'), null)
  assert.equal(leader(2, 2), '=')
  assert.equal(leader(2, NaN), null)
  const missing = compareSong(() => NaN, '')
  const tie = compareSong(() => 2, '')
  assert.deepEqual(countChanges([missing, tie], 'SIR', 'SDR'), { changed: 0, total: 0 })
})

test('四張圖和自選評分共用同一組白話、指標與正式術語，缺少第二項時不顯示空代號', () => {
  assert.deepEqual(METRIC_ORDER, ['SIR', 'ISR', 'SDR', 'SAR'])
  for (const [code, label, plain, term] of [
    ['SIR', '去除伴奏', '伴奏去得乾淨', 'Interference'],
    ['ISR', '立體聲還原', '人聲左右位置更準', 'Spatial Distortion'],
    ['SDR', '整體還原', '更像原本的人聲', 'Signal to Distortion'],
    ['SAR', '避免怪聲', '新增的怪聲少', 'Artifacts'],
  ]) {
    assert.equal(metricTitle(code), label + ' ' + code)
    assert.equal(METRIC_INFO[code].plain, plain)
    assert.ok(METRIC_INFO[code].term.includes(term))
    assert.ok(METRIC_INFO[code].detail)
  }
  assert.equal(metricTitle(null), '')
})
