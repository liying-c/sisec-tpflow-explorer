// 圖 5 的閱讀順序與後端張量的指標索引各自獨立。
export const QUESTIONS = {
  SIR: '伴奏去得乾淨嗎？',
  SAR: '加工產生的怪聲少嗎？',
  SDR: '整體像原本的人聲嗎？',
  ISR: '人聲的左右位置準嗎？',
}
export const LABELS = { SIR: '去除伴奏', SAR: '避免瑕疵', SDR: '整體還原', ISR: '立體聲還原' }
export const EXAMPLES = ['little-chicago-s-finest-my-own', 'bks-bulldozer', 'am-contra-heart-peripheral']
export const TOOLS = ['JY3', 'TAK1']

// 上排保留兩個入門問題。只有分群結果真的能分成左右兩對時才畫直框。
export function guideLayout(groups) {
  const top = ['SIR', 'SAR']
  const fallback = { order: [...top, 'SDR', 'ISR'], paired: false }
  if (groups.length !== 2 || groups.some(g => g.length !== 2)) return fallback
  const partners = top.map(key => groups.find(g => g.includes(key))?.find(m => m !== key))
  if (!partners.includes('SDR') || !partners.includes('ISR')) return fallback
  return { order: [...top, ...partners], paired: true }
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
