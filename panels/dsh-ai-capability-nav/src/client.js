/**
 * dsh-ai-capability-nav — 浏览器半（client half）
 *
 * 手写 bundle：仓库约定目标机没有 Node 构建链，产物必须能直接入库。
 * 依赖只有宿主已经提供的 react（通过加载器的 require 取得）。
 *
 * 结构：
 *   1. 左侧竖条图标按钮（sidebar.panellist，id 与主面板 key 对齐）
 *   2. 主面板（main，key = 同一个 id）—— 能力仓库导航
 */
window.__ModuleLoader__.load({
  id: 'dsh-ai-capability-nav',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var React = require('react')
    var h = React.createElement

    var API_BASE = '/api/ai-capability'
    var PANEL_ID = 'ai-capability'

    var TYPE_COLORS = {
      skills: 'var(--dsw-alias-state-success-primary, #1f9d55)',
      agents: 'var(--dsw-alias-state-info-primary, #3b6fd4)',
      mcps: 'var(--dsw-alias-state-warning-primary, #b26b00)',
      panels: 'var(--dsw-alias-state-error-primary, #c0392b)',
    }

    /* ---------------- 图标 ---------------- */

    function CapabilityIcon(props) {
      var size = (props && props.size) || 20
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', { key: 'a', x: 3, y: 3, width: 7, height: 7, rx: 1.5 }),
        h('rect', { key: 'b', x: 14, y: 3, width: 7, height: 7, rx: 1.5 }),
        h('rect', { key: 'c', x: 3, y: 14, width: 7, height: 7, rx: 1.5 }),
        h('path', { key: 'd', d: 'M14 17.5h7M17.5 14v7' }),
      )
    }

    /* ---------------- 样式 ---------------- */

    var S = {
      page: {
        height: '100%',
        overflow: 'auto',
        padding: '20px 24px 40px',
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      inner: { maxWidth: '1080px', margin: '0 auto' },
      header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' },
      title: { margin: 0, fontSize: '18px', fontWeight: 600, letterSpacing: '0.2px' },
      subtitle: { marginTop: '4px', fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)', wordBreak: 'break-all' },
      toolbar: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' },
      search: {
        flex: '1 1 240px',
        minWidth: '160px',
        padding: '6px 10px',
        fontSize: '13px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l3)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'inherit',
        outline: 'none',
      },
      chip: function (active) {
        return {
          padding: '4px 10px',
          fontSize: '12px',
          lineHeight: 1.6,
          borderRadius: '999px',
          border: '1px solid ' + (active ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'var(--dsw-alias-border-l3)'),
          background: active ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'transparent',
          color: active ? '#fff' : 'var(--dsw-alias-label-secondary)',
          cursor: 'pointer',
        }
      },
      button: {
        padding: '5px 12px',
        fontSize: '13px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l3)',
        background: 'transparent',
        color: 'inherit',
        cursor: 'pointer',
      },
      sectionTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        margin: '18px 0 8px',
        fontSize: '12px',
        fontWeight: 600,
        letterSpacing: '0.6px',
        color: 'var(--dsw-alias-label-tertiary)',
      },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(268px, 1fr))', gap: '10px' },
      card: {
        display: 'block',
        width: '100%',
        textAlign: 'left',
        padding: '12px 14px',
        borderRadius: '10px',
        border: '1px solid var(--dsw-alias-border-l3)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'inherit',
        cursor: 'pointer',
      },
      cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' },
      badge: function (type) {
        return {
          fontSize: '11px',
          padding: '1px 7px',
          borderRadius: '999px',
          border: '1px solid ' + (TYPE_COLORS[type] || 'var(--dsw-alias-border-l3)'),
          color: TYPE_COLORS[type] || 'var(--dsw-alias-label-tertiary)',
          whiteSpace: 'nowrap',
        }
      },
      cardName: { fontSize: '14px', fontWeight: 600, marginBottom: '4px', wordBreak: 'break-word' },
      cardDesc: {
        fontSize: '12px',
        lineHeight: 1.55,
        color: 'var(--dsw-alias-label-secondary)',
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        minHeight: '36px',
      },
      cardFoot: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        marginTop: '8px',
        fontSize: '11px',
        color: 'var(--dsw-alias-label-tertiary)',
      },
      dot: function (installed) {
        return {
          display: 'inline-block',
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          marginRight: '4px',
          background: installed ? 'var(--dsw-alias-state-success-primary, #1f9d55)' : 'var(--dsw-alias-border-l4, #c9ccd4)',
        }
      },
      notice: function (kind) {
        return {
          marginBottom: '12px',
          padding: '7px 12px',
          borderRadius: '6px',
          fontSize: '12px',
          lineHeight: 1.5,
          background: kind === 'error' ? 'var(--dsw-alias-state-error-bg, #fdecea)' : 'var(--dsw-alias-state-warning-bg, #fff7e6)',
          color: kind === 'error' ? 'var(--dsw-alias-state-error-primary, #c0392b)' : 'var(--dsw-alias-state-warning-primary, #b26b00)',
          wordBreak: 'break-word',
        }
      },
      muted: { fontSize: '13px', color: 'var(--dsw-alias-label-tertiary)' },
      overlay: {
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.32)',
        zIndex: 900,
        display: 'flex',
        justifyContent: 'flex-end',
      },
      drawer: {
        width: 'min(480px, 92vw)',
        height: '100%',
        overflow: 'auto',
        background: 'var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-2))',
        borderLeft: '1px solid var(--dsw-alias-border-l2)',
        padding: '18px 20px 28px',
        boxSizing: 'border-box',
      },
      pre: {
        margin: '10px 0 0',
        padding: '10px 12px',
        borderRadius: '8px',
        border: '1px solid var(--dsw-alias-border-l3)',
        background: 'var(--dsw-alias-bg-layer-1)',
        fontSize: '12px',
        lineHeight: 1.6,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        maxHeight: '46vh',
        overflow: 'auto',
      },
      footer: { marginTop: '24px', fontSize: '11px', lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary)' },
    }

    /* ---------------- 主面板 ---------------- */

    function CapabilityPanel(props) {
      var appCtx = props.appCtx
      var state = React.useState({ loading: true, error: null, data: null })
      var snapshot = state[0]
      var setSnapshot = state[1]

      var filter = React.useState('all')
      var activeType = filter[0]
      var setActiveType = filter[1]

      var query = React.useState('')
      var keyword = query[0]
      var setKeyword = query[1]

      var opened = React.useState(null)
      var openItem = opened[0]
      var setOpenItem = opened[1]

      var details = React.useState({})
      var detailMap = details[0]
      var setDetailMap = details[1]

      var notice = React.useState(null)
      var noticeState = notice[0]
      var setNotice = notice[1]

      var busy = React.useState(null)
      var busyId = busy[0]
      var setBusyId = busy[1]

      function load() {
        setSnapshot({ loading: true, error: null, data: null })
        fetch(API_BASE + '/list')
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status + ' @ ' + API_BASE + '/list')
            return response.json()
          })
          .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.error && data.error.message) || '接口返回 ok=false')
            setSnapshot({ loading: false, error: null, data: data })
          })
          .catch(function (error) {
            setSnapshot({ loading: false, error: (error && error.message) || String(error), data: null })
          })
      }

      React.useEffect(function () {
        load()
      }, [])

      function loadDetail(item) {
        var candidates = item.hasSkill ? ['SKILL.md', 'README.md'] : ['README.md', 'SKILL.md']
        function attempt(index) {
          if (index >= candidates.length) {
            setDetailMap(function (prev) {
              var next = Object.assign({}, prev)
              next[item.id] = { loading: false, missing: true, file: '', content: '' }
              return next
            })
            return
          }
          var url =
            API_BASE +
            '/read?type=' + encodeURIComponent(item.type) +
            '&id=' + encodeURIComponent(item.id) +
            '&file=' + encodeURIComponent(candidates[index])
          fetch(url)
            .then(function (response) { return response.json() })
            .then(function (data) {
              if (data && data.ok) {
                setDetailMap(function (prev) {
                  var next = Object.assign({}, prev)
                  next[item.id] = { loading: false, file: data.file, content: data.content, truncated: data.truncated }
                  return next
                })
              } else {
                attempt(index + 1)
              }
            })
            .catch(function () { attempt(index + 1) })
        }

        setDetailMap(function (prev) {
          var next = Object.assign({}, prev)
          next[item.id] = { loading: true }
          return next
        })
        attempt(0)
      }

      function openCard(item) {
        setNotice(null)
        setOpenItem(item)
        if (!detailMap[item.id]) loadDetail(item)
      }

      /**
       * 找出包含该能力目录的已注册工作区（取最长前缀）。
       *
       * 没有工作区的会话在 DSH 界面里会显示「请选择工作区」—— 会话本身建出来了，
       * 但用户看到的是一个要求再选一次的空页面。所以必须先落到工作区，再建会话。
       */
      function resolveWorkspace(item) {
        var workspaces = appCtx && appCtx.get ? appCtx.get('workspaces') : null
        if (!workspaces || !workspaces.list || typeof workspaces.list.getSnapshot !== 'function') return null
        try {
          var items = (workspaces.list.getSnapshot() || {}).items || []
          var best = null
          items.forEach(function (workspace) {
            if (!workspace || typeof workspace.path !== 'string') return
            var base = workspace.path.replace(/[\\/]+$/, '')
            if (!base) return
            if (item.path === base || item.path.indexOf(base + '/') === 0) {
              if (!best || base.length > best.path.replace(/[\\/]+$/, '').length) best = workspace
            }
          })
          return best
        } catch (error) {
          return null
        }
      }

      function startSession(item) {
        var sessions = appCtx && appCtx.get ? appCtx.get('sessions') : null
        var navigator = appCtx && appCtx.get ? appCtx.get('uiWorkspace') : null
        var workspaces = appCtx && appCtx.get ? appCtx.get('workspaces') : null

        if (!sessions || typeof sessions.create !== 'function' || !navigator || typeof navigator.openSession !== 'function') {
          setNotice({ kind: 'error', text: '当前 DSH 版本没有暴露会话服务（sessions / uiWorkspace），无法创建会话。' })
          return
        }

        setBusyId(item.id)
        setNotice(null)

        var workspace = resolveWorkspace(item)

        Promise.resolve()
          .then(function () {
            // 目录不在任何工作区内：尝试把它注册成工作区（幂等，已存在会原样返回）。
            if (workspace || !workspaces || typeof workspaces.create !== 'function') return workspace
            return workspaces.create({ path: item.path }).catch(function () { return null })
          })
          .then(function (resolved) {
            var options = { cwd: item.path }
            if (resolved && resolved.workspaceId) options.workspaceId = resolved.workspaceId
            return sessions.create(options)
          })
          .then(function (sessionId) {
            navigator.openSession(sessionId)
            setNotice({
              kind: 'info',
              text: '已用 DSH 新建会话并打开：' + item.name + '（模型/工具/技能全部复用 DSH）',
            })
          })
          .catch(function (error) {
            setNotice({ kind: 'error', text: '新建会话失败：' + ((error && error.message) || String(error)) })
          })
          .then(function () { setBusyId(null) })
      }

      function copyPath(item) {
        var text = item.path
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              setNotice({ kind: 'info', text: '已复制路径：' + text })
            }).catch(function () {
              setNotice({ kind: 'error', text: '复制失败，请手动复制：' + text })
            })
            return
          }
        } catch (error) {
          /* 落到下面的兜底 */
        }
        setNotice({ kind: 'info', text: '路径：' + text })
      }

      if (snapshot.loading && !snapshot.data) {
        return h('div', { style: S.page }, h('div', { style: S.inner }, h('div', { style: S.muted }, '正在扫描能力仓库…')))
      }

      if (snapshot.error) {
        return h(
          'div',
          { style: S.page },
          h(
            'div',
            { style: S.inner },
            h('div', { style: S.notice('error') }, '加载失败：' + snapshot.error),
            h('div', { style: S.muted }, '接口：' + API_BASE + '/list'),
            h('div', { style: Object.assign({}, S.button, { display: 'inline-block', marginTop: '10px' }), onClick: load }, '重试'),
          ),
        )
      }

      var data = snapshot.data || { items: [], groups: {}, types: [], total: 0, root: '', warnings: [] }
      var lower = keyword.trim().toLowerCase()
      function matches(item) {
        if (!lower) return true
        return (
          item.name.toLowerCase().indexOf(lower) >= 0 ||
          (item.description || '').toLowerCase().indexOf(lower) >= 0 ||
          item.id.toLowerCase().indexOf(lower) >= 0
        )
      }

      var visibleTypes = (data.types || []).filter(function (type) {
        return activeType === 'all' || activeType === type.key
      })

      var filteredTotal = 0
      var sections = visibleTypes.map(function (type) {
        var items = (data.groups[type.key] || []).filter(matches)
        filteredTotal += items.length
        return { type: type, items: items }
      })

      var detail = openItem ? detailMap[openItem.id] : null

      return h(
        'div',
        { style: S.page },
        h(
          'div',
          { style: S.inner },
          h(
            'div',
            { style: S.header },
            h(
              'div',
              null,
              h('h2', { style: S.title }, 'AI 能力'),
              h('div', { style: S.subtitle }, '共 ' + data.total + ' 项 · 根目录 ' + (data.root || '未解析')),
            ),
            h('button', { style: S.button, onClick: load, disabled: snapshot.loading }, snapshot.loading ? '刷新中…' : '刷新'),
          ),

          data.rootExists === false
            ? h('div', { style: S.notice('error') }, '能力仓库根目录不存在：' + data.root + '。请检查 cordis.patch.yml 的 root 配置或环境变量 DSH_CAPABILITY_ROOT。')
            : null,

          (data.warnings || []).length
            ? h('div', { style: S.notice('warn') }, '扫描告警：' + data.warnings.join('；'))
            : null,

          noticeState ? h('div', { style: S.notice(noticeState.kind === 'error' ? 'error' : 'warn') }, noticeState.text) : null,

          h(
            'div',
            { style: S.toolbar },
            h('input', {
              style: S.search,
              placeholder: '搜索能力名称、描述或目录名…',
              value: keyword,
              onChange: function (event) { setKeyword(event.target.value) },
            }),
            h('button', { style: S.chip(activeType === 'all'), onClick: function () { setActiveType('all') } }, '全部 ' + data.total),
            (data.types || []).map(function (type) {
              return h(
                'button',
                { key: type.key, style: S.chip(activeType === type.key), onClick: function () { setActiveType(type.key) } },
                type.label + ' ' + (data.groups[type.key] || []).length,
              )
            }),
          ),

          filteredTotal === 0
            ? h('div', { style: Object.assign({}, S.muted, { padding: '28px 0', textAlign: 'center' }) }, keyword ? '没有匹配的能力' : '这个仓库里还没有能力条目')
            : null,

          sections.map(function (section) {
            if (!section.items.length) return null
            return h(
              'div',
              { key: section.type.key },
              h('div', { style: S.sectionTitle }, section.type.label, h('span', { style: { fontWeight: 400 } }, String(section.items.length))),
              h(
                'div',
                { style: S.grid },
                section.items.map(function (item) {
                  return h(
                    'button',
                    { key: item.type + '/' + item.id, style: S.card, onClick: function () { openCard(item) } },
                    h(
                      'div',
                      { style: S.cardTop },
                      h('span', { style: S.badge(item.type) }, section.type.label),
                      item.installed === null
                        ? null
                        : h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)' } },
                            h('span', { style: S.dot(item.installed) }),
                            item.installed ? '已安装' : '未安装',
                          ),
                    ),
                    h('div', { style: S.cardName }, item.name),
                    h('div', { style: S.cardDesc }, item.description || '（无描述）'),
                    h(
                      'div',
                      { style: S.cardFoot },
                      h('span', null, item.version ? 'v' + item.version : '—'),
                      h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '58%' } }, item.id),
                    ),
                  )
                }),
              ),
            )
          }),

          h('div', { style: S.footer },
            '能力仓库只读。点击卡片查看说明；「新建 DSH 会话」只传目录，模型、凭据、工具、技能与会话全部由 DSH 本体提供 —— 能力包不再各自接入 AI。',
          ),
        ),

        openItem
          ? h(
              'div',
              { style: S.overlay, onClick: function (event) { if (event.target === event.currentTarget) setOpenItem(null) } },
              h(
                'div',
                { style: S.drawer },
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
                  h('span', { style: S.badge(openItem.type) }, openItem.type),
                  h('button', { style: S.button, onClick: function () { setOpenItem(null) } }, '关闭'),
                ),
                h('h3', { style: { margin: '10px 0 4px', fontSize: '16px' } }, openItem.name),
                h('div', { style: S.subtitle }, openItem.path),
                openItem.description ? h('p', { style: { fontSize: '13px', lineHeight: 1.6 } }, openItem.description) : null,
                h(
                  'div',
                  { style: { display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' } },
                  h('button', { style: S.button, disabled: busyId === openItem.id, onClick: function () { startSession(openItem) } },
                    busyId === openItem.id ? '正在新建…' : '新建 DSH 会话',
                  ),
                  h('button', { style: S.button, onClick: function () { copyPath(openItem) } }, '复制路径'),
                ),
                h('div', { style: Object.assign({}, S.sectionTitle, { marginTop: '18px' }) },
                  detail && detail.file ? detail.file : '说明',
                  detail && detail.truncated ? h('span', { style: { fontWeight: 400 } }, '（已截断）') : null,
                ),
                detail && detail.loading
                  ? h('div', { style: S.muted }, '读取中…')
                  : detail && detail.missing
                    ? h('div', { style: S.muted }, '这个能力没有 SKILL.md / README.md')
                    : h('pre', { style: S.pre }, (detail && detail.content) || ''),
              ),
            )
          : null,
      )
    }

    /* ---------------- 注册 ---------------- */

    function apply(ctx) {
      // 行配置：优先加载器注入的 `config`（与服务端同一份），其次宿主半提供的兼容名。
      var config =
        (ctx.get && (ctx.get('config') || ctx.get('aiCapabilityConfig'))) || {}
      var showSidebarButton = config.showSidebarButton !== false
      var sidebarTitle = config.sidebarTitle || 'AI 能力'

      if (ctx.slots && ctx.slots.inject) {
        ctx.slots.inject('main', function () {
          return ctx.slots.register(
            { name: 'main', key: PANEL_ID },
            function () { return h(CapabilityPanel, { appCtx: ctx }) },
          )
        })

        if (showSidebarButton) {
          ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register(
              { name: 'sidebar.panellist', id: PANEL_ID, order: 90, icon: 'grid', label: function () { return sidebarTitle } },
              function (props) { return h(CapabilityIcon, { size: (props && props.size) || 20 }) },
            )
          })
        }
      }
    }

    module.exports.PANEL_ID = PANEL_ID
    module.exports.inject = ['slots']
    module.exports.apply = apply
    return module.exports
  },
})
