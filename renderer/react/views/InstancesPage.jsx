import { SvgIcon } from '../components/SvgIcon.jsx';

function InstanceIconButton({ title, action, id, name }) {
  return (
    <button className="icon-btn" type="button" title={title} aria-label={title} data-action={action} data-id={id}>
      <SvgIcon name={name} />
    </button>
  );
}

function InstanceActions({ instance }) {
  if (instance.isRunning) {
    return (
      <>
        <button className="btn btn-sm btn-danger" type="button" data-action="stop-instance" data-id={instance.id}>
          <SvgIcon name="stop" size={12} /> 结束
        </button>
        <InstanceIconButton title="查看存档" action="instance-saves" id={instance.id} name="save" />
        <InstanceIconButton title="运行日志" action="open-logs" id={instance.id} name="terminal2" />
        <InstanceIconButton title="模组设置" action="component-settings" id={instance.id} name="layers" />
      </>
    );
  }
  if (instance.status === 'ready') {
    return (
      <>
        <button className="btn btn-sm btn-primary" type="button" data-action="launch-instance" data-id={instance.id} disabled={instance.launchBusy}>
          {instance.launchBusy ? <span className="spinner" /> : <SvgIcon name="play" size={12} />} 启动
        </button>
        <InstanceIconButton title="查看存档" action="instance-saves" id={instance.id} name="save" />
        <InstanceIconButton title="模组设置" action="component-settings" id={instance.id} name="layers" />
        <InstanceIconButton title="运行日志" action="open-logs" id={instance.id} name="terminal2" />
        <InstanceIconButton title="打开实例文件夹" action="open-instance-folder" id={instance.id} name="folder" />
        <InstanceIconButton title="重命名" action="rename-instance" id={instance.id} name="edit" />
      </>
    );
  }
  return (
    <>
      <button className="btn btn-sm btn-secondary" type="button" data-action="repair-instance" data-id={instance.id} disabled={instance.repairBusy}>
        {instance.repairBusy ? <span className="spinner" /> : <SvgIcon name="refresh" size={12} />} 修复
      </button>
      <InstanceIconButton title="模组设置" action="component-settings" id={instance.id} name="layers" />
      <InstanceIconButton title="运行日志" action="open-logs" id={instance.id} name="terminal2" />
      <InstanceIconButton title="打开实例文件夹" action="open-instance-folder" id={instance.id} name="folder" />
    </>
  );
}

export function InstancesPage({ data }) {
  return (
    <div className="page-enter" data-react-view="instances">
      <div className="page-head">
        <div className="page-head-copy">
          <div className="eyebrow">Instances</div>
          <h1 className="page-title">实例管理</h1>
          <p className="page-subtitle">每个实例拥有独立的存档、模组与配置，版本文件在实例之间共享。</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" type="button" data-action="open-game-dir">
            <SvgIcon name="folder" /> 打开目录
          </button>
          <button className="btn btn-primary" type="button" data-action="open-create">
            <SvgIcon name="plus" /> 新建实例
          </button>
        </div>
      </div>
      <div className="instance-grid">
        {data.instances.map((instance) => (
          <article
            className={`instance-tile ${instance.loader} ${instance.isActive ? 'active' : ''}`}
            data-action="activate-instance"
            data-id={instance.id}
            key={instance.id}
          >
            <span className="tile-glow" />
            <div className="tile-top">
              <span className="loader-mark">{instance.loaderMark}</span>
              <span className="tile-status">
                <span className={`chip ${instance.statusTone}`}>{instance.isRunning ? <span className="dot-online" /> : null}{instance.statusLabel}</span>
              </span>
            </div>
            <h3 className="tile-name">{instance.name}</h3>
            <div className="tile-meta">
              <span className="chip">{instance.versionId}</span>
              <span className={`chip ${instance.loaderTone}`}>
                {instance.loaderLabel}{instance.loaderVersion ? ` ${instance.loaderVersion}` : ''}
              </span>
              {instance.isActive ? <span className="chip green">当前</span> : null}
            </div>
            <div className="tile-foot">
              <span className="tile-time"><SvgIcon name="clock" size={12} /> {instance.lastPlayedLabel}</span>
              <div className="tile-actions">
                <InstanceActions instance={instance} />
                <InstanceIconButton title="删除实例" action="delete-instance" id={instance.id} name="trash" />
              </div>
            </div>
            {instance.status === 'error' && instance.lastError ? (
              <div className="form-note tile-error" title={instance.lastError}>{instance.lastError}</div>
            ) : null}
          </article>
        ))}
        <button className="create-tile" type="button" data-action="open-create">
          <span className="plus-circle"><SvgIcon name="plus" size={21} /></span>
          <strong>创建新实例</strong>
          <p>选择原版、Fabric 或 Forge</p>
        </button>
      </div>
    </div>
  );
}
