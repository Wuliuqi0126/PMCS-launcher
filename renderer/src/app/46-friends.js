// ==== Friends page rendering ====

function socialSearchResultHtml() {
  const parts = [];
  const error = state.social.searchError;
  if (error) {
    parts.push('<div class="notice error social-search-error">' + icon('alert', 14) + '<span>' + h(error) + '</span></div>');
  }
  const result = state.social.searchResult;
  if (!result || !result.profile) return parts.join('');
  const profile = result.profile;
  const relation = result.relation || {};
  parts.push('<div class="social-search-card">');
  parts.push(avatar(profileDisplayName(profile), 'sm', profile.avatar || ''));
  parts.push('<div class="social-search-copy"><strong>' + h(profileDisplayName(profile)) + '</strong><span>' + h(profile.id || '') + ' · ' + h(socialKindLabel(profile.kind)) + '</span></div>');
  if (relation.self) {
    parts.push('<span class="chip">这是你自己</span>');
  } else if (relation.friend) {
    parts.push('<span class="chip green">已是好友</span>');
  } else if (relation.outgoingPending) {
    parts.push('<span class="chip amber">已发送申请</span>');
  } else if (relation.incomingPending) {
    parts.push('<span class="chip amber">对方已申请</span>');
  } else {
    parts.push('<button class="btn btn-primary btn-sm" type="button" data-social="add-friend">' + icon('userPlus', 12) + ' 添加好友</button>');
  }
  parts.push('</div>');
  return parts.join('');
}

function socialRequestsHtml(data) {
  const incoming = data.incomingRequests || [];
  const outgoing = data.outgoingRequests || [];
  if (!incoming.length && !outgoing.length) return '<div class="social-empty">暂无好友申请。</div>';
  const parts = [];
  for (const item of incoming) {
    const profile = item.from || {};
    parts.push('<div class="social-request-row">');
    parts.push(avatar(profileDisplayName(profile), 'sm', profile.avatar || ''));
    parts.push('<div class="social-request-copy"><strong>' + h(profileDisplayName(profile)) + '</strong><span>' + h(profile.id || '') + (item.message ? ' · ' + h(item.message) : '') + '</span></div>');
    parts.push('<div class="social-request-actions"><button class="btn btn-primary btn-sm" type="button" data-social="accept-request" data-id="' + h(item.id) + '">接受</button><button class="btn btn-ghost btn-sm" type="button" data-social="reject-request" data-id="' + h(item.id) + '">拒绝</button></div>');
    parts.push('</div>');
  }
  for (const item of outgoing) {
    const profile = item.to || {};
    parts.push('<div class="social-request-row outgoing">');
    parts.push(avatar(profileDisplayName(profile), 'sm', profile.avatar || ''));
    parts.push('<div class="social-request-copy"><strong>' + h(profileDisplayName(profile)) + '</strong><span>已发送好友申请 · 等待对方接受</span></div>');
    parts.push('</div>');
  }
  return parts.join('');
}

function socialIncomingInvitesHtml() {
  const invites = (socialData() && socialData().incomingInvites) || [];
  if (!invites.length) return '';
  const parts = [];
  parts.push('<section class="panel social-panel social-invite-panel">');
  parts.push('<div class="settings-head"><span class="head-icon">' + icon('message', 16) + '</span><div><h3>联机邀请</h3><p>好友邀请你加入房间，处理后会直接连接主机</p></div><span class="chip amber" style="margin-left:auto">' + invites.length + '</span></div>');
  parts.push('<div class="social-invite-list">');
  for (const invite of invites) {
    const host = invite.from || {};
    const room = (invite.payload && invite.payload.room) || {};
    parts.push('<div class="social-invite-row">' + avatar(profileDisplayName(host), 'sm', host.avatar || '') + '<div class="social-request-copy"><strong>' + h(profileDisplayName(host)) + '</strong><span>' + h(room.worldName || room.instanceName || 'Minecraft 世界') + ' · ' + h(room.version || '') + ' ' + h(room.loader || '') + '</span></div><button class="btn btn-primary btn-sm" type="button" data-social="open-invite" data-id="' + h(invite.id) + '">查看邀请</button></div>');
  }
  parts.push('</div></section>');
  return parts.join('');
}

function socialFriendsHtml(data) {
  const friends = [...(data.friends || [])].sort(function (a, b) {
    return String(profileDisplayName(a)).localeCompare(String(profileDisplayName(b)), 'zh-CN');
  });
  if (!friends.length) return '<div class="social-empty">还没有好友，输入用户ID添加第一个好友。</div>';
  const parts = [];
  parts.push('<div class="social-friend-list">');
  for (const friend of friends) {
    const active = state.social.activeConversation && state.social.activeConversation.kind === 'dm' && state.social.activeConversation.peerId === friend.id;
    parts.push('<button class="social-friend' + (active ? ' active' : '') + '" type="button" data-social="chat-friend" data-id="' + h(friend.id) + '">');
    parts.push(avatar(profileDisplayName(friend), 'sm', friend.avatar || ''));
    parts.push('<span class="social-friend-copy"><strong>' + h(profileDisplayName(friend)) + '</strong><span>' + h(friend.id) + '</span></span>');
    parts.push('<span class="social-friend-icon">' + icon('message', 14) + '</span>');
    parts.push('</button>');
  }
  parts.push('</div>');
  return parts.join('');
}

function socialGroupsHtml(data) {
  const groups = (data.conversations || []).filter(function (conversation) { return conversation.kind === 'group'; });
  if (!groups.length) return '<div class="social-empty">还没有群聊，可以勾选好友组建群聊。</div>';
  const parts = [];
  parts.push('<div class="social-friend-list">');
  for (const group of groups) {
    const active = state.social.activeConversation && state.social.activeConversation.kind === 'group' && state.social.activeConversation.id === group.id;
    const count = (group.members || []).length;
    parts.push('<button class="social-friend' + (active ? ' active' : '') + '" type="button" data-social="chat-group" data-id="' + h(group.id) + '">');
    parts.push('<span class="social-group-mark">' + icon('users', 16) + '</span>');
    parts.push('<span class="social-friend-copy"><strong>' + h(group.title || '群聊') + '</strong><span>' + count + ' 位成员</span></span>');
    parts.push('<span class="social-friend-icon">' + icon('message', 14) + '</span>');
    parts.push('</button>');
  }
  parts.push('</div>');
  return parts.join('');
}

function socialChatMessagesHtml() {
  const me = socialMe() || {};
  const messages = state.social.messages || [];
  const parts = [];
  if (state.social.messagesError) {
    parts.push('<div class="notice error social-chat-error">' + icon('alert', 14) + '<span>' + h(state.social.messagesError) + '</span></div>');
  }
  if (!messages.length) {
    if (state.social.messagesLoading) {
      parts.push('<div class="social-chat-empty"><span class="spinner light"></span> 正在读取最近 3 天的消息…</div>');
    } else if (!state.social.messagesError) {
      parts.push('<div class="social-chat-empty">还没有消息，发送第一条消息吧。<br><small>消息记录会在云端保留最近 3 天。</small></div>');
    }
    return parts.join('');
  }
  for (const message of messages) {
    const mine = message.senderId && message.senderId === me.id;
    const sender = message.sender || {};
    parts.push('<div class="social-message' + (mine ? ' mine' : '') + '">');
    if (!mine) parts.push(avatar(profileDisplayName(sender), 'sm', sender.avatar || ''));
    parts.push('<div class="social-message-main">');
    parts.push('<div class="social-message-meta"><strong>' + h(mine ? '我' : profileDisplayName(sender)) + '</strong><span>' + h(socialTimeText(message.createdAt)) + '</span></div>');
    parts.push('<div class="social-message-bubble">' + h(message.content || '').replace(/\n/g, '<br>') + '</div>');
    parts.push('</div></div>');
  }
  return parts.join('');
}

function paintSocialChatMessages() {
  if (state.route !== 'friends') return;
  const box = document.getElementById('social-messages');
  if (!box) return;
  box.innerHTML = socialChatMessagesHtml();
  hydrateIcons(box);
  box.scrollTop = box.scrollHeight;
}

function socialChatPanelHtml() {
  const conversation = socialActiveConversation();
  if (!conversation) {
    return '<section class="panel social-chat-panel"><div class="social-chat-empty social-chat-placeholder">' + icon('message', 34) + '<strong>选择一个好友或群聊开始聊天</strong><p>好友消息和群聊消息会同步保存在云端，最近 3 天的消息可以漫游查看。</p></div></section>';
  }
  const isGroup = conversation.kind === 'group';
  const peer = conversation.peer || {};
  const title = conversation.title || (isGroup ? '群聊' : profileDisplayName(peer));
  const subtitle = isGroup
    ? ((conversation.members || []).map(function (item) { return profileDisplayName(item); }).join('、') || '群聊')
    : (peer.id || '');
  const parts = [];
  parts.push('<section class="panel social-chat-panel">');
  parts.push('<div class="social-chat-head">');
  if (isGroup) parts.push('<span class="social-group-mark">' + icon('users', 18) + '</span>');
  else parts.push(avatar(title, 'sm', peer.avatar || ''));
  parts.push('<div class="social-chat-title"><strong>' + h(title) + '</strong><span>' + h(subtitle) + '</span></div>');
  if (isGroup) parts.push('<span class="chip">' + (conversation.members || []).length + ' 人</span>');
  parts.push('</div>');
  parts.push('<div class="social-messages" id="social-messages">' + socialChatMessagesHtml() + '</div>');
  parts.push('<div class="social-chat-input-row">');
  parts.push('<textarea class="input social-message-input" id="social-message-input" maxlength="2000" rows="2" placeholder="输入消息，Enter 发送，Shift+Enter 换行">' + h(state.social.draft || '') + '</textarea>');
  parts.push('<button class="btn btn-primary" type="button" data-social="send-message"' + (state.social.chatBusy ? ' disabled' : '') + '>' + (state.social.chatBusy ? '<span class="spinner"></span>' : icon('send', 14)) + ' 发送</button>');
  parts.push('</div>');
  parts.push('<p class="social-chat-note">' + icon('clock', 12) + ' 消息漫游保存最近 3 天；请勿发送敏感信息。</p>');
  parts.push('</section>');
  return parts.join('');
}

function renderFriendsRoute() {
  if (!state.boot) return;
  const activeElement = document.activeElement;
  const focusId = activeElement && activeElement.id ? activeElement.id : '';
  const selectionStart = activeElement && typeof activeElement.selectionStart === 'number' ? activeElement.selectionStart : null;
  const selectionEnd = activeElement && typeof activeElement.selectionEnd === 'number' ? activeElement.selectionEnd : null;
  const scroller = document.getElementById('main-scroll');
  const scrollTop = scroller ? scroller.scrollTop : 0;
  const account = getAccount();
  const me = socialMe();
  const data = socialData() || {
    profile: me,
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    conversations: [],
    incomingInvites: [],
    outgoingInvites: [],
  };
  const parts = [];
  parts.push('<div class="page-enter social-page">');
  parts.push('<div class="page-head"><div class="page-head-copy"><div class="eyebrow">Friends</div><h1 class="page-title">好友</h1><p class="page-subtitle">用用户ID添加好友，和好友聊天或组队联机；消息记录保留最近 3 天。</p></div><div class="page-actions"><button class="btn btn-secondary" type="button" data-social="refresh"' + (state.social.loading ? ' disabled' : '') + '>' + (state.social.loading ? '<span class="spinner"></span> 刷新中' : icon('refresh', 15) + ' 刷新') + '</button><button class="btn btn-primary" type="button" data-social="edit-profile">' + icon('edit', 14) + ' 编辑资料</button></div></div>');

  if (!account) {
    parts.push('<section class="panel"><div class="empty-state"><div class="empty-icon">' + icon('users', 30) + '</div><h3>登录后使用好友功能</h3><p>登录月七通行证或微软账号后，可以添加好友、聊天和邀请好友联机。</p><div class="empty-actions"><button class="btn btn-primary" type="button" data-action="open-account">' + icon('user', 15) + ' 登录账号</button></div></div></section>');
    parts.push('</div>');
    const view = document.getElementById('view');
    if (view) view.innerHTML = parts.join('');
    hydrateIcons(document.getElementById('view'));
    return;
  }

  if (!me || !me.id) {
    parts.push('<section class="panel"><div class="empty-state"><div class="empty-icon">' + icon('shield', 30) + '</div><h3>正在准备社交身份</h3><p>微软账号会自动注册一个联动月七通行证；普通月七通行证直接使用当前账号。完成后这里会显示你的用户ID、好友和聊天。</p>' + (state.social.error ? '<p class="form-error">' + h(state.social.error) + '</p>' : '') + '<div class="empty-actions"><button class="btn btn-primary" type="button" data-social="refresh">' + icon('refresh', 15) + ' 刷新社交身份</button><button class="btn btn-secondary" type="button" data-action="open-account">管理账号</button></div></div></section>');
    parts.push('</div>');
    const view = document.getElementById('view');
    if (view) view.innerHTML = parts.join('');
    hydrateIcons(document.getElementById('view'));
    return;
  }

  const profileName = profileDisplayName(me);
  parts.push('<section class="panel social-profile-card">');
  parts.push('<div class="social-profile-main">' + avatar(profileName, 'social-profile-avatar', me.avatar || '') + '<div class="social-profile-copy"><div class="social-profile-title"><strong>' + h(profileName) + '</strong><span class="chip ' + (me.kind === 'microsoft' ? 'blue' : 'green') + '">' + h(socialKindLabel(me.kind)) + '</span></div><div class="social-id-row"><span>用户ID</span><code>' + h(me.id) + '</code><button class="icon-btn" type="button" data-social="copy-id" data-text="' + h(me.id) + '" title="复制用户ID">' + icon('copy', 13) + '</button></div><p class="social-bio">' + h(me.bio || '还没有个性签名，点击「编辑资料」介绍一下自己吧。') + '</p></div></div>');
  parts.push('<div class="social-profile-actions"><button class="btn btn-secondary btn-sm" type="button" data-social="edit-profile">' + icon('edit', 13) + ' 编辑资料</button><a class="btn btn-ghost btn-sm" href="#/lan">' + icon('wifi', 13) + ' 联机游玩</a></div>');
  parts.push('</section>');

  if (state.social.error) {
    parts.push('<div class="notice error social-page-error">' + icon('alert', 15) + '<span>' + h(state.social.error) + '</span><button class="btn btn-ghost btn-sm" type="button" data-social="refresh">重试</button></div>');
  }

  parts.push(socialIncomingInvitesHtml());
  parts.push('<div class="social-grid">');
  parts.push('<div class="social-left">');

  parts.push('<section class="panel social-panel">');
  parts.push('<div class="settings-head"><span class="head-icon">' + icon('userPlus', 16) + '</span><div><h3>添加好友</h3><p>凭证是对方注册时生成的用户ID</p></div></div>');
  parts.push('<div class="social-add-row"><input class="input" id="social-add-id" value="' + h(state.social.searchId || '') + '" placeholder="输入用户ID，例如 yq_… 或 ms_…" autocomplete="off"><button class="btn btn-primary btn-sm" type="button" data-social="search-friend"' + (state.social.searchBusy ? ' disabled' : '') + '>' + (state.social.searchBusy ? '<span class="spinner"></span>' : icon('search', 13)) + ' 查找</button></div>');
  parts.push(socialSearchResultHtml());
  parts.push('</section>');

  parts.push('<section class="panel social-panel">');
  parts.push('<div class="settings-head"><span class="head-icon">' + icon('users', 16) + '</span><div><h3>好友申请</h3><p>接受后即可聊天和邀请联机</p></div></div>');
  parts.push('<div class="social-request-list">' + socialRequestsHtml(data) + '</div>');
  parts.push('</section>');

  parts.push('<section class="panel social-panel">');
  parts.push('<div class="settings-head"><span class="head-icon">' + icon('users', 16) + '</span><div><h3>好友列表</h3><p>' + (data.friends || []).length + ' 位好友</p></div></div>');
  parts.push(socialFriendsHtml(data));
  parts.push('</section>');

  parts.push('<section class="panel social-panel">');
  parts.push('<div class="settings-head"><span class="head-icon">' + icon('message', 16) + '</span><div><h3>群聊</h3><p>和多位好友一起聊天</p></div><button class="btn btn-secondary btn-sm" type="button" data-social="open-group-create" style="margin-left:auto">' + icon('plus', 12) + ' 组建群聊</button></div>');
  parts.push(socialGroupsHtml(data));
  parts.push('</section>');

  parts.push('</div>');
  parts.push('<div class="social-right">' + socialChatPanelHtml() + '</div>');
  parts.push('</div>');
  parts.push('</div>');

  const view = document.getElementById('view');
  if (view) view.innerHTML = parts.join('');
  hydrateIcons(view);
  const box = document.getElementById('social-messages');
  if (box) box.scrollTop = box.scrollHeight;
  if (focusId) {
    const target = document.getElementById(focusId);
    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
      if (selectionStart != null && typeof target.setSelectionRange === 'function') {
        try { target.setSelectionRange(selectionStart, selectionEnd == null ? selectionStart : selectionEnd); } catch (_) { /* ignore */ }
      }
    }
  }
  if (scroller) scroller.scrollTop = scrollTop;
  if (state.social.activeConversationId) startSocialChatPolling();
}
