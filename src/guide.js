// 圖 5 的閱讀順序與後端張量的指標索引各自獨立。
export const QUESTIONS = {
  SIR: '伴奏去得乾淨嗎？',
  SAR: '分離時產生的怪聲少嗎？',
  SDR: '整體像原本的人聲嗎？',
  ISR: '人聲的左右位置準嗎？',
}
export const LABELS = { SIR: '去除伴奏', ISR: '立體聲還原', SDR: '整體還原', SAR: '避免怪聲' }
export const METRIC_ORDER = ['SIR', 'ISR', 'SDR', 'SAR']
export const MIX_METRICS = ['SIR', 'SAR']
export const EXAMPLES = ['little-chicago-s-finest-my-own', 'bks-bulldozer', 'am-contra-heart-peripheral']
export const TOOLS = ['JY3', 'TAK1']

// 名稱、做法與資料聲明出自兩隊在 SiSEC 2018 提交的 description.md。
export const METHODS = {
  JY3: {
    name: '中研院 JY3',
    description: '中研院團隊用去噪自編碼器，讓模型從混有伴奏的音樂中重建人聲。重建時也能用到前面幾層保留的聲音細節。',
  },
  TAK1: {
    name: 'Sony TAK1',
    description: 'Sony 團隊把聲音分成不同頻段，結合前後時間的變化，分別估計人聲和樂器的成分，再把它們分開。模型名稱是 MMDenseLSTM。',
  },
}
export const methodName = code => METHODS[code]?.name ?? (code === 'MIX' ? '原曲' : code)
export const methodSource = code => 'https://github.com/sigsep/sigsep-mus-2018/blob/master/submissions/' + encodeURIComponent(code) + '/description.md'

// anchor 已是整個測試集的各項中位數，與單曲名次和目前的 TPFlow 分支無關。
export function selectionEvidence(anchor) {
  const pool = anchor.filter(s => s.category === 'supervised')
  const rows = Object.keys(LABELS).map(metric => {
    const sorted = pool.filter(s => Number.isFinite(s[metric])).sort((a, b) => b[metric] - a[metric])
    const leaders = sorted.filter(s => s[metric] === sorted[0][metric]).map(s => s.system)
    return { metric, leaders, value: sorted[0]?.[metric], runner: sorted[1]?.system, second: sorted[1]?.[metric] }
  })
  const codes = [...new Set(rows.flatMap(r => r.leaders))]
  const complete = rows.every(r => r.leaders.length === 1) && codes.length === 2
  return { size: pool.length, rows, codes, complete }
}

export function comparisonMetric(metrics, current, preferred) {
  return [preferred, ...METRIC_ORDER].find(m => m && m !== current && metrics.includes(m)) || null
}

// 上排保留兩個入門問題。只有分群結果形成左右兩對時才把直欄解釋為同組。
export function guideLayout(groups) {
  const top = METRIC_ORDER.slice(0, 2)
  const fallback = { order: [...METRIC_ORDER], paired: false }
  if (groups.length !== 2 || groups.some(g => g.length !== 2)) return fallback
  const partners = top.map(key => groups.find(g => g.includes(key))?.find(m => m !== key))
  if (!partners.includes('SDR') || !partners.includes('SAR')) return fallback
  return { order: [...top, ...partners], paired: true }
}

// 位置由圖上的行列決定。下排會隨目前分支的實際配對改變。
export function readingPairs(order) {
  if (order.length !== 4) return []
  const [a,b,c,d] = order
  return [
    { key: 'across', name: '橫看上排', arrow: '↔', metrics: [a,b], area: '1 / 1 / 2 / 3' },
    { key: 'left', name: '直看左欄', arrow: '↕', metrics: [a,c], area: '1 / 1 / 3 / 2' },
    { key: 'right', name: '直看右欄', arrow: '↕', metrics: [b,d], area: '1 / 2 / 3 / 3' },
  ]
}

export function winnerName(winner, tools) {
  if (winner === '=') return '平手'
  return winner ? tools[winner === 'A' ? 0 : 1] : '缺分'
}

// 名次只比較當前畫面上的系統。分數取自後端逐系統算好的中位數。
export function rankOf(anchor, system, metric) {
  const value = anchor.find(row => row.system === system)?.[metric]
  if (!Number.isFinite(value)) return null
  const higher = anchor.filter(row => Number.isFinite(row[metric]) && row[metric] > value)
  return higher.length + 1
}

export function leader(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  if (a === b) return '='
  return a > b ? 'A' : 'B'
}

export function compareSong(raw, id) {
  return Object.fromEntries(Object.keys(QUESTIONS).map(metric => {
    const [a, b] = TOOLS.map(system => raw(system, id, metric))
    return [metric, { a, b, mix: raw('MIX', id, metric), winner: leader(a, b) }]
  }))
}

// 分母只計入兩項指標都能分出高下的歌。
export function countChanges(songs, first, second) {
  let changed = 0, total = 0
  for (const song of songs) {
    const a = song[first].winner, b = song[second].winner
    if (!a || !b || a === '=' || b === '=') continue
    total++
    if (a !== b) changed++
  }
  return { changed, total }
}
