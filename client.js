/**
 * Client half: a right-Sidebar page that lists every file this conversation changed,
 * across all recorded turns, and draws each turn's Git-style comparison.
 *
 * The change summaries and comparisons are served by the shipped
 * `@deepseek-ai/dsh-workspace-changes` routes through `@deepseek-ai/dsh-client-ui-deliverables`.
 * This module only adds a new view over those records; it does not read another plugin's
 * DOM, styles or modules.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-changes',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useState, useSyncExternalStore } = React

    const ID = 'dsh-session-changes'
    const KIND = 'session-changes'
    const NS = 'sessionChanges'
    const MAX_RENDERED_LINES = 4000

    const zh = {
      'tab.title': '会话修改',
      'guide.title': '会话修改',
      'guide.description': '查看本对话累计修改的文件与差异',
      'panel.title': '本会话修改',
      'panel.subtitle': '{files} 个文件 · {turns} 个修改回合',
      'panel.missingTurns': '{count} 个回合的差异已不可用',
      'panel.errorTurns': '{count} 个回合读取失败',
      'panel.loadingTurns': '{count} 个回合仍在读取…',
      'panel.loading': '正在读取修改记录…',
      'panel.error': '修改记录读取失败',
      'panel.retry': '重试',
      'panel.emptyTitle': '本对话还没有文件修改',
      'panel.emptyBody': '完成一次修改文件的回合后，这里会自动出现 Git 风格的差异。',
      'panel.noSummary': '当前会话还没有可用的修改摘要。',
      'file.turns': '{count} 个回合',
      'file.binary': '二进制',
      'file.oversized': '过大',
      'diff.turn': '第 {turn} 轮',
      'diff.loading': '正在加载差异…',
      'diff.missing': '该回合的差异记录已不可用（应用重启后，历史回合的差异不再保留）',
      'diff.error': '差异加载失败',
      'diff.retry': '重试',
      'diff.binary': '二进制文件，无法显示文本差异',
      'diff.oversized': '文件过大，无法显示差异',
      'diff.created': '新建文件',
      'diff.deleted': '删除文件',
      'diff.unchanged': '内容相同（可能只有换行符等差异）',
      'diff.coarse': '差异较大，已按整文件替换显示',
      'diff.truncated': '仅显示前 {count} 行',
    }

    const en = {
      'tab.title': 'Session changes',
      'guide.title': 'Session changes',
      'guide.description': 'Review every file this conversation changed, with its diff',
      'panel.title': 'Session changes',
      'panel.subtitle': '{files} files · {turns} changed turns',
      'panel.missingTurns': '{count} turns are no longer available',
      'panel.errorTurns': '{count} turns failed to load',
      'panel.loadingTurns': 'Loading {count} turns…',
      'panel.loading': 'Loading changes…',
      'panel.error': 'Could not load the change record',
      'panel.retry': 'Retry',
      'panel.emptyTitle': 'No file changes in this conversation yet',
      'panel.emptyBody': 'After a turn edits files, Git-style diffs appear here automatically.',
      'panel.noSummary': 'No change summary is available for this session yet.',
      'file.turns': '{count} turns',
      'file.binary': 'binary',
      'file.oversized': 'too large',
      'diff.turn': 'Turn {turn}',
      'diff.loading': 'Loading diff…',
      'diff.missing': 'This turn’s diff is no longer available (diffs are kept only until the app restarts).',
      'diff.error': 'Could not load the diff',
      'diff.retry': 'Retry',
      'diff.binary': 'Binary file; no text diff is available.',
      'diff.oversized': 'File is too large to show a diff.',
      'diff.created': 'File created',
      'diff.deleted': 'File deleted',
      'diff.unchanged': 'Content is the same (maybe only line endings differ).',
      'diff.coarse': 'The diff is large and is shown as a full-file replacement.',
      'diff.truncated': 'Showing the first {count} lines.',
    }

    const CSS = `
.sc-root { display:flex; flex-direction:column; height:100%; min-height:0; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-base); font-size:13px; line-height:1.45; }
.sc-header { flex:0 0 auto; padding:12px 14px 10px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.sc-title { margin:0; font-size:14px; font-weight:600; }
.sc-sub { display:flex; flex-wrap:wrap; gap:8px; align-items:baseline; margin-top:4px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.sc-body { display:flex; flex:1 1 auto; min-height:0; flex-direction:column; }
.sc-files { flex:0 0 auto; max-height:38%; overflow:auto; padding:6px 0; border-bottom:1px solid var(--dsw-alias-border-l1); }
.sc-file { display:flex; width:100%; align-items:center; gap:10px; padding:6px 14px; border:0; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }
.sc-file:hover { background:var(--dsw-alias-bg-layer-2); }
.sc-file[aria-current='true'] { background:var(--dsw-alias-bg-layer-2); box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary); }
.sc-file:focus-visible, .sc-retry:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; }
.sc-file-path { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12.5px; }
.sc-file-meta { flex:0 0 auto; display:flex; gap:8px; align-items:baseline; color:var(--dsw-alias-label-secondary); font-size:11.5px; font-variant-numeric:tabular-nums; }
.sc-badge { color:var(--dsw-alias-label-secondary); }
.sc-added { color:var(--dsw-alias-state-success-primary); }
.sc-deleted { color:var(--dsw-alias-state-error-primary); }
.sc-diff-pane { flex:1 1 auto; min-height:0; overflow:auto; padding:10px 0 24px; }
.sc-turn { margin:0 0 16px; }
.sc-turn-head { position:sticky; top:0; z-index:1; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 14px 6px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-secondary); font-size:11.5px; font-weight:600; }
.sc-turn-counts { display:flex; gap:8px; font-weight:400; }
.sc-diff-body { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:12px; line-height:1.55; tab-size:4; }
.sc-hunk { display:block; }
.sc-hunk-head { padding:3px 14px; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-secondary); font-size:11.5px; white-space:pre; }
.sc-line { display:flex; width:max-content; min-width:100%; padding-right:14px; }
.sc-kind-add { background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent); }
.sc-kind-del { background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent); }
.sc-num { flex:0 0 38px; padding-right:8px; text-align:right; color:var(--dsw-alias-label-secondary); user-select:none; }
.sc-sign { flex:0 0 16px; text-align:center; user-select:none; }
.sc-code { flex:0 0 auto; padding-right:16px; white-space:pre; }
.sc-status { margin:0; padding:10px 14px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.sc-note { margin:0; padding:6px 14px; color:var(--dsw-alias-label-secondary); font-size:11.5px; }
.sc-note-header { padding:6px 0 0; }
.sc-retry { margin-left:8px; padding:2px 8px; border:1px solid var(--dsw-alias-border-l2); border-radius:5px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; cursor:pointer; }
.sc-empty { max-width:360px; margin:0 auto; padding:28px 20px; text-align:center; color:var(--dsw-alias-label-secondary); }
.sc-empty h3 { margin:0 0 6px; color:var(--dsw-alias-label-primary); font-size:14px; }
.sc-empty p { margin:0; font-size:12.5px; }
`

    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    }

    function isChangedFile(value) {
      if (!isRecord(value)) return false
      const { path, display, added, deleted, binary, oversized } = value
      return typeof path === 'string' && path.length > 0
        && typeof display === 'string' && display.length > 0
        && Number.isSafeInteger(added) && Number.isSafeInteger(deleted)
        && (binary === undefined || binary === true)
        && (oversized === undefined || oversized === true)
    }

    function isSummary(value) {
      if (!isRecord(value)) return false
      const { turn, cwd, files, total, added, deleted } = value
      return Number.isSafeInteger(turn) && turn >= 1
        && typeof cwd === 'string'
        && Number.isSafeInteger(total) && Number.isSafeInteger(added) && Number.isSafeInteger(deleted)
        && Array.isArray(files) && files.every(isChangedFile)
    }

    function isHunk(value) {
      if (!isRecord(value)) return false
      const { oldStart, oldLines, newStart, newLines, lines } = value
      return [oldStart, oldLines, newStart, newLines].every(field => Number.isSafeInteger(field) && field >= 0)
        && Array.isArray(lines) && lines.every(line => typeof line === 'string' && /^[+ -]/.test(line))
    }

    function isDiff(value) {
      if (!isRecord(value)) return false
      const { kind, path, display } = value
      if (typeof path !== 'string' || path.length === 0) return false
      if (typeof display !== 'string' || display.length === 0) return false
      if (kind === 'binary' || kind === 'oversized') return true
      if (kind !== 'text') return false
      const { before, after, hunks, coarse } = value
      return typeof before === 'boolean' && typeof after === 'boolean' && typeof coarse === 'boolean'
        && Array.isArray(hunks) && hunks.every(isHunk)
    }

    /** Whether a recorded path is absolute rather than relative to the turn's cwd. */
    function isAbsolutePath(path) {
      return path.startsWith('/') || path.startsWith('\\\\') || /^[A-Za-z]:[\\/]/.test(path)
    }

    /**
     * Stable identity of a changed file. `display` alone is relative to each turn's
     * cwd, so two repositories or worktrees can share the same display for different
     * files; the recorded cwd plus path distinguishes them.
     */
    function fileIdentityOf(summary, file) {
      return isAbsolutePath(file.path) ? `path:${file.path}` : `cwd:${summary.cwd}\u0000${file.path}`
    }

    /**
     * One browser plugin's read cache: summaries and comparisons are fetched at most once
     * per key while they stand, and a failed read can be retried.
     */
    function createChangeStore() {
      const cache = new Map()
      const listeners = new Set()
      let version = 0
      let generation = 0
      let disposed = false
      const summaryKey = (sessionId, seq) => `summary:${sessionId}:${seq}`
      const diffKey = (sessionId, seq, index) => `diff:${sessionId}:${seq}:${index}`
      const notify = () => {
        version += 1
        for (const listener of [...listeners]) listener()
      }
      const set = (key, value) => {
        cache.set(key, value)
        notify()
      }
      const read = (key, url, isValid) => {
        if (disposed) return
        const current = cache.get(key)
        if (current !== undefined && current.status !== 'error') return
        const readGeneration = generation
        set(key, { status: 'loading' })
        fetch(url)
          .then(async (response) => {
            if (disposed || readGeneration !== generation) return
            if (response.status === 404) return set(key, { status: 'missing' })
            if (!response.ok) return set(key, { status: 'error' })
            const value = await response.json().catch(() => null)
            if (disposed || readGeneration !== generation) return
            set(key, isValid(value) ? { status: 'ready', value } : { status: 'error' })
          })
          .catch(() => {
            if (!disposed && readGeneration === generation) set(key, { status: 'error' })
          })
      }
      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        getVersion() {
          return version
        },
        getSummary(sessionId, seq) {
          return cache.get(summaryKey(sessionId, seq))
        },
        getDiff(sessionId, seq, index) {
          return cache.get(diffKey(sessionId, seq, index))
        },
        loadSummary(sessionId, seq) {
          read(
            summaryKey(sessionId, seq),
            `api/changes.summary?${new URLSearchParams({ sessionId, seq: String(seq) })}`,
            isSummary,
          )
        },
        loadDiff(sessionId, seq, index) {
          read(
            diffKey(sessionId, seq, index),
            `api/changes.diff?${new URLSearchParams({ sessionId, seq: String(seq), index: String(index) })}`,
            isDiff,
          )
        },
        reset() {
          if (disposed) return
          generation += 1
          cache.clear()
          notify()
        },
        dispose() {
          disposed = true
          listeners.clear()
          cache.clear()
        },
      }
    }

    function DiffIcon(props) {
      const size = props.size || 24
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 36 36',
          fill: 'none',
          className: props.className,
          'aria-hidden': true,
        },
        h('rect', { x: 5.5, y: 7.5, width: 9, height: 21, rx: 2, stroke: 'currentColor', strokeWidth: 1.5, opacity: 0.7 }),
        h('rect', { x: 21.5, y: 7.5, width: 9, height: 21, rx: 2, stroke: 'currentColor', strokeWidth: 1.5, opacity: 0.7 }),
        h('path', { d: 'M18 4v28', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: 0.35 }),
        h('path', { d: 'M8.5 12.5h3.5M8.5 17h3.5M8.5 21.5h2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', opacity: 0.85 }),
        h('path', { d: 'M24 12.5h3.5M24 17h3.5M26.5 21.5h1.2M27.1 20.9v2.2M26 20.9h2.2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', opacity: 0.85 }),
      )
    }

    function Counts({ file, t }) {
      if (file.binary === true) return h('span', { className: 'sc-badge' }, t('file.binary'))
      if (file.oversized === true) return h('span', { className: 'sc-badge' }, t('file.oversized'))
      return h(
        React.Fragment,
        null,
        h('span', { className: 'sc-added' }, `+${file.added}`),
        h('span', { className: 'sc-deleted' }, `-${file.deleted}`),
      )
    }

    function trimHunks(hunks, limit) {
      let budget = limit
      const kept = []
      for (const hunk of hunks) {
        if (budget <= 0) return { hunks: kept, truncated: true }
        if (hunk.lines.length > budget) {
          kept.push({ ...hunk, lines: hunk.lines.slice(0, budget) })
          return { hunks: kept, truncated: true }
        }
        kept.push(hunk)
        budget -= hunk.lines.length
      }
      return { hunks: kept, truncated: false }
    }

    function Hunk({ hunk }) {
      let oldNo = hunk.oldStart
      let newNo = hunk.newStart
      const rows = hunk.lines.map((line, index) => {
        const sign = line.charAt(0)
        const kind = sign === '+' ? 'add' : sign === '-' ? 'del' : 'context'
        const oldValue = kind === 'add' ? '' : String(oldNo)
        const newValue = kind === 'del' ? '' : String(newNo)
        if (kind !== 'add') oldNo += 1
        if (kind !== 'del') newNo += 1
        return h(
          'div',
          { className: `sc-line sc-kind-${kind}`, key: index },
          h('span', { className: 'sc-num' }, oldValue),
          h('span', { className: 'sc-num' }, newValue),
          h('span', { className: 'sc-sign' }, sign),
          h('span', { className: 'sc-code' }, line.slice(1)),
        )
      })
      return h(
        'section',
        { className: 'sc-hunk' },
        h('div', { className: 'sc-hunk-head' }, `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`),
        rows,
      )
    }

    function DiffView({ state, onRetry, t }) {
      if (state === undefined || state.status === 'loading') {
        return h('p', { className: 'sc-status', role: 'status' }, t('diff.loading'))
      }
      if (state.status === 'missing') return h('p', { className: 'sc-status' }, t('diff.missing'))
      if (state.status === 'error') {
        return h(
          'div',
          { className: 'sc-status' },
          h('span', null, t('diff.error')),
          h('button', { type: 'button', className: 'sc-retry', onClick: onRetry }, t('diff.retry')),
        )
      }
      const diff = state.value
      if (diff.kind === 'binary') return h('p', { className: 'sc-status' }, t('diff.binary'))
      if (diff.kind === 'oversized') return h('p', { className: 'sc-status' }, t('diff.oversized'))
      const note = !diff.before ? 'diff.created' : !diff.after ? 'diff.deleted'
        : diff.hunks.length === 0 ? 'diff.unchanged' : null
      const { hunks, truncated } = trimHunks(diff.hunks, MAX_RENDERED_LINES)
      return h(
        'div',
        { className: 'sc-diff-body' },
        note !== null && h('p', { className: 'sc-note' }, t(note)),
        diff.coarse && h('p', { className: 'sc-note' }, t('diff.coarse')),
        truncated && h('p', { className: 'sc-note' }, t('diff.truncated', { count: String(MAX_RENDERED_LINES) })),
        hunks.map((hunk, index) => h(Hunk, { key: index, hunk })),
      )
    }

    function SessionChangesTab({ sessionId, useProjection, t, changeStore }) {
      const rawEntries = useProjection('sessionChangeHistory')
      const entries = Array.isArray(rawEntries) ? rawEntries : []
      const version = useSyncExternalStore(changeStore.subscribe, changeStore.getVersion, changeStore.getVersion)
      const [selected, setSelected] = useState(null)
      const entryKey = entries.map(entry => entry.seq).join(',')

      useEffect(() => {
        for (const entry of entries) {
          if (changeStore.getSummary(sessionId, entry.seq) === undefined) {
            changeStore.loadSummary(sessionId, entry.seq)
          }
        }
      }, [sessionId, entryKey, version, changeStore])

      const fileState = useMemo(() => {
        const byDisplay = new Map()
        let turns = 0
        const availability = { loading: 0, missing: 0, error: 0 }
        for (const entry of entries) {
          const state = changeStore.getSummary(sessionId, entry.seq)
          if (state === undefined || state.status === 'loading') {
            availability.loading += 1
            continue
          }
          if (state.status === 'missing') {
            availability.missing += 1
            continue
          }
          if (state.status === 'error') {
            availability.error += 1
            continue
          }
          if (state.status !== 'ready') continue
          turns += 1
          const summary = state.value
          for (let index = 0; index < summary.files.length; index += 1) {
            const file = summary.files[index]
            const id = fileIdentityOf(summary, file)
            let item = byDisplay.get(id)
            if (item === undefined) {
              item = {
                id,
                display: file.display,
                path: file.path,
                added: 0,
                deleted: 0,
                binary: false,
                oversized: false,
                occurrences: [],
              }
              byDisplay.set(id, item)
            }
            item.added += file.added
            item.deleted += file.deleted
            if (file.binary === true) item.binary = true
            if (file.oversized === true) item.oversized = true
            item.occurrences.push({
              seq: entry.seq,
              turn: entry.turn,
              index,
              file,
              cwd: summary.cwd,
            })
          }
        }
        return {
          files: [...byDisplay.values()].sort((left, right) =>
            left.display.localeCompare(right.display) || left.id.localeCompare(right.id)),
          turns,
          availability,
        }
      }, [sessionId, entryKey, version, changeStore])

      const active = fileState.files.find(file => file.id === selected) || fileState.files[0] || null
      const activeKey = active === null ? '' : active.id
      const occurrenceKey = active === null
        ? ''
        : active.occurrences.map(occurrence => `${occurrence.seq}:${occurrence.index}`).join(',')

      useEffect(() => {
        if (active === null) return
        for (const occurrence of active.occurrences) {
          if (changeStore.getDiff(sessionId, occurrence.seq, occurrence.index) === undefined) {
            changeStore.loadDiff(sessionId, occurrence.seq, occurrence.index)
          }
        }
      }, [sessionId, activeKey, occurrenceKey, version, changeStore])

      const retrySummaries = useCallback(() => {
        for (const entry of entries) changeStore.loadSummary(sessionId, entry.seq)
      }, [entries, sessionId, changeStore])

      const headerNotes = []
      if (fileState.files.length > 0) {
        if (fileState.availability.error > 0) {
          headerNotes.push(h(
            'p',
            { className: 'sc-note sc-note-header', key: 'error' },
            h('span', null, t('panel.errorTurns', { count: String(fileState.availability.error) })),
            h('button', { type: 'button', className: 'sc-retry', onClick: retrySummaries }, t('panel.retry')),
          ))
        }
        if (fileState.availability.loading > 0) {
          headerNotes.push(h(
            'p',
            { className: 'sc-note sc-note-header', key: 'loading' },
            t('panel.loadingTurns', { count: String(fileState.availability.loading) }),
          ))
        }
        if (fileState.availability.missing > 0) {
          headerNotes.push(h(
            'p',
            { className: 'sc-note sc-note-header', key: 'missing' },
            t('panel.missingTurns', { count: String(fileState.availability.missing) }),
          ))
        }
      }

      const children = []
      children.push(h('style', { key: 'style' }, CSS))
      children.push(
        h(
          'div',
          { className: 'sc-header', key: 'header' },
          h('h2', { className: 'sc-title' }, t('panel.title')),
          h(
            'div',
            { className: 'sc-sub' },
            h('span', null, t('panel.subtitle', {
              files: String(fileState.files.length),
              turns: String(fileState.turns),
            })),
          ),
          ...headerNotes,
        ),
      )

      const body = []
      if (!Array.isArray(rawEntries)) {
        body.push(h('p', { key: 'loading', className: 'sc-status', role: 'status' }, t('panel.loading')))
      } else if (entries.length === 0) {
        body.push(h(
          'div',
          { key: 'empty', className: 'sc-empty' },
          h('h3', null, t('panel.emptyTitle')),
          h('p', null, t('panel.emptyBody')),
        ))
      } else if (fileState.files.length === 0) {
        if (fileState.availability.loading > 0) {
          body.push(h('p', { key: 'loading', className: 'sc-status', role: 'status' }, t('panel.loading')))
        } else if (fileState.availability.error > 0) {
          body.push(h(
            'div',
            { key: 'error', className: 'sc-status' },
            h('span', null, t('panel.error')),
            h('button', { type: 'button', className: 'sc-retry', onClick: retrySummaries }, t('panel.retry')),
          ))
        } else if (fileState.availability.missing > 0) {
          body.push(h('p', { key: 'missing', className: 'sc-status' }, t('diff.missing')))
        } else {
          body.push(h(
            'div',
            { key: 'empty', className: 'sc-empty' },
            h('h3', null, t('panel.emptyTitle')),
            h('p', null, t('panel.emptyBody')),
          ))
        }
      } else {
        body.push(h(
          'div',
          { key: 'files', className: 'sc-files' },
          fileState.files.map(file => h(
            'button',
            {
              type: 'button',
              key: file.id,
              className: 'sc-file',
              title: file.display,
              'aria-current': file.id === active.id ? 'true' : undefined,
              onClick: () => { setSelected(file.id) },
            },
            h('span', { className: 'sc-file-path' }, file.display),
            h(
              'span',
              { className: 'sc-file-meta' },
              file.occurrences.length > 1 && h(
                'span',
                { className: 'sc-badge' },
                t('file.turns', { count: String(file.occurrences.length) }),
              ),
              h(Counts, { file, t }),
            ),
          )),
        ))
        body.push(h(
          'div',
          { key: 'diff', className: 'sc-diff-pane' },
          active.occurrences.map(occurrence => {
            const state = changeStore.getDiff(sessionId, occurrence.seq, occurrence.index)
            return h(
              'section',
              { className: 'sc-turn', key: `${occurrence.seq}:${occurrence.index}` },
              h(
                'div',
                { className: 'sc-turn-head' },
                h('span', null, t('diff.turn', { turn: String(occurrence.turn) })),
                h('span', { className: 'sc-turn-counts' }, h(Counts, { file: occurrence.file, t })),
              ),
              h(DiffView, {
                state,
                onRetry: () => { changeStore.loadDiff(sessionId, occurrence.seq, occurrence.index) },
                t,
              }),
            )
          }),
        ))
      }

      children.push(h('div', { className: 'sc-body', key: 'body' }, body))
      return h('div', { className: 'sc-root', 'data-session-changes': '' }, children)
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply(ctx) {
        const changeStore = createChangeStore()
        const t = ctx.locale.bind(NS)
        ctx.effect(() => () => changeStore.dispose(), 'session-changes: change store')
        ctx.on('connection/reset', () => changeStore.reset())
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-changes: dictionaries')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID,
          kind: KIND,
          priority: 'builtin',
          title: () => t('tab.title'),
          guide: [{
            id: 'open',
            order: 40,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
            icon: DiffIcon,
          }],
        }), 'session-changes: tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: ID,
          locale: NS,
          inject: () => ({ changeStore }),
        }, SessionChangesTab)), 'session-changes: tab body')
      },
    }
  },
})
