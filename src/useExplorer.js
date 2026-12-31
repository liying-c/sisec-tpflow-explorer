import { computed, ref, shallowRef, watch } from 'vue'
import { api } from './api.js'
import { CATEGORIES } from './series.js'
import { EXAMPLES, TOOLS, MIX_METRICS, comparisonMetric } from './guide.js'
import {
  METRIC_ORDER, comparableSystems, encodeSplit, findNode, fullIndex, groupName, makeNode, nodesOf,
  pickTools, pickTrack, project, replaceSplit, scoreTable, splitCode,
} from './partitions.js'

const allCategories = CATEGORIES.map(c => c.key)
const views = ['rank', 'time', 'grid', 'profile']
const keyOf = t => t.track_id

export function useExplorer() {
  const q = new URLSearchParams(location.search)
  const filters = allCategories.filter(c => q.get('c')?.split(',').includes(c))
  const stage = shallowRef(null), root = shallowRef(null)
  const path = ref(''), compare = ref([])
  const busy = ref(false), error = ref(''), info = ref('')
  const track = ref(q.get('t') || EXAMPLES[0])
  const metric = ref(q.get('m') || 'SIR')
  const preferredMetric = ref(q.get('m2'))
  const baseline = ref(q.get('read') === 'mix')
  const preferred = ref(q.get('ab')?.split(',').slice(0, 2) || [...TOOLS])
  const view = ref(views.includes(q.get('v')) ? q.get('v') : location.hash === '#timeline' ? 'time' : 'rank')
  const focus = computed(() => findNode(root.value, path.value))
  const parent = computed(() => path.value ? findNode(root.value, path.value.slice(0, -1)) : null)
  const nodes = computed(() => nodesOf(root.value))
  const slice = computed(() => focus.value ? project(stage.value, focus.value) : null)
  const scores = computed(() => stage.value ? scoreTable(stage.value) : null)
  const visibleMetrics = computed(() => METRIC_ORDER.filter(m => slice.value?.metrics.includes(m)))
  const otherMetric = computed(() => comparisonMetric(visibleMetrics.value, metric.value, preferredMetric.value))
  const hasMix = computed(() => stage.value?.systems.some(s => s.system === 'MIX'))
  const showMix = computed(() => baseline.value && hasMix.value && ['rank','grid'].includes(view.value)
    && MIX_METRICS.every(m => visibleMetrics.value.includes(m)))
  const song = computed(() => slice.value?.tracks.find(t => keyOf(t) === track.value))
  const groupMode = computed(() => focus.value?.mode ?? parent.value?.mode ?? 1)
  const groups = computed(() => focus.value?.children.length ? focus.value.children : [focus.value])
  const profiles = computed(() => compare.value.map(id => findNode(root.value, id)).filter(Boolean))
  const label = node => groupName(stage.value, node, node.path ? findNode(root.value, node.path.slice(0, -1)).mode : null)
  // 進入其他評測版本的分組時暫用組內成員。回上層就能找回原先配對。
  const toolChoices = computed(() => comparableSystems(slice.value?.systems || []))
  const tools = computed(() => pickTools(slice.value?.systems || [], preferred.value))
  const localPair = computed(() => tools.value.some((s, i) => s !== preferred.value[i]))

  function select(pathTo, keepMessage = false) {
    const node = findNode(root.value, pathTo)
    if (!node) return
    if (!keepMessage) info.value = ''
    path.value = pathTo
    compare.value = node.children.length ? node.children.map(c => c.path) : [pathTo]
    const local = slice.value
    const next = pickTrack(local.tracks, track.value, stage.value.tracks[node.summary.representativeTrack]?.track_id)
    if (next !== track.value && !keepMessage) info.value = '原先的歌不在這組，已換成組內的歌曲。'
    track.value = next
    if (!local.metrics.includes(metric.value)) metric.value = visibleMetrics.value[0]
  }
  function toggleCompare(id) {
    if (compare.value.includes(id)) {
      if (compare.value.length > 1) compare.value = compare.value.filter(k => k !== id)
    } else if (compare.value.length < 4) compare.value = [...compare.value, id]
  }
  function chooseTool(slot, name) {
    if (!toolChoices.value.some(s => s.system === name)) return
    const pair = tools.value.slice()
    if (pair[1 - slot] === name) pair[1 - slot] = pair[slot]
    pair[slot] = name
    preferred.value = pair
  }

  function chooseTrack(id) {
    if (!slice.value.tracks.some(t => keyOf(t) === id)) return
    track.value = id
    info.value = ''
  }
  function chooseMetric(m) {
    if (!visibleMetrics.value.includes(m)) return
    baseline.value = false
    if (m === metric.value) return
    if (m === otherMetric.value) preferredMetric.value = metric.value
    metric.value = m
  }
  function choosePair(first, second) {
    if (!first || !second || first === second || ![first,second].every(m => visibleMetrics.value.includes(m))) return
    baseline.value = false
    metric.value = first
    preferredMetric.value = second
  }
  async function applySplit(stageData, tree, id, mode, k) {
    const node = findNode(tree, id)
    if (!node || node.children.length || (mode !== null && node.idx[mode].length < k)) return null
    const result = await api.split({ categories: stageData.categories, idx: node.idx, mode, k })
    return result.ok ? replaceSplit(tree, id, result) : null
  }

  let request = 0
  async function load(categories = allCategories, restore = false, defaults = false) {
    const id = ++request
    busy.value = true
    error.value = info.value = ''
    try {
      const data = { ...await api.stage({ categories }), categories }
      if (!data.ready) throw new Error('請至少保留三個評測版本。')
      const idx = fullIndex(data)
      let tree = makeNode({ idx, summary: await api.summary({ categories, idx }) })
      const preset = restore && splitCode(q.get('p'))
      const { mode, k } = preset || { mode: 2, k: 2 }
      if (!(restore && q.get('p') === 'none')) {
        try {
          const split = await applySplit(data, tree, '', mode, k)
          if (split) tree = split
          else if (id === request) info.value = '這批資料無法照指定方式分組，先呈現全部資料。'
          if (restore) {
            const steps = (q.get('cuts') || '').split(',').filter(Boolean)
            for (const step of steps.slice(0, 32)) {
              const m = /^([1-4]+)\.([012][234])$/.exec(step)
              if (!m || id !== request) break
              const cut = splitCode(m[2])
              const updated = await applySplit(data, tree, m[1], cut.mode, cut.k)
              if (!updated) break
              tree = updated
            }
            if (steps.length > 32 && id === request) info.value = '為避免大量請求，網址只還原前 32 次子分組。'
          }
        } catch {
          if (id === request) info.value = '分組暫時無法完成。可繼續看分數，或點選分組方式重試。'
        }
      }
      if (id !== request) return
      if (defaults) {
        track.value = EXAMPLES[0]
        metric.value = 'SIR'
        preferredMetric.value = null
        baseline.value = false
        view.value = 'rank'
        preferred.value = [...TOOLS]
      }
      stage.value = data
      root.value = tree
      const at = restore ? q.get('at') || '' : ''
      select(findNode(tree, at) ? at : '', true)
      if (restore && q.has('compare')) {
        const restored = [...new Set(q.get('compare').split(',').map(p => p === 'all' ? '' : p))]
          .filter(p => findNode(tree, p)).slice(0, 4)
        if (restored.length) compare.value = restored
      }
    } catch (e) {
      if (id === request) error.value = '載入失敗。' + e.message
    } finally {
      if (id === request) busy.value = false
    }
  }

  // 分割只在這裡執行。切換圖表、歌曲、評分都不會暗中另建一棵樹。
  async function split(mode, k, restart = false) {
    if (busy.value) return
    const id = ++request
    const at = restart ? '' : path.value
    const tree = findNode(root.value, at).children.length ? replaceSplit(root.value, at) : root.value
    busy.value = true
    error.value = info.value = ''
    try {
      const changed = await applySplit(stage.value, tree, at, mode, k)
      if (id !== request) return
      if (!changed) {
        info.value = '這一組分不出這麼多群。試試較少的群數，或改分另一項。'
        return
      }
      root.value = changed
      select(at)
    } catch (e) {
      if (id === request) error.value = '分組失敗，保留原本的畫面。' + e.message
    } finally {
      if (id === request) busy.value = false
    }
  }
  function undo() {
    const at = focus.value.children.length ? path.value : parent.value?.path
    if (busy.value || at == null) return
    root.value = replaceSplit(root.value, at)
    select(at)
  }
  function reset() {
    return load(allCategories, false, true)
  }
  watch([root, path, compare, track, metric, preferredMetric, preferred, view, baseline, busy], () => {
    if (!root.value || busy.value) return
    const params = new URLSearchParams()
    params.set('p', encodeSplit(root.value) || 'none')
    const cuts = nodes.value.filter(n => n.path && n.children.length).map(n => n.path + '.' + encodeSplit(n))
    if (cuts.length) params.set('cuts', cuts.join(','))
    if (path.value) params.set('at', path.value)
    if (view.value !== 'rank') params.set('v', view.value)
    if (showMix.value) params.set('read', 'mix')
    if (view.value === 'profile') params.set('compare', compare.value.map(p => p || 'all').join(','))
    if (track.value) params.set('t', track.value)
    if (metric.value !== 'SIR') params.set('m', metric.value)
    if (otherMetric.value && otherMetric.value !== comparisonMetric(visibleMetrics.value, metric.value)) params.set('m2', otherMetric.value)
    if (preferred.value.join() !== TOOLS.join()) params.set('ab', preferred.value.join())
    if (stage.value.categories.length !== allCategories.length) params.set('c', stage.value.categories.join())
    history.replaceState(null, '', location.pathname + '?' + params)
  })
  load(filters.length ? filters : allCategories, true)
  return {
    stage, root, path, focus, nodes, groups, groupMode, label, select, split, undo, reset, load,
    compare, toggleCompare, profiles, slice, scores, view, track, song, metric, tools, visibleMetrics, toolChoices,
    chooseMetric, chooseTool, chooseTrack, localPair, otherMetric, choosePair, baseline, hasMix, showMix, busy, error, info,
  }
}
