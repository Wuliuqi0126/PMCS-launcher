import { SvgIcon } from '../components/SvgIcon.jsx';

const MODULES = [
  ['mods', 'box', '模组'],
  ['modpacks', 'layers', '整合包'],
  ['resourcepacks', 'folder', '材质包'],
  ['shaders', 'sun', '光影'],
  ['skins', 'user', '皮肤'],
];

const CATEGORY_LABELS = {
  optimization: '优化',
  utility: '实用',
  adventure: '冒险',
  decoration: '装饰',
  technology: '科技',
  magic: '魔法',
  worldgen: '世界生成',
  library: '前置库',
  storage: '存储',
  equipment: '装备',
  mobs: '生物',
  management: '管理',
};

function formatNumber(value) {
  return new Intl.NumberFormat('zh-CN', {
    notation: Number(value) > 999999 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(Number(value) || 0);
}

function ModIcon({ item }) {
  const name = item.title || item.filename || 'Mod';
  return (
    <span className="mod-icon">
      {item.iconUrl
        ? <img src={item.iconUrl} alt="" loading="lazy" draggable="false" />
        : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ModCard({ mod, content }) {
  const installed = content.installed.some((item) => item.projectId === mod.projectId);
  const installing = content.installing.includes(mod.projectId);
  const tags = [...new Set((mod.categories || []).filter((category) => !['fabric', 'forge', 'neoforge', 'quilt', 'client', 'server'].includes(category)))].slice(0, 3);
  const action = content.module === 'modpacks' ? 'install-modpack' : content.module === 'shaders' ? 'install-shader' : 'install-mod';
  const moduleName = content.module;
  const actionLabel = content.module === 'modpacks' ? '安装整合包' : content.module === 'shaders' ? '安装光影' : content.module === 'resourcepacks' ? '安装材质包' : '安装';
  return (
    <article className="mod-card">
      <div className="mod-head">
        <ModIcon item={mod} />
        <div className="mod-title"><h3 title={mod.title}>{mod.title}</h3><p>by {mod.author || '未知作者'}</p></div>
      </div>
      <p className="mod-desc" title={mod.description}>{mod.description}</p>
      <div className="mod-tags">
        <span className="chip mod-source-chip">来源：{mod.source === 'curseforge' ? 'CurseForge' : 'Modrinth'}</span>
        <span className="chip">{content.module === 'shaders' ? '光影' : content.module === 'modpacks' ? '整合包' : content.module === 'resourcepacks' ? '材质包' : content.target?.loaderLabel}</span>
        {tags.map((tag) => <span className="chip" key={tag}>{CATEGORY_LABELS[tag] || tag}</span>)}
      </div>
      <div className="mod-foot">
        <div className="mod-stats">
          <span className="mod-stat"><SvgIcon name="download" size={12} /> {formatNumber(mod.downloads)}</span>
          <span className="mod-stat"><SvgIcon name="star" size={12} /> {formatNumber(mod.follows)}</span>
        </div>
        <button
          className={`btn btn-sm ${installed ? 'btn-ghost' : 'btn-secondary'}`}
          type="button"
          data-action={action}
          data-id={mod.projectId}
          data-source={mod.source || 'modrinth'}
          data-module={moduleName}
          disabled={installed || installing}
        >
          {installing
            ? <><span className="spinner light" /> 安装中</>
            : installed
              ? <><SvgIcon name="check" size={12} /> 已安装</>
              : <><SvgIcon name="download" size={12} /> {actionLabel}</>}
        </button>
      </div>
    </article>
  );
}

function InstalledContent({ content }) {
  const isSimple = ['shaders', 'modpacks', 'resourcepacks'].includes(content.module);
  if (content.installedLoading && !content.installed.length) {
    return (
      <div className="installed-panel panel">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="installed-row" key={index}>
            <div className="skeleton" style={{ height: 12, width: '60%' }} />
            <div className="skeleton" style={{ height: 12, width: '40%' }} />
            <div /><div />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="installed-panel panel">
      <div className="installed-head"><span>{content.contentLabel}文件</span><span>版本</span><span>状态</span><span style={{ textAlign: 'right' }}>操作</span></div>
      {content.installed.length ? content.installed.map((item) => (
        <div className={`installed-row ${item.enabled ? '' : 'disabled'}`} key={item.filename}>
          <div className="installed-file"><ModIcon item={item} /><div><strong>{item.title}</strong><span>{item.filename}</span></div></div>
          <div className="version-date">{item.versionNumber || '—'}</div>
          <div>
            {isSimple
              ? <span className="chip">已安装</span>
              : (
                <button
                  className={`toggle ${item.enabled ? 'on' : ''}`}
                  type="button"
                  title={item.enabled ? '停用模组' : '启用模组'}
                  aria-label={item.enabled ? '停用模组' : '启用模组'}
                  data-action="toggle-mod"
                  data-file={item.filename}
                  data-enabled={item.enabled ? '1' : '0'}
                />
              )}
          </div>
          <div className="installed-actions">
            <button
              className="icon-btn danger"
              type="button"
              title={`删除${content.contentLabel}`}
              aria-label={`删除${content.contentLabel}`}
              data-action={content.module === 'shaders' ? 'delete-shader' : content.module === 'modpacks' || content.module === 'resourcepacks' ? 'delete-content' : 'delete-mod'}
              data-module={content.module}
              data-file={item.filename}
            >
              <SvgIcon name="trash" />
            </button>
          </div>
        </div>
      )) : (
        <div className="table-empty">
          还没有安装{content.contentLabel}。<br /><span className="faint">去「发现{content.contentLabel}」看看适合当前实例的内容。</span>
        </div>
      )}
    </div>
  );
}

function SkinContent({ content }) {
  const skins = content.skins || {};
  const items = skins.items || [];
  return (
    <>
      <div className="skin-toolbar panel">
        <div>
          <strong>我的皮肤库</strong>
          <span>选择皮肤后点「应用到游戏」；启动器会自动安装 CustomSkinLoader，并写入当前实例的本地皮肤目录。{content.target ? `当前实例：${content.target.name}` : ''}</span>
        </div>
        <div className="skin-toolbar-actions">
          <button className="btn btn-secondary btn-sm" type="button" data-action="open-skins-folder"><SvgIcon name="folder" size={13} /> 打开文件夹</button>
          <button className="btn btn-primary btn-sm" type="button" data-action="import-skin" disabled={skins.importing}>
            {skins.importing ? <><span className="spinner" /> 导入中</> : <><SvgIcon name="plus" size={14} /> 导入皮肤</>}
          </button>
        </div>
      </div>
      {skins.loading && !items.length ? (
        <div className="skin-grid">{Array.from({ length: 4 }, (_, index) => <div className="skin-card" key={index}><div className="skeleton" style={{ height: 180, borderRadius: 9 }} /></div>)}</div>
      ) : null}
      {!skins.loading && !items.length ? (
        <div className="panel empty-state skin-empty">
          <div className="empty-icon"><SvgIcon name="user" size={30} /></div>
          <h3>还没有导入皮肤</h3>
          <p>支持 64×64 或 64×32 的 PNG 皮肤文件。导入后点「应用到游戏」，启动器会自动安装 CustomSkinLoader。</p>
          <div className="empty-actions"><button className="btn btn-primary" type="button" data-action="import-skin"><SvgIcon name="plus" /> 导入第一张皮肤</button></div>
        </div>
      ) : null}
      {items.length ? (
        <div className="skin-grid">
          {items.map((item) => (
            <article className={`skin-card ${item.applied ? 'applied' : ''}`} key={item.filename}>
              <div className="skin-preview-wrap">
                <img className="skin-preview" src={item.dataUrl} alt={item.filename} draggable="false" />
                {item.applied ? <span className="skin-applied-badge">已应用</span> : null}
              </div>
              <div className="skin-card-foot">
                <div className="skin-card-copy"><strong title={item.filename}>{item.filename}</strong><span>{item.width}×{item.height} · {(item.size / 1024).toFixed(1)} KB</span></div>
                <button className="icon-btn danger" type="button" title="删除皮肤" aria-label="删除皮肤" data-action="delete-skin" data-file={item.filename}><SvgIcon name="trash" size={14} /></button>
              </div>
              <button
                className={`btn btn-sm ${item.applied ? 'btn-secondary' : 'btn-primary'} skin-apply-btn`}
                type="button"
                data-action="apply-skin"
                data-file={item.filename}
                disabled={Boolean(skins.applying)}
                title={item.applied ? '重新应用到此实例' : ''}
              >
                {skins.applying === item.filename ? <><span className="spinner" /> 应用中</> : <><SvgIcon name="play" size={11} /> {item.applied ? '重新应用' : '应用到游戏'}</>}
              </button>
            </article>
          ))}
        </div>
      ) : null}
      <div className="skin-sites panel">
        <div className="mod-resource-head"><SvgIcon name="compass" size={16} /><strong>在线皮肤资源站</strong><span>在浏览器中挑选后下载 PNG，再导入这里</span></div>
        <div className="mod-resource-links">
          <button type="button" data-action="external" data-url="https://namemc.com/">NameMC<span>正版皮肤 / 披风查询</span></button>
          <button type="button" data-action="external" data-url="https://skinmc.net/">SkinMC<span>皮肤库 / 玩家皮肤</span></button>
          <button type="button" data-action="external" data-url="https://www.minecraftskins.com/">MinecraftSkins<span>大量 Java 皮肤</span></button>
          <button type="button" data-action="external" data-url="https://www.planetminecraft.com/skins/">Planet Minecraft<span>社区皮肤</span></button>
        </div>
      </div>
    </>
  );
}

function ModsContent({ data }) {
  if (data.module === 'skins') return <div id="mods-content"><SkinContent content={data} /></div>;
  if (data.module === 'mods' && data.target?.loader === 'vanilla') {
    return (
      <div id="mods-content">
        <div className="panel empty-state">
          <div className="empty-icon"><SvgIcon name="layers" size={30} /></div>
          <h3>需要模组加载器</h3><p>原版实例不能加载 Mod。创建一个 Fabric 或 Forge 实例，或在上方切换到已有模组实例。</p>
          <div className="empty-actions"><button className="btn btn-primary" type="button" data-action="open-create"><SvgIcon name="plus" /> 创建模组实例</button></div>
        </div>
      </div>
    );
  }
  if (data.tab === 'installed') return <div id="mods-content"><InstalledContent content={data} /></div>;
  if (data.error) {
    return (
      <div id="mods-content">
        <div className="panel empty-state"><div className="empty-icon"><SvgIcon name="alert" size={30} /></div><h3>{data.contentLabel}加载失败</h3><p>{data.error}</p><div className="empty-actions"><button className="btn btn-secondary" type="button" data-action="refresh-mods"><SvgIcon name="refresh" /> 重新加载</button></div></div>
      </div>
    );
  }
  if (data.loading && !data.hasData) {
    return (
      <div id="mods-content">
        <div className="mod-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="mod-card" key={index}>
              <div className="mod-head"><div className="skeleton" style={{ width: 48, height: 48, borderRadius: 12 }} /><div style={{ flex: 1 }}><div className="skeleton" style={{ height: 12, width: '55%', marginBottom: 8 }} /><div className="skeleton" style={{ height: 9, width: '35%' }} /></div></div>
              <div className="skeleton" style={{ height: 10, width: '92%', marginTop: 15 }} />
              <div className="skeleton" style={{ height: 10, width: '75%', marginTop: 7 }} />
              <div className="skeleton" style={{ height: 28, width: '100%', marginTop: 18 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (!data.hasData || !data.hits.length) {
    return (
      <div id="mods-content">
        <div className="panel empty-state"><div className="empty-icon"><SvgIcon name="search" size={30} /></div><h3>没有找到兼容{data.contentLabel}</h3><p>试试更换关键词，或确认当前参考实例的游戏版本。</p><div className="empty-actions"><button className="btn btn-secondary" type="button" data-action="clear-mods-search">清除搜索</button><button className="btn btn-ghost" type="button" data-action="external" data-url={`https://search.mcmod.cn/s?key=${encodeURIComponent(data.query || '')}`}><SvgIcon name="external" size={14} /> 在 MC百科搜索</button></div></div>
      </div>
    );
  }
  return (
    <div id="mods-content">
      {data.queryHint ? (
        <div className="mods-query-hint">
          {data.queryHint.type === 'translated'
            ? <><SvgIcon name="globe" size={13} /> 中文检索：<strong>{data.queryHint.original}</strong> → 英文关键词 <strong>{data.queryHint.searchQuery}</strong> · 结果标题保持英文原名</>
            : <><SvgIcon name="info" size={13} /> 未识别这个中文关键词，已按原文搜索；可尝试“钠 / 优化 / 机械动力 / 连锁采集”。<button className="link-text" type="button" data-action="external" data-url={`https://search.mcmod.cn/s?key=${encodeURIComponent(data.queryHint.original)}`}>在 MC百科搜索</button></>}
        </div>
      ) : null}
      <div className="mod-grid">{data.hits.map((mod) => <ModCard mod={mod} content={data} key={mod.projectId} />)}</div>
      {data.loading ? <div className="load-more-wrap"><span className="spinner light" /></div> : null}
      {data.hits.length < data.total
        ? <div className="load-more-wrap"><button className="btn btn-secondary" type="button" data-action="load-more-mods">加载更多 <span className="faint">({data.hits.length} / {data.total})</span></button></div>
        : <div className="load-more-wrap"><span className="faint" style={{ fontSize: 10 }}>已经到底了 · 共 {data.total} 个结果</span></div>}
    </div>
  );
}

export function ModsPage({ data }) {
  const { page, target } = data;
  return (
    <div className="page-enter" data-react-view="mods">
      <div className="page-head">
        <div className="page-head-copy">
          <div className="eyebrow">{page.eyebrow}</div>
          <h1 className="page-title">{page.title}</h1>
          <p className="page-subtitle">{page.subtitle}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" type="button" data-action={page.folderAction} disabled={!target}>
            <SvgIcon name="folder" /> {page.folderLabel}
          </button>
          <button className="btn btn-primary" type="button" data-action="open-create"><SvgIcon name="plus" /> 新建实例</button>
        </div>
      </div>

      {data.emptyMode === 'no-instances' ? (
        <div className="panel empty-state">
          <div className="empty-icon"><SvgIcon name="box" size={30} /></div>
          <h3>先创建一个实例</h3>
          <p>模组和光影需要绑定具体的游戏版本；创建实例后即可在这里分类浏览。</p>
          <div className="empty-actions"><button className="btn btn-primary" type="button" data-action="open-create"><SvgIcon name="plus" /> 创建实例</button></div>
        </div>
      ) : null}
      {data.emptyMode === 'no-target' ? <div className="panel empty-state"><h3>没有可用实例</h3></div> : null}

      {!data.emptyMode ? (
        <>
          <div className="mods-module-tabs">
            {MODULES.map(([module, icon, label]) => (
              <button className={`mods-module ${data.module === module ? 'active' : ''}`} type="button" data-action="mods-module" data-module={module} key={module}>
                <SvgIcon name={icon} /> {label}
              </button>
            ))}
          </div>

          <div className="toolbar panel mods-toolbar">
            <div className="target-instance">
              <span className="target-label">目标实例</span>
              <select id="mods-instance-select" defaultValue={target.id}>
                {data.instances.map((instance) => (
                  <option value={instance.id} key={instance.id}>{instance.name} · {instance.loaderLabel} {instance.versionId}</option>
                ))}
              </select>
              <div className="target-chips">
                <span className={`chip ${target.loaderTone}`}>{target.loaderLabel}</span>
                <span className="chip">{target.versionId}</span>
              </div>
            </div>
            <div className="toolbar-right">
              <button className="icon-btn" type="button" title="刷新" aria-label="刷新" data-action="refresh-mods" disabled={data.refreshing}>
                {data.refreshing ? <span className="spinner light" /> : <SvgIcon name="refresh" size={16} />}
              </button>
            </div>
          </div>

          {data.module !== 'skins' ? (
            <>
              <div className="mods-source-bar">
                <div className="mods-source-copy">
                  <span className="mods-source-mark"><SvgIcon name={data.sourceIcon} /></span>
                  <div><strong>{data.sourceTitle}</strong></div>
                </div>
                <div className="mods-source-actions">
                  {data.module === 'modpacks' ? (
                    <button className="btn btn-secondary btn-sm" type="button" data-action="import-modpack"><SvgIcon name="upload" size={13} /> 导入整合包</button>
                  ) : null}
                  <label className="mods-mirror-toggle" title="CurseForge 始终通过 MCIM；Modrinth 可切换直连">
                    <input type="checkbox" id="mods-mirror" defaultChecked={data.mirror === 'mcim'} /> MCIM 国内镜像
                  </label>
                </div>
              </div>
              {data.vanillaModWarning ? <div className="notice"><SvgIcon name="info" size={16} /><span>原版实例无法加载 Mod。请切换到 Fabric / Forge 实例，或新建一个支持模组的实例。</span></div> : null}
              <div className="mods-tabs">
                <button className={`mods-tab ${data.tab === 'discover' ? 'active' : ''}`} type="button" data-action="mods-tab" data-tab="discover">
                  <SvgIcon name="sparkles" size={14} /> 发现{data.contentLabel}
                </button>
                <button className={`mods-tab ${data.tab === 'installed' ? 'active' : ''}`} type="button" data-action="mods-tab" data-tab="installed">
                  <SvgIcon name="box" size={14} /> 我的{data.contentLabel} <span className="count" id="mods-installed-count">{data.installedCount || ''}</span>
                </button>
                <span className="top-note" style={{ marginLeft: 'auto' }}><span className="dot" /> 数据来自 Modrinth + CurseForge · 聚合搜索</span>
              </div>
              {data.searchVisible ? (
                <div className="toolbar panel" style={{ padding: 10 }}>
                  <div className="search-field">
                    <SvgIcon name="search" size={16} />
                    <input id="mods-query" type="search" placeholder={data.searchPlaceholder} defaultValue={data.query} autoComplete="off" />
                  </div>
                  <div className="toolbar-right">
                    <div className="select-wrap">
                      <select id="mods-sort" defaultValue={data.sort}>
                        <option value="relevance">相关度</option>
                        <option value="downloads">下载量</option>
                        <option value="follows">关注数</option>
                        <option value="newest">最新发布</option>
                        <option value="updated">最近更新</option>
                      </select>
                      <span className="select-arrow"><SvgIcon name="chevronDown" size={14} /></span>
                    </div>
                    <button className="btn btn-secondary btn-sm" type="button" data-action="search-mods"><SvgIcon name="search" size={13} /> 搜索</button>
                  </div>
                </div>
              ) : null}
              <div id="mods-query-hint" className="mods-query-hint" />
            </>
          ) : null}

          <ModsContent data={data.content} />

          {data.module !== 'skins' ? (
            <div className="mod-resource-panel">
              <div className="mod-resource-head"><SvgIcon name="compass" size={16} /><strong>国内社区与参考</strong><span>资料、汉化、光影与避坑入口</span></div>
              <div className="mod-resource-links">
                <button type="button" data-action="external" data-url="https://www.mcmod.cn/">MC百科<span>资料 / 前置依赖</span></button>
                <button type="button" data-action="external" data-url="https://bbsmc.net/">BBSMC<span>中文资源社区</span></button>
                <button type="button" data-action="external" data-url="https://www.minebbs.com/">MineBBS<span>中文资源社区</span></button>
                <button type="button" data-action="external" data-url="https://mod.mcimirror.top/">MCIM<span>CurseForge / Modrinth 镜像</span></button>
                <button type="button" data-action="external" data-url="https://blog.lss233.com/lss233minecraft-mod/">Lss233's Mirror<span>Maven 依赖镜像</span></button>
                <button type="button" data-action="external" data-url="https://www.minegraph.cn/">MGC 中文图形站<span>光影 / 材质</span></button>
                <button type="button" data-action="external" data-url="https://www.minecraftshaders.com/">MinecraftShaders<span>光影参考</span></button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
