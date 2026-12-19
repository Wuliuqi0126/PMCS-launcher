import React from 'react';
import { createRoot } from 'react-dom/client';
import { InstancesPage } from './views/InstancesPage.jsx';
import { HomePage } from './views/HomePage.jsx';
import { SettingsPage } from './views/SettingsPage.jsx';
import { VersionsPage } from './views/VersionsPage.jsx';
import { ModsPage } from './views/ModsPage.jsx';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function Splash() {
  return (
    <div className="splash" id="splash" role="status" aria-live="polite">
      <div className="splash-glow" />
      <div className="splash-grid" />
      <span className="splash-particle sp-a" />
      <span className="splash-particle sp-b" />
      <span className="splash-particle sp-c" />
      <div className="splash-inner">
        <div className="splash-logo-wrap">
          <span className="splash-ring" />
          <img className="splash-logo" src="../assets/icon.png" alt="PMCS launcher" />
        </div>
        <div className="splash-wordmark">PMCS<span>launcher</span></div>
        <div className="splash-sub">PMCS LAUNCHER · PIXEL EDITION</div>
        <div className="splash-bar"><span /></div>
        <div className="splash-status" id="splash-status">正在加载本地配置…</div>
      </div>
      <div className="splash-footer">PMCS launcher · Windows x64</div>
    </div>
  );
}

function Wallpaper() {
  return (
    <div className="wallpaper" aria-hidden="true">
      <div className="wallpaper-glow glow-a" />
      <div className="wallpaper-glow glow-b" />
      <div className="wallpaper-grid" />
      <div className="wallpaper-noise" />
    </div>
  );
}

function TitleBar() {
  return (
    <header className="titlebar" id="titlebar">
      <div className="titlebar-drag">
        <span className="titlebar-mark" id="titlebar-mark" />
        <span className="titlebar-title">PMCS launcher</span>
        <span className="titlebar-sep" />
        <span className="titlebar-sub">PMCS LAUNCHER</span>
      </div>
      <button id="update-btn" className="update-btn" type="button" data-action="open-update" aria-label="发现新版本" hidden>新版本</button>
      <button id="task-center-btn" className="task-center-btn" type="button" data-action="open-task-center" aria-label="打开任务中心" hidden>
        <span className="task-center-dot" />
        <span>任务中心</span>
        <span id="task-center-count" className="task-center-count">0</span>
      </button>
      <div className="window-controls">
        <button className="window-btn" id="win-min" title="最小化" aria-label="最小化">
          <svg width="12" height="12" viewBox="0 0 12 12"><line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        <button className="window-btn" id="win-max" title="最大化" aria-label="最大化">
          <svg width="12" height="12" viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        <button className="window-btn window-close" id="win-close" title="关闭" aria-label="关闭">
          <svg width="12" height="12" viewBox="0 0 12 12"><line x1="2.5" y1="2.5" x2="9.5" y2="9.5" stroke="currentColor" strokeWidth="1.2" /><line x1="9.5" y1="2.5" x2="2.5" y2="9.5" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
      </div>
    </header>
  );
}

function Sidebar() {
  const nav = [
    ['home', 'home', '首页', null],
    ['versions', 'download', '版本库', 'nav-version-badge'],
    ['mods', 'layers', '模组市场', null],
    ['friends', 'users', '好友', null],
    ['lan', 'wifi', '联机游玩', null],
    ['share', 'folder', '共享资源', null],
    ['instances', 'box', '实例管理', 'nav-instance-badge'],
  ];
  return (
    <aside className="sidebar">
      <a className="brand" href="#/home" aria-label="PMCS launcher 首页">
        <span className="brand-logo" id="brand-logo" />
        <span className="brand-copy"><strong>PMCS launcher</strong><small>PMCS LAUNCHER</small></span>
      </a>
      <div className="sidebar-label">游戏</div>
      <nav className="nav" aria-label="主导航">
        {nav.map(([route, icon, label, badge]) => (
          <a className="nav-item" data-route={route} href={`#/${route}`} key={route}>
            <span className="nav-icon" data-icon={icon} />
            <span>{label}</span>
            {badge ? <span className="nav-badge" id={badge} hidden /> : null}
          </a>
        ))}
      </nav>
      <div className="sidebar-label">启动器</div>
      <nav className="nav" aria-label="启动器导航">
        <a className="nav-item" data-route="settings" href="#/settings">
          <span className="nav-icon" data-icon="settings" />
          <span>设置</span>
        </a>
      </nav>
      <div className="sidebar-spacer" />
      <button className="support-author" id="support-author" type="button" data-action="open-sponsor" title="自愿赞赏，不绑定任何特权">
        <span className="support-author-icon" data-icon="coffee" />
        <span className="support-author-copy"><strong>支持作者</strong><small>自愿赞赏</small></span>
      </button>
      <button className="account-card" id="account-card" type="button">
        <span className="avatar" id="account-avatar" />
        <span className="account-meta"><strong id="account-name">Steve</strong><small id="account-type">未登录账号</small></span>
        <span className="account-chevron" data-icon="chevronRight" />
      </button>
      <div className="sidebar-footer">
        <span className="dot-online" />
        <span>就绪</span>
        <span className="footer-dot">·</span>
        <span id="footer-source">Mojang 官方源</span>
      </div>
    </aside>
  );
}

class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty-state" data-react-view="error">
        <div className="empty-icon">!</div>
        <h3>页面渲染失败</h3>
        <p>{this.state.error.message || String(this.state.error)}</p>
        <div className="empty-actions">
          <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>重新加载</button>
        </div>
      </div>
    );
  }
}

let routeRoot = null;
let routeView = null;
let routeName = '';

function unmountReactView() {
  if (!routeRoot) return;
  routeRoot.unmount();
  routeRoot = null;
  routeView = null;
  routeName = '';
}

function mountReactView(view, name, element) {
  if (!view) return;
  if (routeRoot && (routeView !== view || routeName !== name)) unmountReactView();
  if (!routeRoot) routeRoot = createRoot(view);
  routeView = view;
  routeName = name;
  routeRoot.render(<ViewErrorBoundary>{element}</ViewErrorBoundary>);
}

function mountInstances(view, data) {
  mountReactView(view, 'instances', <InstancesPage data={data} />);
}

function mountHome(view, data) {
  mountReactView(view, 'home', <HomePage data={data} />);
}

function mountSettings(view, data) {
  mountReactView(view, 'settings', <SettingsPage data={data} />);
}

function mountVersions(view, data) {
  mountReactView(view, 'versions', <VersionsPage data={data} />);
}

function mountMods(view, data) {
  mountReactView(view, 'mods', <ModsPage data={data} />);
}

window.pmcsReact = {
  mountHome,
  mountInstances,
  mountSettings,
  mountVersions,
  mountMods,
  unmountView: unmountReactView,
};

function App() {
  React.useEffect(() => {
    let cancelled = false;
    import('../app.js').catch((err) => {
      if (cancelled) return;
      const view = document.getElementById('view');
      if (view) view.innerHTML = `<div class="empty-state"><div class="empty-icon">!</div><h3>渲染入口加载失败</h3><p>${escapeHtml(err && err.message ? err.message : err)}</p></div>`;
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <Splash />
      <Wallpaper />
      <div className="app-shell">
        <TitleBar />
        <div className="app-body">
          <Sidebar />
          <main className="main-scroll" id="main-scroll">
            <div className="view" id="view">
              <div className="boot-loader"><div className="boot-cube" id="boot-cube" /><p>正在整理方块世界…</p></div>
            </div>
          </main>
        </div>
      </div>
      <div id="modal-root" />
      <div id="toast-root" className="toast-stack" aria-live="polite" />
      <div id="task-root" className="task-stack" aria-live="polite" />
      <div id="scan-toast-root" className="scan-toast-stack" aria-live="polite" />
      <div id="resource-scan-root" className="resource-scan-root" aria-live="polite" />
    </>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
