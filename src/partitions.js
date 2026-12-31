// 每個節點只存後端的全域索引和摘要。分割、聚焦和圖表都從同一棵樹取資料。
import { EXAMPLES, LABELS, METRIC_ORDER, TOOLS, leader } from './guide.js'

export const AXES = ['方法', '歌曲', '評分']
export const UNITS = ['個版本', '首歌', '項評分']
export { METRIC_ORDER }
export const PREFERENCES = {
  SIR: '伴奏剩得少', SAR: '分離多出的怪聲少', SDR: '整體更像原本人聲', ISR: '人聲的左右位置更準',
}
export const BRANCH_COLORS = ['var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)']
export const tone = node => node.path ? BRANCH_COLORS[(Number(node.path.at(-1)) - 1) % 4] : 'var(--text-muted)'

export function fullIndex(stage) {
  return [stage.systems, stage.tracks, stage.metrics].map(axis => axis.map((_, i) => i))
}

export function makeNode({ idx, summary }, path = '') {
  return { idx, summary, path, mode: null, children: [] }
}

export function findNode(root, path) {
  let node = root
  for (const step of path) node = node?.children[Number(step) - 1]
  return node
}

// 不直接修改舊樹，請求尚未完成時仍可使用原來的視圖。
export function replaceSplit(root, path, result = null) {
  if (root.path === path) {
    if (!result) return makeNode(root, path)
    return {
      ...root, mode: result.mode, reductions: result.reductions,
      children: result.children.map((child, i) => makeNode(child, path + (i + 1))),
    }
  }
  return { ...root, children: root.children.map(c => path.startsWith(c.path) ? replaceSplit(c, path, result) : c) }
}

export function nodesOf(node) {
  return node ? [node, ...node.children.flatMap(nodesOf)] : []
}

export function splitCode(code) {
  return /^[012][234]$/.test(code) ? { mode: Number(code[0]), k: Number(code[1]) } : null
}
export const encodeSplit = node => node.children.length ? String(node.mode) + node.children.length : ''

export function groupName(stage, node, mode) {
  if (mode === null) return '全部資料'
  const ix = node.idx[mode]
  if (mode === 2) return METRIC_ORDER.filter(m => ix.includes(stage.metrics.indexOf(m))).map(m => LABELS[m]).join('、')
  if (mode === 0) {
    const names = ix.map(i => stage.systems[i].system)
    if (names.length <= 3) return names.map(s => s === 'MIX' ? '原曲' : s).join('、')
    const sample = ['MIX', ...TOOLS].find(s => names.includes(s)) || names[0]
    return '含' + (sample === 'MIX' ? '原曲' : ' ' + sample) + ' 的組別'
  }
  const tracks = ix.map(i => stage.tracks[i])
  if (tracks.length <= 2) return tracks.map(t => t.title).join('、')
  const song = EXAMPLES.map(id => tracks.find(t => t.track_id === id)).find(Boolean) ||
    stage.tracks[node.summary.representativeTrack] || tracks[0]
  return song.title + ' 等'
}

// 只裁切資料，不重算百分位。局部第 j 欄和全域第 j 欄未必是同一首歌。
export function project(stage, node) {
  const [systems, tracks, metrics] = node.idx
  const slice = cube => systems.map(s => tracks.map(t => metrics.map(m => cube[s][t][m])))
  return {
    systems: systems.map(i => stage.systems[i]),
    tracks: tracks.map(i => stage.tracks[i]),
    metrics: metrics.map(i => stage.metrics[i]), metricKeys: stage.metrics,
    raw: slice(stage.raw), pct: slice(stage.pct),
  }
}

export function comparableSystems(systems) {
  const all = systems.filter(s => s.system !== 'MIX')
  const real = all.filter(s => s.category !== 'oracle')
  return real.length ? real : all
}

export function pickTools(systems, preferred = TOOLS) {
  const pool = comparableSystems(systems).map(s => s.system)
  const pair = [0, 1].map(i => pool.includes(preferred[i]) ? preferred[i] : null)
  for (const i of [0, 1]) {
    if (!pair[i] || (i === 1 && pair[i] === pair[0])) {
      pair[i] = [...TOOLS, ...pool].find(s => pool.includes(s) && !pair.includes(s)) || null
    }
  }
  return pair
}

export function pickTrack(tracks, requested, representative) {
  const ids = new Set(tracks.map(t => t.track_id))
  return [requested, ...EXAMPLES, representative, tracks[0]?.track_id].find(id => ids.has(id))
}

// 並排查看不同分支時，只比較每一組都有的列。按畫面顯示的精度計算差距。
export function biggestGap(rows) {
  let gap = null
  for (const row of rows) {
    if (row.cells.length < 2 || row.cells.some(c => !Number.isFinite(c?.v))) continue
    const values = row.cells.map(c => Math.round(100 * c.v))
    const min = Math.min(...values), max = Math.max(...values)
    if (max - min > (gap?.difference ?? 0)) {
      gap = { row, min, max, difference: max - min }
    }
  }
  return gap
}

// 單曲名次的參照範圍始終是「類別篩選後的全部版本」，切到小群仍可和原曲比較。
export function scoreTable(stage) {
  const systems = new Map(stage.systems.map((s, i) => [s.system, i]))
  const tracks = new Map(stage.tracks.map((t, i) => [t.track_id, i]))
  const metrics = new Map(stage.metrics.map((key, i) => [key, i]))
  function raw(name, id, metric) {
    return stage.raw[systems.get(name)]?.[tracks.get(id)]?.[metrics.get(metric)] ?? NaN
  }
  const rankings = new Map()
  function ranking(id, metric) {
    const key = id + '/' + metric
    if (rankings.has(key)) return rankings.get(key)
    const rows = stage.systems.map(({ system }) => ({ system, score: raw(system, id, metric) }))
    const valid = rows.filter(r => Number.isFinite(r.score))
    const result = new Map(rows.map(({ system, score }) => {
      const rank = Number.isFinite(score) ? 1 + valid.filter(r => r.score > score).length : null
      return [system, { rank, score, total: valid.length }]
    }))
    rankings.set(key, result)
    return result
  }
  function winners(indices, tools, metric, otherMetric = null) {
    const songs = indices.map(i => {
      const track = stage.tracks[i]
      const best = m => leader(...tools.map(s => raw(s, track.track_id, m)))
      const winner = best(metric)
      const second = otherMetric && otherMetric !== metric ? best(otherMetric) : null
      const valid = [winner, second].every(w => w === 'A' || w === 'B')
      return { ...track, winner, second, changed: valid ? winner !== second : null }
    })
    const a = songs.filter(t => t.winner === 'A').length
    const b = songs.filter(t => t.winner === 'B').length
    const total = songs.filter(t => t.changed !== null).length
    const changed = songs.filter(t => t.changed).length
    return { songs, a, b, other: songs.length - a - b, total, changed }
  }
  return { raw, ranking, winners }
}
