// ==== ACTIONS / ROUTER GLUE ====

function updateUpdateButton() {
  const btn = $('#update-btn');
  if (!btn) return;
  const data = state.update.data;
  btn.hidden = !data?.available;
  btn.textContent = state.update.checking ? '检查更新…' : `新版本 ${data?.latest || ''}`;
}

async function checkForUpdates(manual = false) {
  if (!manual && state.boot?.config?.autoCheckUpdates === false) return null;
  if (state.update.checking) return null;
  state.update.checking = true;
  updateUpdateButton();
  try {
    const data = await api.invoke('updater:check', { force: manual });
    state.update.data = data;
    state.update.error = data.error || '';
    updateUpdateButton();
    if (manual && !data.available) toast('已经是最新版本', data.current, 'success');
    if (manual && data.error) toast('检查更新失败', data.error, 'error');
    return data;
  } catch (err) {
    state.update.error = cleanError(err);
    if (manual) toast('检查更新失败', state.update.error, 'error');
  } finally {
    state.update.checking = false;
    updateUpdateButton();
  }
}

function openUpdateModal() {
  const data = state.update.data;
  if (!data?.available) {
    checkForUpdates(true);
    return;
  }
  openModal({
    title: `发现新版本 ${data.latest}`,
    subtitle: `当前版本 ${data.current}${data.publishedAt ? ` · ${formatDate(new Date(data.publishedAt).getTime(), true)}` : ''}`,
    wide: true,
    body: `<div class="update-notes">${h(data.notes || '打开 Release 页面查看更新内容。').replace(/\n/g, '<br>')}</div>`,
    footer: `<button class="btn btn-secondary foot-left" data-action="scan-close-modal">继续当前版本</button><button class="btn btn-primary" data-action="update-download">${icon('download', 13)} 下载并安装</button>`,
  });
}


function openUpdateReadyModal(result) {
  openModal({
    title: '更新包已下载',
    subtitle: `PMCS launcher ${result?.version || state.update.data?.latest || ''}`,
    body: `<div class="update-ready"><div class="update-ready-icon">${icon('download', 22)}</div><div><strong>更新包已准备就绪</strong><p>点击立即安装，启动器会退出并运行安装程序。安装包在安装完成后自动删除。</p><p class="faint">${h(result?.path || '')}</p></div></div>`,
    footer: `<button class="btn btn-secondary foot-left" data-action="scan-close-modal">稍后安装</button><button class="btn btn-ghost" data-action="update-open-folder" data-path="${h(result?.path || '')}">${icon('folder', 13)} 打开安装包位置</button><button class="btn btn-primary" data-action="update-install" data-path="${h(result?.path || '')}">${icon('play', 13)} 立即安装</button>`,
  });
}

async function runAction(action, el, event) {
  const id = el.dataset.id || '';
  try {
    switch (action) {
      case 'reload-app':
        location.reload();
        break;
      case 'external':
        if (el.dataset.url) await openExternal(el.dataset.url);
        break;
      case 'open-account':
        openAccountModal();
        break;
      case 'backup-active':
        await backupActiveInstance();
        break;
      case 'check-updates':
        await checkForUpdates(true);
        break;
      case 'open-update':
        openUpdateModal();
        break;
      case 'update-open-release':
        await api.invoke('updater:open');
        closeModal();
        break;
      case 'update-download': {
        closeModal();
        toast('开始下载更新', '下载进度会显示在右下角任务卡片', 'info', 5000);
        const result = await api.invoke('updater:download');
        openUpdateReadyModal(result);
        break;
      }
      case 'update-install':
        await api.invoke('updater:install', el.dataset.path || '');
        toast('正在启动安装程序', '安装完成后启动器会退出', 'info', 6000);
        break;
      case 'update-open-folder':
        await api.invoke('updater:reveal', el.dataset.path || '');
        break;
      case 'import-modpack':
        await importModpack();
        break;
      case 'open-task-center':
        openTaskCenter();
        break;
      case 'toggle-task-stack':
        state.taskStackCollapsed = !state.taskStackCollapsed;
        renderTasks();
        openTaskCenter();
        break;
      case 'open-sponsor':
        openSponsorModal();
        break;
      case 'open-about-author':
        openAboutAuthor();
        break;
      case 'open-announcements':
        openAnnouncements();
        break;
      case 'announcement-tab':
        state.announcements.tab = el.dataset.tab === 'other' ? 'other' : 'updates';
        refreshAnnouncements();
        break;
      case 'announcement-category':
        state.announcements.category = el.dataset.category === 'feature' ? 'feature' : 'content';
        refreshAnnouncements();
        break;
      case 'open-recommendations':
        openRecommendations();
        break;
      case 'open-network-info':
        openNetworkInfo();
        break;
      case 'network-refresh':
        await refreshNetworkInfo();
        if (state.modal) setModalBody(networkInfoModalBody());
        break;
      case 'recommend-install-perf':
        await installPerformanceRecommendations();
        break;
      case 'recommend-download-java':
        await downloadJavaRecommendation();
        break;
      case 'recommend-open-settings':
        closeRecommendAndGo('#/settings');
        break;
      case 'recommend-open-lan':
        closeRecommendAndGo('#/lan');
        setTimeout(() => document.querySelector('#save-share-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 500);
        break;
      case 'recommend-offline-lan':
        closeModal();
        await openOfflineLanFix();
        break;
      case 'close-dialog-confirm':
        await confirmCloseDialog();
        break;
      case 'close-dialog-cancel':
        await cancelCloseDialog();
        break;
      case 'open-create':
        await openCreateModal();
        break;
      case 'open-game-dir':
        await openPath(state.boot.config.gameDir);
        break;
      case 'open-logs-dir':
        await openPath(state.boot.paths.logs);
        break;
      case 'open-instance-folder':
        await api.invoke('instances:openFolder', { id });
        break;
      case 'instance-saves':
        await openInstanceSaves(id);
        break;
      case 'instance-saves-open':
        await api.invoke('instances:openFolder', { id, sub: 'saves' });
        break;
      case 'component-settings':
        await openComponentSettings(id);
        break;
      case 'component-tab':
        state.components.tab = ['mods', 'shaderpacks', 'resourcepacks'].includes(el.dataset.kind) ? el.dataset.kind : 'mods';
        state.components.query = '';
        paintComponentSettings();
        break;
      case 'enable-shader-loader':
        await enableShaderLoader();
        break;
      case 'mods-cleanup-preview':
        await previewModsCleanup();
        break;
      case 'mods-cleanup-apply':
        await applyModsCleanup();
        break;
      case 'component-toggle':
        await toggleComponent(el.dataset.kind, el.dataset.file, el.dataset.enabled === '1');
        break;
      case 'component-refresh':
        await loadComponentSettings();
        break;
      case 'component-open-folder':
        if (state.components.instanceId) {
          await api.invoke('instances:openFolder', {
            id: state.components.instanceId,
            sub: state.components.tab,
          });
        }
        break;
      case 'open-mods-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('mods:openFolder', target.id);
        break;
      }
      case 'open-modpacks-folder':
      case 'open-resourcepacks-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('instances:openFolder', {
          id: target.id,
          sub: el.dataset.action === 'open-modpacks-folder' ? 'modpacks' : 'resourcepacks',
        });
        break;
      }
      case 'lan-guide':
        openLanGuide();
        break;
      case 'lan-guide-copy':
        await copyLanGuide();
        break;
      case 'offline-lan-fix':
        await openOfflineLanFix();
        break;
      case 'offline-lan-install':
        await installOfflineLan();
        break;
      case 'offline-lan-patch-server':
        await patchOfflineLanServer();
        break;
      case 'lan-patch-server':
        await oneClickPatchServer();
        break;
      case 'offline-lan-refresh':
        await refreshOfflineLanStatus();
        break;
      case 'share-refresh':
        await refreshResourceShare(true);
        break;
      case 'share-start':
        await startResourceShare();
        break;
      case 'share-stop':
        await stopResourceShare();
        break;
      case 'share-download':
        await downloadSharedResource(el.dataset.key || '', el.dataset.kind || 'mods');
        break;
      case 'save-share-refresh':
        await loadSaveShareSaves(true);
        await refreshSaveShareState();
        paintSaveSharePanel(true);
        toast('存档列表已刷新', `识别到 ${state.saveShare.saves.length} 个存档`, 'success', 2500);
        break;
      case 'save-share-start':
        await startSaveShare();
        break;
      case 'save-share-stop':
        await stopSaveShare();
        break;
      case 'save-share-download':
        await downloadSharedSave(el.dataset.key || '');
        break;
      case 'save-download-confirm':
        await confirmSaveDownload(el.dataset.key || '');
        break;
      case 'open-tunnel-methods':
        openTunnelMethods();
        break;
      case 'ipv6-open':
        await openIpv6();
        break;
      case 'ipv6-refresh':
        state.ipv6.autoTried = '';
        await refreshIpv6(true);
        break;
      case 'ipv6-close':
        await closeIpv6();
        break;
      case 'ipv6-join':
        await joinIpv6();
        break;
      case 'ipv6-copy':
        await copyLanText(el.dataset.text || '');
        break;
      case 'ipv6-reveal-host':
        revealHostIpv6();
        break;
      case 'invite-create':
        await createInviteKey();
        break;
      case 'invite-copy':
        await copyInviteKey();
        break;
      case 'invite-rearm':
        await rearmInviteKey();
        break;
      case 'invite-join':
        await joinByInvite();
        break;
      case 'invite-clear-key': {
        const input = $('#invite-join-key');
        if (input) {
          input.value = '';
          input.focus();
        }
        break;
      }
      case 'invite-reveal':
        revealInviteAddress();
        break;
      case 'invite-direct':
        directJoinInvite();
        break;
      case 'tailscale-install':
        await installTailscale();
        break;
      case 'tailscale-login':
        await loginTailscale();
        break;
      case 'tailscale-refresh':
        await refreshTailscale();
        break;
      case 'tailscale-join':
        await joinTailscale();
        break;
      case 'tailscale-guide':
        openTailscaleGuide();
        break;
      case 'tailscale-guide-copy':
        await copyTailscaleGuide();
        break;
      case 'tailscale-copy-join':
        await copyTailscaleJoin();
        break;
      case 'playit-install':
        await installPlayit();
        break;
      case 'playit-claim':
        await claimPlayit();
        break;
      case 'playit-start':
        await startPlayit();
        break;
      case 'playit-tunnel-guide':
        openPlayitTunnelGuide();
        break;
      case 'playit-stop':
        await stopPlayit();
        break;
      case 'playit-refresh':
        await refreshPlayit();
        break;
      case 'playit-guide':
        openPlayitGuide();
        break;
      case 'playit-dashboard':
        await api.invoke('playit:openDashboard');
        break;
      case 'lan-refresh':
        await refreshLanState();
        if (state.route === 'lan') await loadLanWorlds();
        break;
      case 'lan-refresh-rooms':
        if (state.lan.scanning) break;
        state.lan.scanning = true;
        paintLanRooms(true);
        try { await refreshLanState(); toast('房间扫描已刷新', '', 'success', 1800); }
        finally { state.lan.scanning = false; paintLanRooms(true); }
        break;
      case 'lan-refresh-worlds':
        await loadLanWorlds();
        break;
      case 'lan-start':
        await startLanHost();
        break;
      case 'lan-stop-host':
        await stopLanHost();
        break;
      case 'lan-exit-host':
        await exitLanHost();
        break;
      case 'lan-use-port':
        await useLanPort();
        break;
      case 'lan-open-saves': {
        const instance = getLanHostInstance();
        if (instance) await api.invoke('instances:openFolder', { id: instance.id, sub: 'saves' });
        break;
      }
      case 'lan-join-room':
        await joinLanRoom(el.dataset.key, el.dataset.host, Number(el.dataset.port));
        break;
      case 'lan-preflight-join':
        await performLanJoin(state.lan.preflight);
        break;
      case 'lan-preflight-download':
        await downloadLanPreflight();
        break;
      case 'lan-preflight-download-host':
        await downloadLanPreflightFromHost();
        break;
      case 'lan-preflight-create':
        await createLanMatchingInstance();
        break;
      case 'lan-preflight-create-new':
        openCreateLanJoinInstance();
        break;
      case 'lan-create-join-submit':
        await createLanJoinInstance();
        break;
      case 'lan-create-join-cancel':
        closeModal();
        break;
      case 'lan-preflight-open-mods': {
        const check = state.lan.preflight;
        if (check?.local?.id) await api.invoke('instances:openFolder', { id: check.local.id, sub: 'mods' });
        break;
      }
      case 'lan-join-manual':
        await joinLanManual();
        break;
      case 'lan-copy':
        await copyLanText(el.dataset.text || '');
        break;
      case 'focus-instance':
        await activateInstance(id, true);
        break;
      case 'activate-instance':
        await activateInstance(id, false);
        break;
      case 'launch-instance':
        await launchInstance(id);
        break;
      case 'mod-check-launch': {
        const checkId = state.modCheckInstanceId;
        closeModal();
        if (checkId) await launchInstance(checkId, { skipCheck: true });
        break;
      }
      case 'mod-check-refresh':
        await refreshModCheck();
        break;
      case 'mod-check-open-mods': {
        const checkId = state.modCheckInstanceId;
        if (checkId) await api.invoke('instances:openFolder', { id: checkId, sub: 'mods' });
        break;
      }
      case 'mod-check-disable':
        await disableModFromCheck(el.dataset.file);
        break;
      case 'stop-instance':
        await stopInstance(id);
        break;
      case 'repair-instance':
        await repairInstance(id);
        break;
      case 'rename-instance': {
        const instance = getInstance(id);
        if (instance) openRenameModal(instance);
        break;
      }
      case 'delete-instance': {
        const instance = getInstance(id);
        if (instance) await deleteInstance(instance);
        break;
      }
      case 'open-logs':
        await openLogsModal(id);
        break;
      case 'clear-cache':
        await clearCurrentCache();
        break;
      case 'refresh-versions':
        try {
          await ensureVersions(true);
          toast('版本清单已刷新', '已获取最新的 Mojang 版本列表', 'success', 2500);
        } catch (err) {
          toast('版本清单刷新失败', err.message || String(err), 'error', 6000);
        }
        break;
      case 'set-version-filter':
        state.versionType = el.dataset.filter || 'release';
        state.versionLimit = 30;
        $$('[data-role="version-filter"] button').forEach((button) => button.classList.toggle('active', button.dataset.filter === state.versionType));
        paintVersionsBody();
        break;
      case 'load-more-versions':
        state.versionLimit += 30;
        paintVersionsBody();
        break;
      case 'install-version':
        await installVersionById(id);
        break;
      case 'version-detail':
        openVersionDetail(id);
        break;
      case 'uninstall-version':
        await uninstallVersion(id);
        break;
      case 'create-with-version':
        await openCreateModal(id);
        break;
      case 'search-mods':
        state.mods.query = $('#mods-query')?.value ?? state.mods.query;
        state.mods.limit = 12;
        await loadModsSearch(false);
        break;
      case 'load-more-mods':
        if (!state.mods.loading) await loadModsSearch(true);
        break;
      case 'refresh-mods': {
        if (state.mods.refreshing) break;
        state.mods.refreshing = true;
        const refreshButton = $('[data-action="refresh-mods"]');
        if (refreshButton) { refreshButton.disabled = true; refreshButton.innerHTML = '<span class="spinner light"></span>'; }
        try {
          if (state.mods.module === 'skins') {
            await loadSkins(true);
            toast('刷新完成', '皮肤库已更新', 'success', 2500);
          } else {
            state.mods.data = null;
            state.mods.loadedAt = 0;
            state.mods.installed = [];
            await Promise.all([loadModsSearch(false), loadInstalledMods()]);
            toast('刷新完成', state.mods.module === 'shaders' ? '光影库已更新' : '模组库已更新', 'success', 2500);
          }
        } catch (err) {
          toast('刷新失败', err.message || String(err), 'error', 6000);
        } finally {
          state.mods.refreshing = false;
          if (state.route === 'mods') renderModsRoute();
        }
        break;
      }
      case 'mods-module': {
        const module = ['mods', 'shaders', 'skins', 'modpacks', 'resourcepacks'].includes(el.dataset.module) ? el.dataset.module : 'mods';
        if (state.mods.module === module) break;
        state.mods.module = module;
        state.mods.tab = 'discover';
        state.mods.data = null;
        state.mods.loadedAt = 0;
        state.mods.installed = [];
        state.mods.error = '';
        state.mods.requestId += 1;
        renderModsRoute();
        break;
      }
      case 'install-shader':
        await installMod(id, el.dataset.source || 'modrinth', 'shaders');
        break;
      case 'mods-tab':
        if (state.mods.tab !== el.dataset.tab) {
          state.mods.tab = el.dataset.tab;
          renderModsRoute();
          if (state.mods.tab === 'installed') loadInstalledMods();
        }
        break;
      case 'install-mod':
        await installMod(id, el.dataset.source || 'modrinth', el.dataset.module || 'mods');
        break;
      case 'install-modpack':
        await installModpack(id, el.dataset.source || 'modrinth');
        break;
      case 'toggle-mod':
        await toggleMod(el.dataset.file, el.dataset.enabled !== '1');
        break;
      case 'delete-mod':
        await deleteMod(el.dataset.file, 'mods');
        break;
      case 'delete-content':
        await deleteMod(el.dataset.file, el.dataset.module || state.mods.module);
        break;
      case 'delete-shader':
        await deleteMod(el.dataset.file, 'shaders');
        break;
      case 'import-skin':
        await importSkin();
        break;
      case 'delete-skin':
        await deleteSkin(el.dataset.file);
        break;
      case 'apply-skin':
        await applySkin(el.dataset.file);
        break;
      case 'open-skins-folder':
        try { await api.invoke('skins:openFolder'); } catch (err) { toast('打开皮肤文件夹失败', err.message || String(err), 'error'); }
        break;
      case 'open-shaderpacks-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('shaders:openFolder', target.id);
        break;
      }
      case 'clear-mods-search':
        state.mods.query = '';
        {
          const input = $('#mods-query');
          if (input) input.value = '';
        }
        await loadModsSearch(false);
        break;
      case 'scan-resources':
        await startResourceScan();
        break;
      case 'view-resource-scan':
      case 'scan-view-result':
        await viewResourceScanResult();
        break;
      case 'scan-prompt-open':
        removeScanPrompt(el.dataset.prompt || '');
        await viewResourceScanResult();
        break;
      case 'scan-prompt-close':
        removeScanPrompt(el.dataset.prompt || '');
        break;
      case 'scan-close-panel':
        state.resourceScan.visible = false;
        state.resourceScan.hidden = true;
        renderResourceScan();
        break;
      case 'scan-rescan':
        closeModal();
        await startResourceScan();
        break;
      case 'scan-tab':
        state.resourceScan.modalTab = ['versions', 'mods', 'roots'].includes(el.dataset.tab) ? el.dataset.tab : 'versions';
        if (state.resourceScan.result) {
          setModalBody(resourceScanModalBody(state.resourceScan.result, state.resourceScan.modalTab));
        }
        break;
      case 'scan-open-storage': {
        const storage = state.resourceScan.result?.storagePath || state.boot.resources?.storagePath || '';
        if (!storage) break;
        await api.invoke('app:openPath', storage.replace(/[\\/][^\\/]+$/, ''));
        break;
      }
      case 'scan-open-path':
        if (el.dataset.path) {
          await api.invoke('resources:openPath', {
            path: el.dataset.path,
            reveal: el.dataset.reveal === '1',
          });
        }
        break;
      case 'scan-close-modal':
        closeModal();
        break;
      case 'settings-pick-dir':
        await chooseGameDir();
        break;
      case 'settings-migrate-game':
        await migrateStorageDir('game');
        break;
      case 'settings-migrate-resources':
        await migrateStorageDir('resources');
        break;
      case 'open-resource-dir':
        await openPath(state.boot.config.resourceDir || state.boot.config.gameDir);
        break;
      case 'settings-pick-java':
        await pickJavaForSettings();
        break;
      case 'settings-detect-java':
        await detectJavaForSettings();
        break;
      case 'settings-download-java':
        await downloadJavaForSettings();
        break;
      case 'settings-clear-java':
        await saveConfig({ javaPath: '' });
        state.javaDetect = null;
        renderSettingsRoute();
        toast('已恢复自动检测 Java', '', 'info');
        break;
      case 'settings-source': {
        const source = ['auto', 'official', 'bmclapi', 'fmm'].includes(el.dataset.source) ? el.dataset.source : 'auto';
        await applyDownloadSource(source);
        break;
      }
      case 'settings-test-source':
        await testDownloadSources();
        break;
      case 'speedtest-run':
        await runSpeedTest(el.dataset.category || '');
        break;
      case 'speedtest-all':
        await runAllSpeedTests();
        break;
      case 'settings-apply-source':
        await applyDownloadSource(el.dataset.source || 'official');
        break;
      case 'settings-open-resourcepacks': {
        const target = currentTargetInstance();
        if (!target) {
          toast('还没有可用实例', '先创建一个实例，再安装模组汉化资源包', 'info');
          break;
        }
        await api.invoke('instances:openFolder', { id: target.id, sub: 'resourcepacks' });
        break;
      }
      default:
        console.warn('unknown action', action);
    }
  } catch (err) {
    toast('操作失败', err.message || String(err), 'error', 7000);
  }
}

init();





