import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { csvParse } from 'd3'
import { TOOLS, EXAMPLES } from '../src/guide.js'
import {
  biggestGap, encodeSplit, findNode, fullIndex, makeNode, nodesOf, pickTools, pickTrack, project,
  replaceSplit, scoreTable, splitCode,
} from '../src/partitions.js'

const stage = {
  systems: ['JY3', 'MIX', 'TAK1', 'IRM1'].map((system, i) => ({ system, category: i % 2 ? 'oracle' : 'supervised' })),
  tracks: EXAMPLES.map(track_id => ({ track_id })), metrics: ['SDR', 'SIR', 'SAR', 'ISR'],
}
const cube = f => stage.systems.map((_, i) => stage.tracks.map((_, j) => stage.metrics.map((_, k) => f(i,j,k))))
stage.raw = cube((i,j,k) => i * 100 + j * 10 + k)
stage.pct = cube((i,j,k) => stage.raw[i][j][k] / 400)
const idx = fullIndex(stage)
const root = makeNode({ idx, summary: {} })
const cut = (node, mode, groups) => ({
  mode, children: groups.map(ix => ({ summary: {}, idx: node.idx.map((all, m) => m === mode ? ix : all) })),
})

test('在歌曲分支繼續分評分，再合併，旁支及原本的樹不受影響', () => {
  const songs = replaceSplit(root, '', cut(root, 1, [[1], [2, 0]]))
  const tree = replaceSplit(songs, '2', cut(songs.children[1], 2, [[0,1], [2,3]]))
  assert.deepEqual(nodesOf(tree).map(n => n.path), ['', '1', '2', '21', '22'])
  assert.equal(findNode(tree, '1'), songs.children[0])
  assert.deepEqual(findNode(tree, '22').idx, [idx[0], [2,0], [2,3]])
  assert.equal(findNode(tree, '222'), undefined)
  assert.deepEqual(replaceSplit(tree, '2'), songs)
  assert.equal(root.children.length, 0)
  assert.equal(encodeSplit(songs), '12')
  assert.equal(encodeSplit(findNode(tree, '2')), '22')
  assert.equal(encodeSplit(root), '')
  assert.deepEqual(splitCode('03'), { mode:0, k:3 })
  for (const code of ['', 'none', '23x', '11', '25', '34']) assert.equal(splitCode(code), null)
})

test('視圖只裁切選定的版本、歌、評分，維持原本百分位與全域對照', () => {
  const result = project(stage, { idx: [[2,0], [2,0], [3,1]] })
  assert.deepEqual(result.systems.map(s => s.system), ['TAK1','JY3'])
  assert.deepEqual(result.metrics, ['ISR','SIR'])
  assert.deepEqual(result.metricKeys, stage.metrics)
  assert.deepEqual(result.raw, [[[223,221],[203,201]],[[23,21],[3,1]]])
  assert.equal(result.pct[1][1][1], stage.pct[0][0][1])
  assert.equal(pickTrack(result.tracks, EXAMPLES[2]), EXAMPLES[2])
  assert.equal(pickTrack(result.tracks, EXAMPLES[1]), EXAMPLES[0])
})

test('A、B 只選組內成員，MIX 不參賽，版本不足時不補造對手', () => {
  const [a, mix, b, ref] = stage.systems
  assert.deepEqual(pickTools(stage.systems), TOOLS)
  assert.deepEqual(pickTools([mix, ref, a]), ['JY3', null])
  assert.deepEqual(pickTools([mix, b]), [null, 'TAK1'])
  assert.deepEqual(pickTools([mix]), [null, null])
  assert.deepEqual(pickTools([a, b], ['TAK1', 'TAK1']), ['TAK1', 'JY3'])
  assert.deepEqual(pickTools([mix, ref]), ['IRM1', null])
})

test('共同比較只選每組都有的項目，缺項、單組或相同數值不誤報最大差距', () => {
  const make = (...values) => ({ cells: values.map(v => v === null ? null : { v }) })
  const largest = make(.65, .06, .25)
  const gap = biggestGap([make(.1, .3, .4), make(.99,null,.01), largest])
  assert.deepEqual(gap, { row:largest, min:6, max:65, difference:59 })
  assert.equal(biggestGap([make(.501, .502), make(.5), make(null, .3)]), null)
})

test('兩項評分逐首配對，分母只含本群兩項都有明確領先者的歌曲', () => {
  const scores = scoreTable({ ...stage, raw:cube((i,j,k) => {
    if (i !== 2) return 0
    if (k === 1) return j === 1 ? 0 : 5
    return j === 2 ? NaN : -1
  }) })
  const result = scores.winners([2,0,1], TOOLS, 'SIR','SAR')
  assert.deepEqual(result.songs.map(s => s.changed), [null, true, null])
  assert.deepEqual([result.total, result.changed], [1,1])
  assert.equal(scores.winners([2,1], TOOLS, 'SIR','SAR').total, 0)
  assert.equal(scores.winners(idx[1], TOOLS, 'SIR','SIR').total, 0)
  assert.equal(scores.winners(idx[1], [null, 'TAK1'], 'SIR','SAR').total, 0)
})

test('真實逐曲原始分數可重現 My Own 的換人領先及全部 50 首的計數', () => {
  const csv = csvParse(readFileSync(new URL('../public/data/scores_track.csv', import.meta.url),'utf8'))
    .filter(row => row.target === 'vocals')
  const systems = [...new Set(csv.map(row => row.system))].map(system => ({ system }))
  const tracks = [...new Set(csv.map(row => row.track_id))].map(track_id => ({ track_id }))
  const lookup = new Map(csv.map(r => [r.system + '/' + r.track_id, r]))
  const raw = systems.map(s => tracks.map(t => stage.metrics.map(m => {
    const value = lookup.get(s.system + '/' + t.track_id)?.[m]
    return value ? Number(value) : NaN
  })))
  const scores = scoreTable({ systems, tracks, metrics: stage.metrics, raw })
  const indices = tracks.map((_,i) => i)
  const common = scores.winners(indices, TOOLS, 'SIR', 'ISR')
  assert.equal(common.total, 50)
  assert.equal(common.changed, 33)
  assert.equal(scores.winners(indices, TOOLS, 'SIR', 'SAR').changed, 17)
  assert.equal(scores.winners(indices, ['TAK1','JY3'], 'ISR','SIR').changed, common.changed)
  assert.deepEqual(EXAMPLES.map(id => common.songs.find(t => t.track_id === id).changed), [true,false,true])
  const mixRanks = m => tracks.map(t => scores.ranking(t.track_id, m).get('MIX').rank)
  assert.ok(mixRanks('SAR').every(r => r === 1))
  const sir = mixRanks('SIR')
  assert.deepEqual([Math.min(...sir), Math.max(...sir)], [28,31])
  for (const [metric, expected, wins] of [['SIR', [14,5,29], [4,46]], ['ISR', [9,19,31], [31,19]], ['SAR', [12,17,1], [17,33]]]) {
    const ranks = scores.ranking(EXAMPLES[0], metric)
    assert.deepEqual([...TOOLS, 'MIX'].map(s => ranks.get(s).rank), expected)
    const { a, b, other } = scores.winners(tracks.map((_,i) => i), TOOLS, metric)
    assert.deepEqual([a,b,other], [...wins,0])
  }
})

test('名次並列，缺值不列入分母，平手與缺分不算勝場', () => {
  const scores = scoreTable({ ...stage, raw:cube((i,j) => i === 3 || (j === 1 && i === 2) ? NaN : i % 2) })
  const r = scores.ranking(EXAMPLES[0], 'SIR')
  assert.equal(r.get('IRM1').rank, null)
  assert.equal(r.get('JY3').total, 3)
  assert.equal(r.get('JY3').rank, r.get('TAK1').rank)
  assert.equal(scores.winners(idx[1], TOOLS, 'SIR').other, 3)
})
