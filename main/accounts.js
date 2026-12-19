'use strict';

const path = require('path');
const { safeStorage } = require('electron');
const { postForm, postJson, fetchJson } = require('./http');
const {
  ensureDir, readJson, writeJson, randomId,
} = require('./util');

const MS_DEVICE_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode';
const MS_TOKEN_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token';
const MS_SCOPE = 'XboxLive.signin offline_access';
const DEFAULT_MS_CLIENT_ID = '19141abb-3b54-415c-a648-5ce6ac5ca68f';

// 月七通行证（YueQi Pass）：账号数据存在官网服务器（/api/yueqi-pass），与官网静态页面隔离。
const YQ_PASS_DEFAULT_BASE = 'https://yueqi.bond';
const YQ_PASS_API_PREFIX = '/api/yueqi-pass';
const YQ_ASSET_API_PREFIX = '/api/yueqi-assets';
const YQ_SOCIAL_API_PREFIX = '/api/yueqi-social';
const PASS_ACCOUNT_TYPE = 'yueqi-pass';

const XSTS_MESSAGES = {
  2148916233: '该微软账号没有 Xbox 档案，请先登录 xbox.com 创建档案。',
  2148916235: '该微软账号所在地区不支持 Xbox Live。',
  2148916236: '该账号需要完成年龄验证。',
  2148916237: '该账号需要完成年龄验证。',
  2148916238: '未成年账号需要先加入微软家庭组。',
};

class Accounts {
  constructor(app, store) {
    this.store = store;
    this.file = path.join(app.getPath('userData'), 'accounts.json');
    this.data = readJson(this.file, null) || { accounts: [], activeId: '' };
    if (!Array.isArray(this.data.accounts)) this.data.accounts = [];
    this.tokens = new Map();
    this.migrateLegacyOffline();
    this.ensureDefault();
  }

  // 离线登录已被月七通行证替代：旧离线账号先备份到 accounts.legacy-offline.json，再从当前列表移除。
  migrateLegacyOffline() {
    const legacy = this.data.accounts.filter((item) => item.type === 'offline');
    if (!legacy.length) return;
    try {
      writeJson(path.join(path.dirname(this.file), 'accounts.legacy-offline.json'), {
        savedAt: new Date().toISOString(),
        accounts: legacy,
      });
    } catch (_) { /* 备份失败也继续迁移，避免旧账号阻塞界面 */ }
    this.data.accounts = this.data.accounts.filter((item) => item.type !== 'offline');
    if (!this.data.accounts.some((item) => item.id === this.data.activeId)) {
      this.data.activeId = this.data.accounts[0]?.id || '';
    }
    this.save();
  }

  ensureDefault() {
    if (!this.data.accounts.length) {
      this.data.activeId = '';
      return;
    }
    if (!this.data.accounts.some((item) => item.id === this.data.activeId)) {
      this.data.activeId = this.data.accounts[0].id;
      this.save();
    }
  }

  save() {
    ensureDir(path.dirname(this.file));
    writeJson(this.file, this.data);
  }

  sanitize(account) {
    if (!account) return null;
    const passTokenAlive = account.type === PASS_ACCOUNT_TYPE
      && Boolean(this.decryptSecret(account.passToken))
      && !(account.passTokenExpiresAt && account.passTokenExpiresAt <= Date.now());
    const expired = account.type === 'microsoft'
      ? !this.tokens.has(account.id)
      : account.type === PASS_ACCOUNT_TYPE
        ? !passTokenAlive
        : false;
    const isPass = account.type === PASS_ACCOUNT_TYPE;
    const socialTokenAlive = account.type === 'microsoft'
      && Boolean(this.decryptSecret(account.socialToken))
      && !(account.socialTokenExpiresAt && account.socialTokenExpiresAt <= Date.now());
    return {
      id: account.id,
      type: account.type,
      name: account.name,
      uuid: account.uuid,
      username: isPass ? (account.username || '') : '',
      nickname: isPass ? (account.nickname || '') : (account.socialNickname || ''),
      avatar: isPass ? (account.avatar || '') : (account.socialAvatar || ''),
      bio: isPass ? (account.bio || '') : (account.socialBio || ''),
      kind: isPass ? (account.kind || 'pass') : (account.socialId ? 'microsoft' : ''),
      userId: isPass ? (account.passId || '') : (account.socialId || ''),
      socialReady: isPass ? passTokenAlive : socialTokenAlive,
      createdAt: account.createdAt,
      lastLogin: account.lastLogin || null,
      expired,
    };
  }

  list() {
    return {
      accounts: this.data.accounts.map((item) => this.sanitize(item)),
      activeId: this.data.activeId,
    };
  }

  get(id) {
    return this.data.accounts.find((item) => item.id === id) || null;
  }

  getActive() {
    return this.get(this.data.activeId) || this.data.accounts[0] || null;
  }

  setActive(id) {
    const account = this.get(id);
    if (!account) throw new Error('账号不存在');
    this.data.activeId = id;
    this.save();
    this.store.updateConfig({ activeAccountId: id });
    return this.sanitize(account);
  }

  remove(id) {
    const index = this.data.accounts.findIndex((item) => item.id === id);
    if (index < 0) return this.list();
    const [account] = this.data.accounts.splice(index, 1);
    this.tokens.delete(id);
    if (account && account.type === PASS_ACCOUNT_TYPE) {
      const token = this.decryptSecret(account.passToken);
      if (token) {
        this.passRequest('/logout', { method: 'POST', token, body: {} }).catch(() => { /* 本地已移除，服务端会话过期自动清理 */ });
      }
    } else if (account && account.type === 'microsoft') {
      const socialToken = this.decryptSecret(account.socialToken);
      if (socialToken) {
        this.passRequest('/logout', { method: 'POST', token: socialToken, body: {}, retries: 0, timeout: 6000 }).catch(() => { /* ignore */ });
      }
    }
    this.ensureDefault();
    if (!this.data.accounts.some((item) => item.id === this.data.activeId)) {
      this.data.activeId = this.data.accounts[0]?.id || '';
    }
    this.save();
    this.store.updateConfig({ activeAccountId: this.data.activeId });
    return this.list();
  }

  encryptSecret(value) {
    if (!value) return null;
    try {
      if (safeStorage.isEncryptionAvailable()) {
        return { enc: true, data: safeStorage.encryptString(value).toString('base64') };
      }
    } catch (_) { /* fall through */ }
    return { enc: false, data: Buffer.from(value, 'utf8').toString('base64') };
  }

  decryptSecret(value) {
    if (!value?.data) return null;
    try {
      const buffer = Buffer.from(value.data, 'base64');
      return value.enc ? safeStorage.decryptString(buffer) : buffer.toString('utf8');
    } catch (_) {
      return null;
    }
  }

  // ==================== 月七通行证 ====================

  passBaseUrl() {
    const configured = (this.store?.config && this.store.config.yqPassBaseUrl)
      || process.env.YQ_PASS_BASE
      || YQ_PASS_DEFAULT_BASE;
    return String(configured).trim().replace(/\/+$/, '');
  }

  async apiRequest(prefix, endpoint, options = {}) {
    const { method = 'GET', token = '', body = null, retries, timeout } = options;
    const url = this.passBaseUrl() + prefix + endpoint;
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    const bodyText = method === 'GET' ? '' : JSON.stringify(body || {});
    if (bodyText) headers['Content-Length'] = Buffer.byteLength(bodyText);
    // 写操作不自动重试，避免注册 / 登录请求在响应丢失时被重复提交
    const requestOptions = {
      headers,
      retries: retries == null ? (method === 'GET' ? 1 : 0) : retries,
      timeout: timeout || 15000,
    };
    let res;
    try {
      if (method === 'GET') {
        res = await fetchJson(url, requestOptions);
      } else {
        res = await postJson(url, body || {}, requestOptions);
      }
    } catch (err) {
      const apiError = err && err.data && err.data.error;
      if (apiError && apiError.message) {
        const wrapped = new Error(apiError.message);
        wrapped.code = apiError.code || 'request_failed';
        wrapped.statusCode = err.statusCode;
        throw wrapped;
      }
      if (err && err.statusCode === 429) throw new Error('操作过于频繁，请稍后再试');
      throw new Error('无法连接月七通行证服务器，请检查网络后重试');
    }
    if (!res || res.ok !== true) {
      const apiError = res && res.error;
      const wrapped = new Error((apiError && apiError.message) || '月七通行证服务器返回异常');
      wrapped.code = (apiError && apiError.code) || 'request_failed';
      throw wrapped;
    }
    return res.data || {};
  }

  passRequest(endpoint, options = {}) {
    return this.apiRequest(YQ_PASS_API_PREFIX, endpoint, options);
  }

  assetRequest(endpoint, options = {}) {
    return this.apiRequest(YQ_ASSET_API_PREFIX, endpoint, options);
  }

  socialRequest(endpoint, options = {}) {
    return this.apiRequest(YQ_SOCIAL_API_PREFIX, endpoint, options);
  }

  applyPassSession(payload) {
    const session = payload || {};
    const info = session.account || {};
    if (!session.token || !info.id || !info.username) throw new Error('月七通行证服务器返回的账号信息不完整');
    let account = this.data.accounts.find((item) => item.type === PASS_ACCOUNT_TYPE && item.passId === info.id);
    if (!account) {
      account = this.data.accounts.find((item) => item.type === PASS_ACCOUNT_TYPE
        && String(item.username || '').toLowerCase() === String(info.username).toLowerCase());
    }
    if (!account) {
      account = { id: randomId('acc_'), type: PASS_ACCOUNT_TYPE, createdAt: new Date().toISOString() };
      this.data.accounts.push(account);
    }
    account.passId = info.id;
    account.username = info.username;
    account.name = info.playerName || info.username;
    account.nickname = info.nickname || '';
    account.avatar = info.avatar || '';
    account.bio = info.bio || '';
    account.kind = info.kind || 'pass';
    account.uuid = info.uuid || account.uuid || '';
    account.passToken = this.encryptSecret(session.token);
    account.passTokenExpiresAt = Number(session.expiresAt) || 0;
    account.lastLogin = new Date().toISOString();
    this.data.activeId = account.id;
    this.save();
    if (this.store && typeof this.store.updateConfig === 'function') {
      this.store.updateConfig({ activeAccountId: account.id });
    }
    return account;
  }

  async registerYueQiPass(payload = {}) {
    const data = await this.passRequest('/register', {
      method: 'POST',
      body: {
        username: String(payload.username || '').trim(),
        password: String(payload.password || ''),
        playerName: String(payload.playerName || '').trim(),
        nickname: payload.nickname == null ? undefined : String(payload.nickname).trim(),
      },
    });
    return this.sanitize(this.applyPassSession(data));
  }

  async loginYueQiPass(payload = {}) {
    const data = await this.passRequest('/login', {
      method: 'POST',
      body: {
        username: String(payload.username || '').trim(),
        password: String(payload.password || ''),
      },
    });
    return this.sanitize(this.applyPassSession(data));
  }

  passTokenOf(account) {
    const token = this.decryptSecret(account.passToken);
    if (!token || (account.passTokenExpiresAt && account.passTokenExpiresAt <= Date.now())) return '';
    return token;
  }

  socialTokenOf(account) {
    if (!account) return '';
    if (account.type === PASS_ACCOUNT_TYPE) return this.passTokenOf(account);
    if (account.type !== 'microsoft') return '';
    const token = this.decryptSecret(account.socialToken);
    if (!token || (account.socialTokenExpiresAt && account.socialTokenExpiresAt <= Date.now())) return '';
    return token;
  }

  applyMicrosoftSocialSession(account, payload) {
    const session = payload || {};
    const info = session.account || {};
    if (!session.token || !info.id) throw new Error('月七通行证服务器返回的社交账号信息不完整');
    account.socialId = info.id;
    account.socialUsername = info.username || '';
    account.socialPlayerName = info.playerName || '';
    account.socialNickname = info.nickname || account.name || '';
    account.socialAvatar = info.avatar || '';
    account.socialBio = info.bio || '';
    account.socialKind = info.kind || 'microsoft';
    account.socialUuid = info.uuid || account.uuid || '';
    account.socialToken = this.encryptSecret(session.token);
    account.socialTokenExpiresAt = Number(session.expiresAt) || 0;
    account.socialError = '';
    account.socialCheckedAt = new Date().toISOString();
    this.save();
    return account;
  }

  async linkMicrosoftSocial(account, accessToken) {
    const data = await this.passRequest('/microsoft/link', {
      method: 'POST',
      body: { accessToken: String(accessToken || '') },
      retries: 0,
      timeout: 10000,
    });
    return this.applyMicrosoftSocialSession(account, data);
  }

  async ensureSocialSession(accountId) {
    const account = accountId ? this.get(accountId) : this.getActive();
    if (!account) throw new Error('请先登录账号');
    if (account.type === PASS_ACCOUNT_TYPE) {
      const token = this.passTokenOf(account);
      if (!token) {
        const expired = new Error('月七通行证登录已过期，请重新登录');
        expired.code = 'token_expired';
        expired.statusCode = 401;
        throw expired;
      }
      return token;
    }
    if (account.type !== 'microsoft') throw new Error('当前账号不支持好友功能');
    let token = this.socialTokenOf(account);
    if (token) return token;
    let msToken = this.tokens.get(account.id);
    if (!msToken || msToken.expiresAt <= Date.now()) {
      await this.refreshMicrosoft(account);
      const refreshed = this.get(account.id) || account;
      token = this.socialTokenOf(refreshed);
      if (token) return token;
      msToken = this.tokens.get(account.id);
    }
    if (!msToken) throw new Error('微软账号登录状态无效，请重新登录');
    try {
      await this.linkMicrosoftSocial(account, msToken.accessToken);
    } catch (err) {
      account.socialError = err.message || String(err);
      this.save();
      throw new Error('微软账号的社交身份准备失败：' + (err.message || String(err)));
    }
    const linked = this.get(account.id) || account;
    token = this.socialTokenOf(linked);
    if (!token) throw new Error('微软账号的社交身份准备失败，请稍后重试');
    return token;
  }

  invalidateSocialSession(accountId) {
    const account = this.get(accountId);
    if (!account) return;
    if (account.type === PASS_ACCOUNT_TYPE) {
      account.passToken = null;
      account.passTokenExpiresAt = 0;
    } else if (account.type === 'microsoft') {
      account.socialToken = null;
      account.socialTokenExpiresAt = 0;
    }
    this.save();
  }

  async updateSocialProfile(accountId, patch) {
    const account = accountId ? this.get(accountId) : this.getActive();
    if (!account) throw new Error('请先登录账号');
    const token = await this.ensureSocialSession(account.id);
    const source = patch && typeof patch === 'object' ? patch : {};
    const body = {};
    for (const key of ['nickname', 'playerName', 'bio', 'avatar']) {
      if (Object.prototype.hasOwnProperty.call(source, key)) body[key] = source[key];
    }
    const data = await this.passRequest('/profile', {
      method: 'POST',
      token,
      body,
      retries: 0,
      timeout: 30000,
    });
    const info = data.account || {};
    if (account.type === PASS_ACCOUNT_TYPE) {
      if (info.playerName) account.name = info.playerName;
      if (info.nickname != null) account.nickname = info.nickname;
      if (info.avatar != null) account.avatar = info.avatar;
      if (info.bio != null) account.bio = info.bio;
      if (info.kind) account.kind = info.kind;
      if (info.username) account.username = info.username;
      if (info.uuid) account.uuid = info.uuid;
    } else if (account.type === 'microsoft') {
      if (info.id) account.socialId = info.id;
      if (info.playerName) account.socialPlayerName = info.playerName;
      if (info.nickname != null) account.socialNickname = info.nickname;
      if (info.avatar != null) account.socialAvatar = info.avatar;
      if (info.bio != null) account.socialBio = info.bio;
    }
    this.save();
    return this.sanitize(account);
  }

  // 向官网校验通行证会话并同步最新的玩家名 / 昵称；401 时清掉本地 token。
  async verifyYueQiPass(id, options = {}) {
    const account = id ? this.get(id) : this.getActive();
    if (!account || account.type !== PASS_ACCOUNT_TYPE) throw new Error('不是月七通行证账号');
    const token = this.passTokenOf(account);
    if (!token) {
      const expired = new Error('月七通行证登录已过期，请重新登录');
      expired.code = 'token_expired';
      expired.statusCode = 401;
      throw expired;
    }
    try {
      const data = await this.passRequest('/me', { token, ...options });
      const fresh = data.account || {};
      if (fresh.playerName) account.name = fresh.playerName;
      if (fresh.nickname != null) account.nickname = fresh.nickname;
      if (fresh.avatar != null) account.avatar = fresh.avatar;
      if (fresh.bio != null) account.bio = fresh.bio;
      if (fresh.kind) account.kind = fresh.kind;
      if (fresh.uuid) account.uuid = fresh.uuid;
      if (data.expiresAt) account.passTokenExpiresAt = Number(data.expiresAt) || account.passTokenExpiresAt;
      account.passCheckedAt = new Date().toISOString();
      this.save();
      return this.sanitize(account);
    } catch (err) {
      if (err && err.statusCode === 401) {
        account.passToken = null;
        account.passTokenExpiresAt = 0;
        this.save();
        const expired = new Error('月七通行证登录已过期，请重新登录');
        expired.code = 'token_expired';
        expired.statusCode = 401;
        throw expired;
      }
      throw err;
    }
  }

  async refreshYueQiAccounts() {
    let changed = false;
    for (const account of this.data.accounts) {
      if (account.type !== PASS_ACCOUNT_TYPE) continue;
      try {
        await this.verifyYueQiPass(account.id);
      } catch (err) {
        if (err && err.statusCode === 401) changed = true;
      }
    }
    return changed;
  }

  // ==================== 微软登录（结构保持不变） ====================

  async startMicrosoftLogin(rawClientId) {
    const clientId = String(rawClientId || this.store.config.msClientId || DEFAULT_MS_CLIENT_ID).trim();
    if (!clientId) throw new Error('请先填写 Azure 应用（客户端）ID');
    if (!/^[0-9a-f-]{36}$/i.test(clientId)) throw new Error('客户端 ID 格式不正确，应为 36 位 UUID');
    const data = await postForm(MS_DEVICE_URL, {
      client_id: clientId,
      scope: MS_SCOPE,
    }, { retries: 1, timeout: 30000 });
    if (!data.device_code) throw new Error('微软设备码获取失败');
    return {
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUri: data.verification_uri,
      expiresIn: data.expires_in,
      interval: data.interval || 5,
      message: data.message,
      clientId,
    };
  }

  async pollMicrosoftLogin(deviceCode, clientId) {
    let data;
    try {
      data = await postForm(MS_TOKEN_URL, {
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        client_id: clientId,
        device_code: deviceCode,
      }, { retries: 0, timeout: 30000 });
    } catch (err) {
      const code = err.data?.error;
      if (code === 'authorization_pending') return { status: 'pending' };
      if (code === 'slow_down') return { status: 'slow_down' };
      if (code === 'expired_token') return { status: 'expired', error: '登录代码已过期，请重新获取' };
      if (code === 'authorization_declined') return { status: 'declined', error: '已取消微软登录' };
      return { status: 'error', error: err.data?.error_description || err.message };
    }
    if (!data.access_token) return { status: 'error', error: '微软未返回访问令牌' };
    try {
      const account = await this.completeMicrosoftLogin(data, clientId);
      return { status: 'success', account: this.sanitize(account) };
    } catch (err) {
      return { status: 'error', error: err.message };
    }
  }

  async completeMicrosoftLogin(tokenData, clientId) {
    const msAccessToken = tokenData.access_token;
    const xbl = await postJson('https://user.auth.xboxlive.com/user/authenticate', {
      Properties: {
        AuthMethod: 'RPS',
        SiteName: 'user.auth.xboxlive.com',
        RpsTicket: 'd=' + msAccessToken,
      },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT',
    }, { retries: 1, timeout: 30000 });
    const uhs = xbl.DisplayClaims?.xui?.[0]?.uhs;
    if (!xbl.Token || !uhs) throw new Error('Xbox Live 身份验证失败');

    let xsts;
    try {
      xsts = await postJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
        Properties: {
          SandboxId: 'RETAIL',
          UserTokens: [xbl.Token],
        },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT',
      }, { retries: 0, timeout: 30000 });
    } catch (err) {
      const xerr = err.data?.XErr;
      throw new Error(XSTS_MESSAGES[xerr] || err.data?.Message || 'Xbox Live 授权失败');
    }
    if (!xsts.Token) throw new Error('Xbox Live 授权失败');

    const mc = await postJson('https://api.minecraftservices.com/authentication/login_with_xbox', {
      identityToken: 'XBL3.0 x=' + uhs + ';' + xsts.Token,
    }, { retries: 1, timeout: 30000 });
    if (!mc.access_token) throw new Error('Minecraft 登录失败');

    let profile;
    try {
      profile = await fetchJson('https://api.minecraftservices.com/minecraft/profile', {
        headers: { Authorization: 'Bearer ' + mc.access_token },
        retries: 1,
        timeout: 30000,
      });
    } catch (err) {
      if (err.statusCode === 404) throw new Error('该微软账号没有购买 Minecraft: Java 版');
      throw new Error('获取 Minecraft 档案失败：' + err.message);
    }
    if (!profile?.id) throw new Error('该微软账号没有可用的 Minecraft 档案');

    let account = this.data.accounts.find((item) => item.type === 'microsoft' && item.uuid === profile.id);
    if (!account) {
      account = {
        id: randomId('acc_'),
        type: 'microsoft',
        name: profile.name,
        uuid: profile.id,
        createdAt: new Date().toISOString(),
      };
      this.data.accounts.push(account);
    }
    account.name = profile.name;
    account.uuid = profile.id;
    account.clientId = clientId;
    account.refreshToken = this.encryptSecret(tokenData.refresh_token);
    account.lastLogin = new Date().toISOString();
    this.data.activeId = account.id;
    this.tokens.set(account.id, {
      accessToken: mc.access_token,
      expiresAt: Date.now() + (Number(mc.expires_in || 86400) - 120) * 1000,
      xuid: xsts.DisplayClaims?.xui?.[0]?.xid || '',
    });
    this.save();
    this.store.updateConfig({ msClientId: clientId, activeAccountId: account.id });
    if (!this.socialTokenOf(account)) {
      try {
        await this.linkMicrosoftSocial(account, mc.access_token);
      } catch (err) {
        account.socialError = err.message || String(err);
        this.save();
      }
    }
    return account;
  }

  async refreshMicrosoft(account) {
    const refreshToken = this.decryptSecret(account.refreshToken);
    const clientId = account.clientId || this.store.config.msClientId;
    if (!refreshToken || !clientId) throw new Error('微软登录已过期，请重新登录');
    let data;
    try {
      data = await postForm(MS_TOKEN_URL, {
        grant_type: 'refresh_token',
        client_id: clientId,
        refresh_token: refreshToken,
        scope: MS_SCOPE,
      }, { retries: 0, timeout: 30000 });
    } catch (err) {
      throw new Error('微软登录已过期，请重新登录');
    }
    if (!data.refresh_token) data.refresh_token = refreshToken;
    const accountAfter = await this.completeMicrosoftLogin(data, clientId);
    return accountAfter;
  }

  async getAuth(accountId) {
    const account = accountId ? this.get(accountId) : this.getActive();
    if (!account) throw new Error('请先登录账号');

    if (account.type === PASS_ACCOUNT_TYPE) {
      const token = this.passTokenOf(account);
      if (!token) {
        const expired = new Error('月七通行证登录已过期，请重新登录');
        expired.code = 'token_expired';
        throw expired;
      }
      try {
        await this.verifyYueQiPass(account.id, { retries: 0, timeout: 6000 });
      } catch (err) {
        // 401 时 verifyYueQiPass 已清掉本地 token，必须重新登录；断网等其它错误沿用本地身份启动
        if (err && err.statusCode === 401) throw err;
      }
      if (!account.uuid) throw new Error('月七通行证账号缺少 UUID，请重新登录');
      return {
        name: account.name,
        uuid: String(account.uuid).replace(/-/g, ''),
        accessToken: '0',
        userType: 'legacy',
        xuid: '',
        account: this.sanitize(account),
      };
    }

    if (account.type !== 'microsoft') throw new Error('不支持的账号类型，请重新登录');
    let token = this.tokens.get(account.id);
    if (!token || token.expiresAt <= Date.now()) {
      await this.refreshMicrosoft(account);
      token = this.tokens.get(account.id);
    }
    if (!token) throw new Error('微软账号登录状态无效，请重新登录');
    return {
      name: account.name,
      uuid: account.uuid.replace(/-/g, ''),
      accessToken: token.accessToken,
      userType: 'msa',
      xuid: token.xuid || '',
      account: this.sanitize(account),
    };
  }
}

module.exports = { Accounts };
