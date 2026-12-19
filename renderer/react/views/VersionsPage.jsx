import { SvgIcon } from '../components/SvgIcon.jsx';

function VersionFeature({ version }) {
  if (!version) return null;
  return (
    <div className={`version-feature ${version.snapshot ? 'snapshot' : ''}`}>
      <div className="feature-top">
        <span className="feature-label">{version.snapshot ? '最新快照' : '最新正式版'}</span>
        {version.installed ? <span className="chip green">已下载</span> : <span className="chip">官方源</span>}
      </div>
      <div>
        <div className="feature-version">{version.id}</div>
        <div className="feature-meta"><span>{version.dateLabel}</span><span>·</span><span>{version.typeLabel}</span></div>
      </div>
      <div className="feature-actions">
        {version.installed ? (
          <button className="btn btn-sm btn-secondary" type="button" data-action="create-with-version" data-id={version.id}>
            <SvgIcon name="plus" size={12} /> 创建实例
          </button>
        ) : (
          <button className="btn btn-sm btn-primary" type="button" data-action="install-version" data-id={version.id} disabled={version.installing}>
            {version.installing ? <><span className="spinner" /> 下载中</> : <><SvgIcon name="download" size={12} /> 立即下载</>}
          </button>
        )}
        <button className="btn btn-sm btn-ghost" type="button" data-action="version-detail" data-id={version.id}>版本详情</button>
      </div>
      <span className="feature-art"><SvgIcon name={version.snapshot ? 'sparkles' : 'shield'} size={96} /></span>
    </div>
  );
}

function VersionRow({ version }) {
  return (
    <div className={`version-row ${version.installed ? 'installed' : ''}`}>
      <div className="version-name"><span className="v-dot" /><span>{version.id}</span></div>
      <div><span className={`chip ${version.typeTone}`}>{version.typeLabel}</span></div>
      <div className="version-date">{version.dateLabel}</div>
      <div className={`version-status ${version.installed ? 'ok' : ''}`}>
        {version.installed ? <><SvgIcon name="check" size={12} /> 已下载</> : '未下载'}
      </div>
      <div className="version-action">
        <button className="icon-btn" type="button" title="详情" aria-label="详情" data-action="version-detail" data-id={version.id}><SvgIcon name="info" /></button>
        {version.installed ? (
          <>
            <button className="btn btn-sm btn-secondary" type="button" data-action="create-with-version" data-id={version.id}>创建实例</button>
            <button className="icon-btn danger" type="button" title="卸载版本" aria-label="卸载版本" data-action="uninstall-version" data-id={version.id}><SvgIcon name="trash" size={14} /></button>
          </>
        ) : (
          <button className="btn btn-sm btn-secondary" type="button" data-action="install-version" data-id={version.id} disabled={version.installing}>
            {version.installing ? <span className="spinner light" /> : '下载'}
          </button>
        )}
      </div>
    </div>
  );
}

function DownloadedRow({ version }) {
  return (
    <div className="downloaded-row">
      <div className="version-name"><span className="v-dot" /><strong>{version.id}</strong><span className="version-date">{version.dateLabel}</span></div>
      <span className={`chip ${version.typeTone}`}>{version.typeLabel}</span>
      <div className="downloaded-actions">
        <button className="btn btn-sm btn-secondary" type="button" data-action="create-with-version" data-id={version.id}>创建实例</button>
        <button className="btn btn-sm btn-ghost danger-text" type="button" data-action="uninstall-version" data-id={version.id}><SvgIcon name="trash" size={12} /> 卸载</button>
      </div>
    </div>
  );
}

function VersionsBody({ data }) {
  if (data.loading && !data.loaded) {
    return (
      <div className="version-table panel">
        {Array.from({ length: 8 }, (_, index) => (
          <div className="version-row" key={index}>
            <div className="skeleton" style={{ height: 13, width: 110 }} />
            <div className="skeleton" style={{ height: 20, width: 58 }} />
            <div className="skeleton" style={{ height: 12, width: 74 }} />
            <div className="skeleton" style={{ height: 12, width: 50 }} />
            <div />
          </div>
        ))}
      </div>
    );
  }
  if (data.error) {
    return (
      <div className="panel empty-state">
        <div className="empty-icon"><SvgIcon name="alert" size={30} /></div>
        <h3>版本清单加载失败</h3><p>{data.error}</p>
        <div className="empty-actions"><button className="btn btn-primary" type="button" data-action="refresh-versions"><SvgIcon name="refresh" /> 重试</button></div>
      </div>
    );
  }
  if (!data.loaded) return null;
  if (data.installedMode) {
    return (
      <div className="downloaded-sections">
        {[
          { key: 'releases', title: '已下载正式版', eyebrow: 'RELEASES', tone: 'green', rows: data.installedReleases },
          { key: 'snapshots', title: '已下载快照', eyebrow: 'SNAPSHOTS', tone: 'amber', rows: data.installedSnapshots },
        ].map((group) => (
          <section className="downloaded-panel panel" key={group.key}>
            <div className="downloaded-head">
              <div><span className="eyebrow">{group.eyebrow}</span><h3>{group.title}</h3></div>
              <span className={`chip ${group.tone}`}>{group.rows.length} 个</span>
            </div>
            {group.rows.length ? group.rows.map((version) => <DownloadedRow version={version} key={version.id} />) : <div className="table-empty">还没有下载{group.key === 'releases' ? '正式版' : '快照'}</div>}
          </section>
        ))}
      </div>
    );
  }
  return (
    <>
      <div className="version-table panel">
        <div className="version-table-head"><span>版本</span><span>类型</span><span>发布日期</span><span>状态</span><span style={{ textAlign: 'right' }}>操作</span></div>
        {data.visible.length
          ? data.visible.map((version) => <VersionRow version={version} key={version.id} />)
          : <div className="table-empty">没有找到匹配的版本<br /><span className="faint">试试更短的关键词或切换筛选条件</span></div>}
      </div>
      {data.hasMore ? (
        <div className="load-more-wrap">
          <button className="btn btn-secondary" type="button" data-action="load-more-versions">
            加载更多 <span className="faint">({data.visible.length} / {data.total})</span>
          </button>
        </div>
      ) : null}
    </>
  );
}

export function VersionsPage({ data }) {
  return (
    <div className="page-enter" data-react-view="versions">
      <div className="page-head">
        <div className="page-head-copy">
          <div className="eyebrow">Official Versions</div>
          <h1 className="page-title">版本库</h1>
          <p className="page-subtitle">版本清单来自 Mojang 官方 Piston 服务，下载后可在任意原版实例中复用。</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" type="button" data-action="refresh-versions" disabled={data.loading}>
            {data.loading ? <span className="spinner light" /> : <SvgIcon name="refresh" />} 刷新清单
          </button>
          <button className="btn btn-primary" type="button" data-action="open-create"><SvgIcon name="plus" /> 新建实例</button>
        </div>
      </div>
      <div id="version-features">
        {data.features.release || data.features.snapshot ? (
          <div className="feature-grid">
            <VersionFeature version={data.features.release} />
            <VersionFeature version={data.features.snapshot} />
          </div>
        ) : null}
      </div>
      <div className="toolbar panel">
        <div className="search-field">
          <SvgIcon name="search" size={16} />
          <input id="version-search" type="search" placeholder="搜索版本号，例如 1.21.1 或 26.3" defaultValue={data.query} autoComplete="off" />
        </div>
        <div className="segmented" data-role="version-filter">
          {[['release', '正式版'], ['snapshot', '快照'], ['installed', '已下载'], ['all', '全部']].map(([filter, label]) => (
            <button type="button" data-action="set-version-filter" data-filter={filter} className={data.filter === filter ? 'active' : ''} key={filter}>{label}</button>
          ))}
        </div>
        <div className="toolbar-right"><span className="top-note"><span className="dot" /> 官方源</span></div>
      </div>
      <div id="versions-body"><VersionsBody data={data} /></div>
    </div>
  );
}
