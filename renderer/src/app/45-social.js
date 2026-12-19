// ==== Social / friends client logic ====

let socialChatTimer = null;
let socialInviteRetryTimer = null;
const socialShownInvites = new Set();
let socialProfileReading = false;

function socialData() {
  return state.social.data || null;
}

function socialOwnProfileFallback() {
  const account = getAccount();
  if (!account) return null;
  return {
    id: account.userId || '',
    kind: account.kind || (account.type === 'yueqi-pass' ? 'pass' : ''),
    displayName: accountDisplayName(account),
    nickname: account.nickname || '',
    playerName: account.type === 'yueqi-pass' ? (account.name || '') : '',
    avatar: account.avatar || '',
    bio: account.bio || '',
  };
}

function socialMe() {
  const data = socialData();
  if (data && data.profile) return data.profile;
  return socialOwnProfileFallback();
}

function socialKindLabel(kind) {
  return kind === 'microsoft' ? '微软联动通行证' : '月七通行证';
}

function socialTimeText(ms) {
  const value = Number(ms);
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? time : date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + ' ' + time;
}

function socialFriendById(id) {
  const data = socialData();
  return (data && data.friends || []).find(function (item) { return item.id === id; }) || null;
}

function socialConversationById(id) {
  const data = socialData();
  return (data && data.conversations || []).find(function (item) { return item.id === id; }) || null;
}

function socialActiveConversation() {
  const id = state.social.activeConversationId;
  if (!id) return null;
  return socialConversationById(id) || state.social.activeConversation || null;
}

function syncSocialActiveConversation() {
  if (!state.social.activeConversationId) {
    state.social.activeConversation = null;
    return;
  }
  const found = socialConversationById(state.social.activeConversationId);
  if (found) state.social.activeConversation = found;
}

function resetSocialChatState() {
  stopSocialChatPolling();
  state.social.activeConversationId = '';
  state.social.activeConversation = null;
  state.social.messages = [];
  state.social.messagesError = '';
  state.social.draft = '';
  state.social.chatBusy = false;
}

function initializeSocialAfterBoot() {
  applySocialBootSnapshot();
  maybeShowPendingSocialInvites();
}

function syncBootAccountFromSocial() {
  const profile = state.social.data && state.social.data.profile;
  const account = getAccount();
  if (!profile || !account) return;
  let changed = false;
  function set(key, value) {
    if (value == null) return;
    if (account[key] !== value) { account[key] = value; changed = true; }
  }
  set('userId', profile.id || '');
  set('kind', profile.kind || account.kind || '');
  set('nickname', profile.nickname == null ? '' : profile.nickname);
  set('avatar', profile.avatar || '');
  set('bio', profile.bio || '');
  if (account.type === 'yueqi-pass' && profile.playerName) set('name', profile.playerName);
  set('socialReady', true);
  if (changed) renderShell();
}

function applySocialBootSnapshot() {
  const boot = state.boot && state.boot.social;
  if (!boot) return;
  if (boot.data) state.social.data = boot.data;
  state.social.loading = Boolean(boot.loading);
  if (boot.error) state.social.error = boot.error;
  syncBootAccountFromSocial();
  const profileId = state.social.data && state.social.data.profile ? state.social.data.profile.id : '';
  if (profileId) state.social.ownerId = profileId;
  syncSocialActiveConversation();
}

function handleSocialUpdate(payload) {
  const nextData = payload && payload.data ? payload.data : null;
  const nextProfileId = nextData && nextData.profile ? nextData.profile.id : '';
  const previousProfileId = state.social.ownerId || '';
  if (previousProfileId && nextProfileId && previousProfileId !== nextProfileId) {
    resetSocialChatState();
  }
  if (!getAccount() && !nextData) {
    resetSocialChatState();
  }
  state.social.loading = Boolean(payload && payload.loading);
  state.social.error = (payload && payload.error) || '';
  state.social.data = nextData;
  if (nextProfileId) state.social.ownerId = nextProfileId;
  syncBootAccountFromSocial();
  syncSocialActiveConversation();
  if (state.route === 'friends') renderFriendsRoute();
  if (state.route === 'lan') updateLanHostStatus();
  maybeShowPendingSocialInvites();
  if (state.social.activeConversationId && state.route === 'friends') startSocialChatPolling();
}

function handleSocialInviteEvent(invite) {
  if (!invite || !invite.id) return;
  ensureSocialDataHasInvite(invite);
  if (state.route === 'friends') renderFriendsRoute();
  showSocialInviteIfPossible(invite);
}

function ensureSocialDataHasInvite(invite) {
  if (!state.social.data) return;
  if (!Array.isArray(state.social.data.incomingInvites)) state.social.data.incomingInvites = [];
  if (!state.social.data.incomingInvites.some(function (item) { return item.id === invite.id; })) {
    state.social.data.incomingInvites.unshift(invite);
  }
}

function maybeShowPendingSocialInvites() {
  const invites = state.social.data && state.social.data.incomingInvites || [];
  for (const item of invites) {
    if (showSocialInviteIfPossible(item)) break;
  }
}

function scheduleSocialInviteRetry() {
  if (socialInviteRetryTimer) return;
  socialInviteRetryTimer = setTimeout(function () {
    socialInviteRetryTimer = null;
    maybeShowPendingSocialInvites();
  }, 1500);
}

function showSocialInviteIfPossible(invite) {
  if (!invite || !invite.id || socialShownInvites.has(invite.id)) return false;
  if (document.querySelector('.modal')) {
    if (getAccount()) scheduleSocialInviteRetry();
    return false;
  }
  if (!getAccount()) return false;
  socialShownInvites.add(invite.id);
  showSocialInviteModal(invite);
  return true;
}

async function refreshSocialState(showToast) {
  if (state.social.loading) return;
  state.social.loading = true;
  try {
    const result = await api.invoke('social:refresh');
    if (result && result.data) state.social.data = result.data;
    if (result && result.error) state.social.error = result.error;
    if (showToast && result && result.error) toast('刷新好友信息失败', result.error, 'error', 5000);
    if (showToast && result && !result.error) toast('好友信息已刷新', '', 'success', 1800);
    if (state.route === 'friends') renderFriendsRoute();
    if (state.route === 'lan') updateLanHostStatus();
  } catch (err) {
    if (showToast) toast('刷新好友信息失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.loading = false;
  }
}

function replaceBootAccount(updated) {
  if (!state.boot || !state.boot.accounts || !updated) return;
  const list = state.boot.accounts.accounts || [];
  const index = list.findIndex(function (item) { return item.id === updated.id; });
  if (index >= 0) list[index] = Object.assign({}, list[index], updated);
  renderShell();
}

async function copySocialText(text, label) {
  const value = String(text || '');
  if (!value) return;
  try {
    await Promise.resolve(api.writeClipboard(value));
    toast(label || '已复制', value, 'success', 2200);
  } catch (err) {
    try {
      await navigator.clipboard.writeText(value);
      toast(label || '已复制', value, 'success', 2200);
    } catch (_) {
      toast('复制失败', '请手动选中文本复制', 'error', 3000);
    }
  }
}

// ==== Profile editor ====

function profileEditModalBody() {
  const edit = state.social.profileEdit;
  if (!edit) return '';
  const account = getAccount();
  if (!account) return '';
  const isPass = account.type === 'yueqi-pass';
  const display = edit.nickname || accountDisplayName(account);
  const parts = [];
  parts.push('<div class="profile-edit">');
  parts.push('<div class="profile-edit-head">');
  parts.push('<span id="profile-edit-avatar">' + avatar(display, 'social-profile-avatar', edit.avatar || '') + '</span>');
  parts.push('<div class="profile-edit-avatar-actions">');
  parts.push('<button class="btn btn-secondary btn-sm" type="button" data-social="pick-avatar">选择头像</button>');
  parts.push('<button class="btn btn-ghost btn-sm" type="button" data-social="remove-avatar">清除头像</button>');
  parts.push('<input type="file" id="profile-avatar-file" accept="image/png,image/jpeg,image/webp" hidden>');
  parts.push('<p class="form-note">头像会压缩为 192×192 并保存在云端；支持 PNG / JPG / WebP。</p>');
  parts.push('</div></div>');
  parts.push('<div class="field"><label for="profile-nickname">显示用户名</label><input class="input" id="profile-nickname" maxlength="32" value="' + h(edit.nickname || '') + '" placeholder="支持中文，1–32 个字符"></div>');
  if (isPass) {
    parts.push('<div class="field"><label for="profile-player-name">游戏内玩家名</label><input class="input" id="profile-player-name" maxlength="16" value="' + h(edit.playerName || '') + '" placeholder="3–16 位字母、数字或下划线"><div class="field-hint">玩家名需要唯一，会用于游戏内身份；不能使用中文。</div></div>');
    parts.push('<div class="field"><label>登录用户名</label><input class="input" readonly value="' + h(account.username || '') + '"><div class="field-hint">登录用户名用于登录月七通行证，暂不支持修改。</div></div>');
  } else {
    parts.push('<div class="notice info">' + icon('shield', 15) + '<span>微软账号会自动注册一个特殊的月七联动通行证；显示用户名、头像和签名可以在这里修改。</span></div>');
  }
  parts.push('<div class="field"><label for="profile-bio">个性签名</label><textarea class="input social-bio-input" id="profile-bio" maxlength="80" placeholder="介绍一下自己吧（最多 80 个字符）">' + h(edit.bio || '') + '</textarea></div>');
  if (account.userId) {
    parts.push('<div class="social-id-row"><span>用户ID</span><code>' + h(account.userId) + '</code><button class="icon-btn" type="button" data-social="copy-id" data-text="' + h(account.userId) + '" title="复制用户ID">' + icon('copy', 13) + '</button></div>');
  }
  parts.push('<div class="form-error" id="profile-edit-error" hidden></div>');
  parts.push('</div>');
  return parts.join('');
}

function openProfileEditModal() {
  const account = getAccount();
  if (!account) return toast('请先登录账号', '', 'info');
  state.social.profileEdit = {
    accountId: account.id,
    nickname: account.nickname || '',
    playerName: account.type === 'yueqi-pass' ? (account.name || '') : '',
    bio: account.bio || '',
    avatar: account.avatar || '',
    busy: false,
  };
  openModal({
    title: '编辑账号资料',
    subtitle: '显示用户名、头像和签名会同步到月七通行证云端',
    body: profileEditModalBody(),
    footer: '<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn btn-primary" type="button" data-social="save-profile">' + icon('check', 13) + ' 保存资料</button>',
    onClose: function () { state.social.profileEdit = null; },
  });
}

function updateProfileAvatarPreview() {
  const edit = state.social.profileEdit;
  const box = document.getElementById('profile-edit-avatar');
  if (!edit || !box) return;
  const name = edit.nickname || accountDisplayName(getAccount()) || '玩家';
  box.innerHTML = avatar(name, 'social-profile-avatar', edit.avatar || '');
}

function readSocialFileAsDataUrl(file) {
  return new Promise(function (resolve, reject) {
    const reader = new window.FileReader();
    reader.onload = function () { resolve(String(reader.result || '')); };
    reader.onerror = function () { reject(new Error('读取图片失败')); };
    reader.readAsDataURL(file);
  });
}

function loadSocialImage(src) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { reject(new Error('图片格式不受支持')); };
    image.src = src;
  });
}

async function prepareSocialAvatarFile(file) {
  if (!file || !/^image\//.test(String(file.type || ''))) throw new Error('请选择 PNG、JPG 或 WebP 图片');
  if (Number(file.size) > 6 * 1024 * 1024) throw new Error('图片不能超过 6 MB');
  const raw = await readSocialFileAsDataUrl(file);
  const image = await loadSocialImage(raw);
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前环境无法处理头像');
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const side = Math.min(width, height);
  const sx = Math.max(0, Math.floor((width - side) / 2));
  const sy = Math.max(0, Math.floor((height - side) / 2));
  ctx.fillStyle = '#17211c';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.85);
}

async function handleProfileAvatarFile(file) {
  if (!file || socialProfileReading) return;
  socialProfileReading = true;
  try {
    const dataUrl = await prepareSocialAvatarFile(file);
    const edit = state.social.profileEdit;
    if (!edit || !state.modal) return;
    edit.avatar = dataUrl;
    updateProfileAvatarPreview();
    const hint = document.getElementById('profile-edit-error');
    if (hint) hint.hidden = true;
  } catch (err) {
    toast('头像处理失败', err.message || String(err), 'error', 5000);
  } finally {
    socialProfileReading = false;
  }
}

async function saveSocialProfile() {
  const edit = state.social.profileEdit;
  if (!edit || edit.busy) return;
  const account = getAccount();
  if (!account) return toast('请先登录账号', '', 'info');
  const nickname = String((document.getElementById('profile-nickname') || {}).value || '').trim();
  const bio = String((document.getElementById('profile-bio') || {}).value || '').trim();
  const playerName = String((document.getElementById('profile-player-name') || {}).value || '').trim();
  const errorBox = document.getElementById('profile-edit-error');
  if (errorBox) errorBox.hidden = true;
  if (!nickname) {
    if (errorBox) { errorBox.hidden = false; errorBox.textContent = '显示用户名不能为空'; }
    return;
  }
  edit.nickname = nickname;
  edit.bio = bio;
  if (account.type === 'yueqi-pass') edit.playerName = playerName;
  const patch = { nickname: nickname, bio: bio, avatar: edit.avatar || '' };
  if (account.type === 'yueqi-pass') patch.playerName = playerName;
  edit.busy = true;
  try {
    const updated = await api.invoke('accounts:updateProfile', { accountId: edit.accountId, profile: patch });
    replaceBootAccount(updated);
    closeModal();
    if (state.route === 'friends') renderFriendsRoute();
    toast('资料已更新', (updated && (updated.nickname || updated.name)) || '', 'success', 3500);
  } catch (err) {
    if (errorBox) { errorBox.hidden = false; errorBox.textContent = cleanError(err); }
    toast('保存资料失败', cleanError(err), 'error', 6000);
  } finally {
    edit.busy = false;
  }
}

// ==== Chat ====

function socialMergeMessages(incoming, reset) {
  const map = new Map();
  if (!reset) {
    for (const item of state.social.messages || []) map.set(item.id, item);
  }
  for (const item of incoming || []) {
    if (item && item.id != null) map.set(item.id, item);
  }
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  state.social.messages = [...map.values()]
    .filter(function (item) { return !item.createdAt || Number(item.createdAt) >= cutoff; })
    .sort(function (a, b) { return Number(a.id) - Number(b.id); });
}

async function loadSocialMessages(reset) {
  const conversationId = state.social.activeConversationId;
  if (!conversationId) return;
  if (!reset && (state.social.messagesLoading || state.social.chatBusy)) return;
  state.social.messagesLoading = true;
  if (reset) {
    state.social.messages = [];
    state.social.messagesError = '';
  }
  try {
    const payload = { conversationId: conversationId };
    if (!reset) {
      const last = (state.social.messages || [])[state.social.messages.length - 1];
      if (last) payload.after = last.id;
    }
    const data = await api.invoke('social:messages', payload);
    if (state.social.activeConversationId !== conversationId) return;
    socialMergeMessages(data && data.messages || [], reset);
    state.social.messagesError = '';
  } catch (err) {
    if (state.social.activeConversationId === conversationId) {
      state.social.messagesError = cleanError(err);
    }
  } finally {
    state.social.messagesLoading = false;
    if (state.route === 'friends' && state.social.activeConversationId === conversationId) paintSocialChatMessages();
  }
}

function startSocialChatPolling() {
  if (socialChatTimer) return;
  socialChatTimer = setInterval(function () {
    if (state.route !== 'friends' || state.modal || !state.social.activeConversationId) return;
    loadSocialMessages(false);
  }, 2500);
}

function stopSocialChatPolling() {
  if (socialChatTimer) clearInterval(socialChatTimer);
  socialChatTimer = null;
}

function socialConversationShell(id, kind, title, peer, group) {
  return {
    id: id,
    kind: kind,
    title: title || (peer ? profileDisplayName(peer) : '聊天'),
    peerId: peer ? peer.id : '',
    peer: peer || null,
    groupId: group ? group.id : '',
    ownerId: group ? group.ownerId : '',
    members: group ? group.members : undefined,
  };
}

function startSocialConversation(shell) {
  state.social.activeConversationId = shell.id;
  state.social.activeConversation = shell;
  state.social.messages = [];
  state.social.messagesError = '';
  state.social.draft = '';
  renderFriendsRoute();
  startSocialChatPolling();
  loadSocialMessages(true);
}

async function openSocialFriendChat(friendId) {
  if (state.social.busy) return;
  const friend = socialFriendById(friendId);
  if (!friend) return toast('好友不存在或列表已刷新', '请刷新好友列表后重试', 'error', 4000);
  state.social.busy = 'chat';
  try {
    const result = await api.invoke('social:dm', { userId: friendId });
    const conversationId = result && result.conversationId;
    if (!conversationId) throw new Error('服务器没有返回会话ID');
    const existing = socialConversationById(conversationId);
    startSocialConversation(existing || socialConversationShell(conversationId, 'dm', profileDisplayName(friend), friend, null));
  } catch (err) {
    toast('打开聊天失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

function openSocialGroupChat(groupId) {
  const conversation = socialConversationById(groupId);
  if (!conversation) return toast('群聊不存在', '请刷新好友列表后重试', 'info', 3000);
  startSocialConversation(conversation);
}

async function sendSocialMessage() {
  const conversationId = state.social.activeConversationId;
  if (!conversationId || state.social.chatBusy) return;
  const input = document.getElementById('social-message-input');
  const content = String(state.social.draft || (input && input.value) || '').trim();
  if (!content) {
    if (input) input.focus();
    return;
  }
  state.social.chatBusy = true;
  try {
    const result = await api.invoke('social:messageSend', { conversationId: conversationId, content: content });
    if (state.social.activeConversationId === conversationId) {
      const message = result && result.message;
      if (message) {
        state.social.messages = (state.social.messages || []).concat([message]);
        socialMergeMessages([], false);
      }
      state.social.draft = '';
      const box = document.getElementById('social-message-input');
      if (box) { box.value = ''; box.focus(); }
      paintSocialChatMessages();
    }
  } catch (err) {
    toast('发送消息失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.chatBusy = false;
  }
}

// ==== Friend search / requests ====

async function searchSocialUser() {
  if (state.social.searchBusy) return;
  const input = document.getElementById('social-add-id');
  const userId = String(state.social.searchId || (input && input.value) || '').trim();
  if (input) state.social.searchId = userId;
  if (!userId) {
    state.social.searchError = '请输入对方的用户ID';
    state.social.searchResult = null;
    if (state.route === 'friends') renderFriendsRoute();
    return;
  }
  state.social.searchBusy = true;
  state.social.searchError = '';
  try {
    state.social.searchResult = await api.invoke('social:search', { userId: userId });
  } catch (err) {
    state.social.searchResult = null;
    state.social.searchError = cleanError(err);
  } finally {
    state.social.searchBusy = false;
    if (state.route === 'friends') renderFriendsRoute();
  }
}

async function addSocialFriend() {
  if (state.social.busy) return;
  const result = state.social.searchResult;
  const input = document.getElementById('social-add-id');
  const userId = result && result.profile ? result.profile.id : String(state.social.searchId || (input && input.value) || '').trim();
  if (!userId) return toast('请输入用户ID', '', 'info');
  state.social.busy = 'friend-request';
  try {
    await api.invoke('social:request', { userId: userId });
    state.social.searchResult = null;
    toast('好友申请已发送', '等待对方在好友页接受', 'success', 4000);
    await refreshSocialState(false);
  } catch (err) {
    toast('发送好友申请失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

async function respondSocialRequest(requestId, action) {
  if (state.social.busy) return;
  state.social.busy = action === 'accept' ? 'accept-request' : 'reject-request';
  try {
    await api.invoke('social:respondRequest', { requestId: Number(requestId), action: action });
    toast(action === 'accept' ? '已接受好友申请' : '已拒绝好友申请', '', 'success', 3000);
    await refreshSocialState(false);
  } catch (err) {
    toast('处理好友申请失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

// ==== Group chat ====

function openSocialGroupModal() {
  const data = socialData();
  const friends = data && data.friends || [];
  if (!friends.length) return toast('还没有好友', '先添加好友后再组建群聊', 'info', 3500);
  const parts = [];
  parts.push('<div class="social-group-create">');
  parts.push('<div class="field"><label for="social-group-name">群聊名称</label><input class="input" id="social-group-name" maxlength="32" placeholder="给群聊起个名字"></div>');
  parts.push('<div class="field"><label>选择好友</label><div class="social-group-members">');
  for (const friend of friends) {
    parts.push('<label class="checkbox-row"><input type="checkbox" data-social-group-friend value="' + h(friend.id) + '"> ' + h(profileDisplayName(friend)) + ' <span class="faint">' + h(friend.id) + '</span></label>');
  }
  parts.push('</div><div class="field-hint">选中的好友会一起加入群聊，群聊消息同样只保留最近 3 天。</div></div>');
  parts.push('</div>');
  openModal({
    title: '组建群聊',
    subtitle: '选择好友并创建群聊',
    body: parts.join(''),
    footer: '<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn btn-primary" type="button" data-social="create-group">' + icon('users', 13) + ' 创建群聊</button>',
  });
}

async function createSocialGroup() {
  if (state.social.busy) return;
  const name = String((document.getElementById('social-group-name') || {}).value || '').trim();
  const memberIds = [...document.querySelectorAll('[data-social-group-friend]:checked')].map(function (input) { return input.value; });
  if (!name) return toast('请输入群聊名称', '', 'info');
  if (!memberIds.length) return toast('至少选择一位好友', '', 'info');
  state.social.busy = 'group-create';
  try {
    const result = await api.invoke('social:groupCreate', { name: name, memberIds: memberIds });
    const id = result && result.conversationId;
    closeModal();
    toast('群聊已创建', name, 'success', 3500);
    await refreshSocialState(false);
    if (id) {
      const conversation = socialConversationById(id);
      const shell = conversation || { id: id, kind: 'group', title: name, groupId: id, ownerId: (socialMe() || {}).id || '', members: [] };
      startSocialConversation(shell);
    }
  } catch (err) {
    toast('创建群聊失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

// ==== Friend LAN invites ====

function socialInviteInstanceOptions(invite) {
  const room = (invite && invite.payload && invite.payload.room) || {};
  const instances = (state.boot && state.boot.library && state.boot.library.instances || []).filter(function (item) {
    if (item.status !== 'ready') return false;
    if (room.version && item.versionId !== room.version) return false;
    if (room.loader && item.loader !== room.loader) return false;
    return true;
  });
  return instances;
}

function socialInviteEndpoint(invite) {
  const payload = (invite && invite.payload) || {};
  const endpoint = payload.endpoint || {};
  return (endpoint.address || '') + ':' + (endpoint.port || '');
}

function socialInviteModalBody(invite) {
  const host = invite.from || {};
  const payload = invite.payload || {};
  const room = payload.room || {};
  const endpoint = payload.endpoint || {};
  const instances = socialInviteInstanceOptions(invite);
  const parts = [];
  parts.push('<div class="social-invite-modal">');
  parts.push('<div class="social-invite-host">' + avatar(profileDisplayName(host), 'social-profile-avatar', host.avatar || '') + '<div><strong>' + h(profileDisplayName(host)) + '</strong><span>' + h(socialKindLabel(host.kind)) + ' · ' + h(host.id || '') + '</span></div></div>');
  parts.push('<div class="social-invite-room">');
  parts.push('<div><small>房间</small><strong>' + h(room.worldName || room.name || 'Minecraft 世界') + '</strong></div>');
  parts.push('<div><small>实例</small><strong>' + h(room.instanceName || '主机实例') + '</strong></div>');
  parts.push('<div><small>版本</small><strong>' + h(room.version || '未知') + ' · ' + h(room.loader || 'vanilla') + '</strong></div>');
  parts.push('<div><small>连接地址</small><strong>' + h(endpoint.label || socialInviteEndpoint(invite)) + '</strong></div>');
  parts.push('</div>');
  if (instances.length) {
    parts.push('<div class="field"><label for="social-invite-instance">使用本机实例加入</label><select class="select" id="social-invite-instance">');
    for (const item of instances) {
      parts.push('<option value="' + h(item.id) + '">' + h(item.name) + ' · ' + h(item.versionId) + ' · ' + h(loaderInfo(item.loader).label) + '</option>');
    }
    parts.push('</select><div class="field-hint">同意后会启动这个实例，并自动连接主机房间。</div></div>');
  } else {
    parts.push('<div class="notice warn">' + icon('alert', 15) + '<span>本机没有与主机匹配的已安装实例（' + h(room.version || '未知版本') + ' / ' + h(room.loader || 'vanilla') + '）。请先创建匹配实例，或回复好友稍后再试。</span></div>');
  }
  parts.push('<p class="form-note">同意后会直接连接主机房间；主机在联机页能看到你并显示「等待主机开始游戏」。</p>');
  parts.push('</div>');
  return parts.join('');
}

function showSocialInviteModal(invite) {
  const instances = socialInviteInstanceOptions(invite);
  openModal({
    title: '好友联机邀请',
    subtitle: '来自 ' + profileDisplayName(invite.from || {}),
    body: socialInviteModalBody(invite),
    footer: '<button class="btn btn-ghost" type="button" data-social="dismiss-invite">稍后处理</button><button class="btn btn-secondary" type="button" data-social="decline-invite" data-id="' + h(invite.id) + '">拒绝</button><button class="btn btn-primary" type="button" data-social="accept-invite" data-id="' + h(invite.id) + '"' + (instances.length ? '' : ' disabled') + '>' + icon('play', 13) + ' 同意并加入</button>',
    onClose: function () { /* 保留在好友页的联机邀请中 */ },
  });
}

function openSocialInviteById(inviteId) {
  const invites = state.social.data && state.social.data.incomingInvites || [];
  const invite = invites.find(function (item) { return item.id === inviteId; });
  if (!invite) return toast('这条联机邀请已失效', '', 'info', 3000);
  socialShownInvites.add(invite.id);
  showSocialInviteModal(invite);
}

async function acceptSocialInvite(id, instanceId) {
  if (state.social.busy) return;
  if (!instanceId) return toast('请选择匹配的实例', '本机没有可用的匹配实例', 'error', 4000);
  state.social.busy = 'accept-invite';
  try {
    const result = await api.invoke('social:respondInvite', { inviteId: id, action: 'accept', instanceId: instanceId });
    closeModal();
    const join = result && result.join;
    if (join) {
      state.lan.guestActive = {
        address: join.address,
        port: Number(join.port),
        instanceId: join.instanceId,
        versionId: join.versionId,
        loader: join.loader,
        at: Date.now(),
      };
      toast('正在加入好友房间', join.instanceName + ' · ' + join.address + ':' + join.port, 'success', 6500);
      if (state.route === 'lan') renderLanRoute();
    }
    await refreshSocialState(false);
  } catch (err) {
    toast('加入好友房间失败', cleanError(err), 'error', 7000);
  } finally {
    state.social.busy = '';
  }
}

async function declineSocialInvite(id) {
  if (state.social.busy) return;
  state.social.busy = 'decline-invite';
  try {
    await api.invoke('social:respondInvite', { inviteId: id, action: 'decline' });
    closeModal();
    toast('已拒绝联机邀请', '', 'info', 2600);
    await refreshSocialState(false);
  } catch (err) {
    toast('拒绝邀请失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

function socialInviteEndpoints() {
  const host = state.lan.host;
  if (!host || !host.port) return [];
  const list = [];
  const seen = new Set();
  function add(kind, address, port, label) {
    const clean = String(address || '').trim().replace(/^\[|\]$/g, '');
    const portNumber = Number(port);
    if (!clean || !Number.isInteger(portNumber) || portNumber < 1) return;
    const endpoint = clean.includes(':') ? '[' + clean + ']:' + portNumber : clean + ':' + portNumber;
    const key = kind + '|' + endpoint;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ kind: kind, address: clean, port: portNumber, endpoint: endpoint, label: label || endpoint });
  }
  for (const item of host.addresses || []) add('lan', item.address, host.port, '局域网 · ' + item.address);
  const v6 = state.ipv6 && state.ipv6.status && state.ipv6.status.primary && state.ipv6.status.primary.address;
  if (v6) add('ipv6', v6, host.port, 'IPv6 · ' + v6);
  const tailscaleIp = state.tailscale && state.tailscale.status && state.tailscale.status.ip;
  if (tailscaleIp) add('tailscale', tailscaleIp, host.port, 'Tailscale · ' + tailscaleIp);
  const tunnel = state.playit && state.playit.status && state.playit.status.tunnelAddress;
  if (tunnel) {
    const match = String(tunnel).match(/^\[?([^\]]+)\]?:(\d+)$/);
    if (match) add('playit', match[1], Number(match[2]), 'playit · ' + tunnel);
  }
  return list;
}

async function openInviteFriendsModal() {
  const host = state.lan.host;
  if (!host || !host.active) return toast('请先进入联机房间', '在联机页创建并开放房间后才能邀请好友', 'info', 4500);
  if (!host.port) return toast('房间还没有开放', '请先在游戏中「对局域网开放」，等待启动器读取端口', 'info', 4500);
  if (!socialData() && !state.social.loading) await refreshSocialState(false);
  const data = socialData();
  if (!data) return toast('好友列表还没有准备好', state.social.error || '请稍后重试', 'error', 5000);
  const friends = data.friends || [];
  if (!friends.length) return toast('还没有好友', '先在好友页用用户ID添加好友', 'info', 4000);
  const endpoints = socialInviteEndpoints();
  if (!endpoints.length) return toast('没有可用的连接地址', '请确认本机已获取到局域网或公网地址', 'error', 5000);
  const parts = [];
  parts.push('<div class="social-invite-friends">');
  parts.push('<div class="field"><label for="social-invite-endpoint">好友使用的连接地址</label><select class="select" id="social-invite-endpoint">');
  for (const item of endpoints) parts.push('<option value="' + h(JSON.stringify(item)) + '">' + h(item.label) + '</option>');
  parts.push('</select><div class="field-hint">同一局域网优先选局域网地址；外网好友请使用 IPv6、Tailscale 或 playit 隧道。</div></div>');
  parts.push('<div class="field"><label>邀请好友</label><div class="social-group-members">');
  for (const friend of friends) {
    parts.push('<label class="checkbox-row"><input type="checkbox" data-social-invite-friend value="' + h(friend.id) + '"> ' + h(profileDisplayName(friend)) + ' <span class="faint">' + h(friend.id) + '</span></label>');
  }
  parts.push('</div></div>');
  parts.push('<p class="form-note">好友会收到弹窗；同意后会自动使用匹配实例连接你的房间。邀请 10 分钟内有效。</p>');
  parts.push('</div>');
  openModal({
    title: '邀请好友加入房间',
    subtitle: '房间已开放 · 端口 ' + host.port,
    body: parts.join(''),
    footer: '<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn btn-primary" type="button" data-social="send-invites">' + icon('send', 13) + ' 发送邀请</button>',
  });
}

async function sendFriendInvites() {
  if (state.social.busy) return;
  const host = state.lan.host;
  if (!host || !host.port) return toast('房间已关闭', '', 'error');
  const friendIds = [...document.querySelectorAll('[data-social-invite-friend]:checked')].map(function (input) { return input.value; });
  if (!friendIds.length) return toast('至少选择一位好友', '', 'info');
  let endpoint = null;
  try {
    endpoint = JSON.parse(String((document.getElementById('social-invite-endpoint') || {}).value || 'null'));
  } catch (_) { endpoint = null; }
  if (!endpoint) return toast('请选择连接地址', '', 'info');
  const payload = {
    endpoint: { kind: endpoint.kind || 'lan', address: endpoint.address, port: Number(endpoint.port), label: endpoint.label || '' },
    room: {
      name: host.worldName || host.instanceName || 'Minecraft 世界',
      worldName: host.worldName || '',
      instanceName: host.instanceName || '',
      version: host.version || '',
      loader: host.loader || 'vanilla',
      loaderVersion: host.loaderVersion || '',
      owner: host.owner || '',
      port: host.port,
    },
  };
  state.social.busy = 'send-invites';
  try {
    const results = await api.invoke('social:inviteFriends', { toUserIds: friendIds, payload: payload });
    const ok = (results || []).filter(function (item) { return item && item.ok; }).length;
    const failed = (results || []).filter(function (item) { return item && !item.ok; });
    closeModal();
    toast('邀请已发送', '成功 ' + ok + ' 位' + (failed.length ? '，失败 ' + failed.length + ' 位' : ''), failed.length ? 'info' : 'success', 4500);
    if (failed.length) toast('部分邀请未发送', failed.map(function (item) { return item.error; }).filter(Boolean).slice(0, 2).join('；'), 'error', 6000);
    await refreshSocialState(false);
    if (state.route === 'lan') updateLanHostStatus();
  } catch (err) {
    toast('发送邀请失败', cleanError(err), 'error', 5000);
  } finally {
    state.social.busy = '';
  }
}

function lanHostFriendsHtml() {
  const host = state.lan.host;
  if (!host || !host.active) return '';
  const data = socialData();
  const started = Number(host.startedAt || 0);
  const now = Date.now();
  const list = (data && data.outgoingInvites || []).filter(function (invite) {
    const created = Number(invite.createdAt || 0);
    const pending = invite.status === 'pending' && Number(invite.expiresAt || 0) > now;
    return created >= started - 2000 && (pending || invite.status === 'accepted');
  });
  if (!list.length) return '';
  list.sort(function (a, b) { return (a.status === 'accepted' ? 0 : 1) - (b.status === 'accepted' ? 0 : 1); });
  const parts = [];
  parts.push('<div class="lan-host-friends">');
  parts.push('<div class="lan-host-friends-head"><strong>' + icon('users', 14) + ' 房间好友</strong><span class="faint">' + list.length + ' 位</span></div>');
  for (const invite of list) {
    const to = invite.to || {};
    const accepted = invite.status === 'accepted';
    parts.push('<div class="lan-host-friend">' + avatar(profileDisplayName(to), 'sm', to.avatar || '') + '<div class="lan-host-friend-copy"><strong>' + h(profileDisplayName(to)) + '</strong><span>' + h(to.id || '') + '</span></div><span class="chip ' + (accepted ? 'green' : 'amber') + '">' + (accepted ? '等待主机开始游戏' : '邀请已发送') + '</span></div>');
  }
  parts.push('</div>');
  return parts.join('');
}

// ==== Action dispatch and DOM listeners ====

async function handleSocialAction(action, el) {
  switch (action) {
    case 'refresh':
      await refreshSocialState(true);
      break;
    case 'edit-profile':
      openProfileEditModal();
      break;
    case 'copy-id':
      await copySocialText(el.dataset.text || (socialMe() && socialMe().id) || '', '用户ID已复制');
      break;
    case 'pick-avatar':
      document.getElementById('profile-avatar-file') && document.getElementById('profile-avatar-file').click();
      break;
    case 'remove-avatar':
      if (state.social.profileEdit) state.social.profileEdit.avatar = '';
      updateProfileAvatarPreview();
      break;
    case 'save-profile':
      await saveSocialProfile();
      break;
    case 'search-friend':
      await searchSocialUser();
      break;
    case 'add-friend':
      await addSocialFriend();
      break;
    case 'accept-request':
      await respondSocialRequest(el.dataset.id, 'accept');
      break;
    case 'reject-request':
      await respondSocialRequest(el.dataset.id, 'reject');
      break;
    case 'chat-friend':
      await openSocialFriendChat(el.dataset.id);
      break;
    case 'chat-group':
      openSocialGroupChat(el.dataset.id);
      break;
    case 'open-group-create':
      openSocialGroupModal();
      break;
    case 'create-group':
      await createSocialGroup();
      break;
    case 'send-message':
      await sendSocialMessage();
      break;
    case 'open-invite':
      openSocialInviteById(el.dataset.id);
      break;
    case 'accept-invite': {
      const instance = document.getElementById('social-invite-instance');
      await acceptSocialInvite(el.dataset.id, instance && instance.value);
      break;
    }
    case 'decline-invite':
      await declineSocialInvite(el.dataset.id);
      break;
    case 'dismiss-invite':
      closeModal();
      break;
    case 'invite-friends':
      await openInviteFriendsModal();
      break;
    case 'send-invites':
      await sendFriendInvites();
      break;
    default:
      break;
  }
}

document.addEventListener('click', async function (event) {
  const el = event.target.closest('[data-social]');
  if (!el) return;
  event.preventDefault();
  await handleSocialAction(el.dataset.social, el);
});

document.addEventListener('input', function (event) {
  if (event.target.id === 'social-add-id') state.social.searchId = event.target.value;
  if (event.target.id === 'social-message-input') state.social.draft = event.target.value;
});

document.addEventListener('keydown', function (event) {
  if (event.target.id === 'social-message-input' && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendSocialMessage();
  }
  if (event.target.id === 'social-add-id' && event.key === 'Enter') {
    event.preventDefault();
    searchSocialUser();
  }
});

document.addEventListener('change', function (event) {
  if (event.target.id === 'profile-avatar-file') {
    const file = event.target.files && event.target.files[0];
    if (file) handleProfileAvatarFile(file);
    event.target.value = '';
  }
});

// __SOCIAL_PAGE_RENDERING__
