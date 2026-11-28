/*
 * account.js — 帳號、雲端專案、本機儲存、伺服器端翻譯工作與安全 Markdown。
 * 只呼叫後端 Worker 的公開 API；不含任何金鑰或提示詞。
 * Exposes window.HymnAccount (and test hooks window.__hymnAccount / window.__hymnMd).
 */
(function () {
  'use strict';

  const CONFIG = window.HYMN_CONFIG || {};
  const API = String(CONFIG.API_BASE || 'https://hymn-translation-api.isaiah-overcomer.workers.dev').replace(/\/+$/, '');

  const SESSION_KEY = 'hymn-session';
  const PROJECTS_KEY = 'hymn-projects-v2';
  const JOBS_KEY = 'hymn-pending-jobs';
  const BANNER_KEY = 'hymn-local-banner-dismissed';
  const MAX_PROJECTS = 50;
  const MAX_VERSIONS = 30;
  const NEAR_QUOTA_CHARS = 3800000;
  const BANNER_SNOOZE_MS = 7 * 24 * 3600 * 1000;
  const JOB_MAX_AGE_MS = 24 * 3600 * 1000;

  const listeners = new Set();

  /* ---------- small utils ---------- */

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function isQuotaError(err) {
    return Boolean(err) && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function uuid() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (_) {}
    const b = new Uint8Array(16);
    window.crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /** 48-char base64url random key (36 random bytes). */
  function randomKey() {
    const bytes = new Uint8Array(36);
    window.crypto.getRandomValues(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function listOf(data, keys) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      for (const k of keys || ['items']) {
        if (Array.isArray(data[k])) return data[k];
      }
    }
    return [];
  }

  function unwrap(data, key) {
    if (data && typeof data === 'object' && data[key] && typeof data[key] === 'object') return data[key];
    return data;
  }

  class ApiError extends Error {
    constructor(message, status, data, code) {
      super(message || 'Error');
      this.name = 'ApiError';
      this.status = status || 0;
      this.data = data || null;
      this.code = code || '';
    }
  }

  /* ---------- session ---------- */

  function emit() {
    listeners.forEach(fn => {
      try { fn(getSession()); } catch (_) {}
    });
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getSession() {
    const s = readJson(SESSION_KEY, null);
    if (!s || typeof s !== 'object' || !s.token) return null;
    if (s.expires_at) {
      const exp = typeof s.expires_at === 'number' ? s.expires_at * (s.expires_at < 1e12 ? 1000 : 1) : Date.parse(s.expires_at);
      if (Number.isFinite(exp) && exp < Date.now()) {
        try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
        return null;
      }
    }
    return s;
  }

  function isLoggedIn() {
    return Boolean(getSession());
  }

  function getUser() {
    const s = getSession();
    return s && s.user ? s.user : null;
  }

  function displayName(user) {
    const u = user || getUser();
    if (!u) return '';
    return String(u.nickname || u.name || '').trim();
  }

  function isAdmin(user) {
    const u = user || getUser();
    if (!u) return false;
    if (u.is_admin === true || u.is_admin === 1 || u.is_admin === 'true') return true;
    return String(u.role || '').toLowerCase() === 'admin';
  }

  let adminCsrf = '';
  let adminSessionEmail = '';

  function getAdminCsrf() {
    return adminCsrf;
  }

  async function ensureAdminSession(force) {
    if (!force && adminCsrf) return { email: adminSessionEmail, csrf_token: adminCsrf };
    const data = await api('/api/admin/session');
    adminCsrf = data && data.csrf_token ? String(data.csrf_token) : '';
    adminSessionEmail = data && data.email ? String(data.email) : '';
    return { email: adminSessionEmail, csrf_token: adminCsrf };
  }

  function clearAdminSession() {
    adminCsrf = '';
    adminSessionEmail = '';
  }

  async function adminApi(path, opts) {
    const o = opts || {};
    const method = String(o.method || 'GET').toUpperCase();
    const headers = Object.assign({}, o.headers || {});
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      if (!adminCsrf) await ensureAdminSession();
      if (adminCsrf) headers['X-Admin-Csrf'] = adminCsrf;
    }
    const suffix = path.startsWith('/') ? path : '/' + path;
    try {
      return await api('/api/admin' + suffix, Object.assign({}, o, { headers }));
    } catch (err) {
      if (err && err.status === 403 && method !== 'GET' && method !== 'HEAD') {
        await ensureAdminSession(true);
        if (adminCsrf) headers['X-Admin-Csrf'] = adminCsrf;
        return api('/api/admin' + suffix, Object.assign({}, o, { headers }));
      }
      throw err;
    }
  }

  function setSession(session) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        token: String(session.token || ''),
        user: session.user || null,
        expires_at: session.expires_at || null
      }));
    } catch (_) {}
    emit();
  }

  function clearSession() {
    const had = Boolean(readJson(SESSION_KEY, null));
    try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
    clearAdminSession();
    if (had) emit();
  }

  function updateSessionUser(patch) {
    const s = getSession();
    if (!s) return;
    s.user = Object.assign({}, s.user || {}, patch || {});
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (_) {}
    emit();
  }

  /* ---------- HTTP ---------- */

  async function api(path, opts) {
    const o = opts || {};
    const headers = Object.assign({}, o.headers || {});
    const hasBody = o.body !== undefined;
    if (hasBody) headers['Content-Type'] = 'application/json';
    const s = o.auth === false ? null : getSession();
    if (s) headers.Authorization = 'Bearer ' + s.token;
    let res;
    try {
      res = await fetch(API + path, {
        method: o.method || 'GET',
        headers,
        body: hasBody ? JSON.stringify(o.body) : undefined,
        signal: o.signal,
        credentials: 'omit'
      });
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      throw new ApiError('network', 0, null, 'network');
    }
    let data = null;
    const text = await res.text().catch(() => '');
    if (text) {
      try { data = JSON.parse(text); } catch (_) { data = null; }
    }
    if (res.status === 401 && s) clearSession();
    if (!res.ok) {
      const msg = data && (data.error || data.message) ? String(data.error || data.message) : 'HTTP ' + res.status;
      throw new ApiError(msg, res.status, data, res.status === 401 ? 'auth' : '');
    }
    return data;
  }

  /* ---------- auth ---------- */

  let authConfigPromise = null;

  function authConfig(force) {
    if (!authConfigPromise || force) {
      authConfigPromise = api('/auth/config', { auth: false })
        .then(d => ({ google: Boolean(d && d.google), line: Boolean(d && d.line), error: false }))
        .catch(() => {
          authConfigPromise = null;
          return { google: false, line: false, error: true };
        });
    }
    return authConfigPromise;
  }

  function safeReturn(ret) {
    const r = String(ret || '');
    if (!/^#\/[^\s]*$/.test(r)) return '#/mine';
    if (/^#\/(auth-done|link-done|link-confirm|login-error)(\?|$)/.test(r)) return '#/mine';
    return r;
  }

  function linkedProviders(user) {
    const u = user || getUser() || {};
    const raw = Array.isArray(u.providers) ? u.providers : [];
    const seen = [];
    for (const item of raw) {
      const p = String(item || '').toLowerCase();
      if ((p === 'google' || p === 'line') && seen.indexOf(p) === -1) seen.push(p);
    }
    if (seen.length) return seen;
    const fallback = String(u.provider || '').toLowerCase();
    return fallback === 'google' || fallback === 'line' ? [fallback] : [];
  }

  async function startLink(provider, ret) {
    const p = provider === 'line' ? 'line' : 'google';
    const data = await api('/api/me/identities/link', {
      method: 'POST',
      body: { provider: p, return: safeReturn(ret) }
    });
    if (!data || !data.url) throw new ApiError('link start failed', 0, data);
    window.location.href = data.url;
    return data;
  }

  function getPendingLink(ticket) {
    return api('/api/me/identities/pending?ticket=' + encodeURIComponent(String(ticket || '')));
  }

  async function confirmLink(ticket) {
    const data = await api('/api/me/identities/confirm', {
      method: 'POST',
      body: { ticket: String(ticket || '') }
    });
    if (data && data.user && typeof data.user === 'object') updateSessionUser(data.user);
    return data;
  }

  function cancelPendingLink(ticket) {
    return api('/api/me/identities/pending?ticket=' + encodeURIComponent(String(ticket || '')), { method: 'DELETE' });
  }

  function loginUrl(provider, ret) {
    const p = provider === 'line' ? 'line' : 'google';
    // 不在預設網站（GitHub Pages）時（例如 Cloudflare Pages 備援網站），帶上 site，登入完成後後端會回到這個網站。
    const site = /(^|\.)github\.io$/.test(location.hostname) ? '' : `&site=${encodeURIComponent(location.origin)}`;
    return `${API}/auth/${p}/start?return=${encodeURIComponent(safeReturn(ret))}${site}`;
  }

  async function exchangeCode(code) {
    const data = await api('/api/auth/exchange', { method: 'POST', body: { code: String(code || '') }, auth: false });
    if (!data || !data.token) throw new ApiError('exchange failed', 0, data);
    setSession({ token: data.token, user: data.user || null, expires_at: data.expires_at || null });
    return data;
  }

  async function refreshMe() {
    if (!isLoggedIn()) return null;
    const me = unwrap(await api('/api/me'), 'user');
    if (me && typeof me === 'object') updateSessionUser(me);
    return getUser();
  }

  async function updateNickname(nickname) {
    const nick = String(nickname || '').trim();
    if (nick.length < 1 || nick.length > 30) throw new ApiError('nickname length', 400, null, 'nickname');
    const data = await api('/api/me', { method: 'PATCH', body: { nickname: nick } });
    const user = unwrap(data, 'user');
    updateSessionUser(Object.assign({ nickname: nick }, user && typeof user === 'object' ? user : {}));
    return getUser();
  }

  function exportMyData() {
    return api('/api/me/export');
  }

  async function deleteAccount() {
    await api('/api/me', { method: 'DELETE' });
    clearSession();
  }

  async function logout() {
    try {
      if (isLoggedIn()) await api('/api/auth/logout', { method: 'POST', body: {} });
    } catch (_) {}
    clearSession();
  }

  /* ---------- local projects (hymn-projects-v2) ---------- */

  function readProjects() {
    const arr = readJson(PROJECTS_KEY, []);
    return Array.isArray(arr) ? arr.filter(p => p && typeof p === 'object' && p.client_id && Array.isArray(p.versions)) : [];
  }

  function storageChars() {
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        total += k.length + (localStorage.getItem(k) || '').length;
      }
    } catch (_) {}
    return total;
  }

  function nearQuota() {
    return storageChars() > NEAR_QUOTA_CHARS;
  }

  /** Writes projects; on quota errors trims older versions (keeping the latest of each) and retries. */
  function writeProjects(arr) {
    let pruned = false;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        localStorage.setItem(PROJECTS_KEY, JSON.stringify(arr));
        return { pruned };
      } catch (err) {
        if (!isQuotaError(err)) throw err;
        let trimmed = false;
        for (const p of arr) {
          if (p.versions.length > 1) {
            const keep = Math.max(1, Math.floor(p.versions.length / 2));
            p.versions = p.versions.slice(-keep);
            trimmed = true;
          }
        }
        if (!trimmed) throw new ApiError('quota', 0, null, 'quota');
        pruned = true;
      }
    }
    throw new ApiError('quota', 0, null, 'quota');
  }

  function sortNewest(arr) {
    return arr.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  }

  function listLocal() {
    return sortNewest(readProjects());
  }

  function getLocal(clientId) {
    return readProjects().find(p => p.client_id === clientId) || null;
  }

  const META_FIELDS = ['title', 'direction', 'status', 'cloud_id', 'cloud_version', 'is_public', 'hymn_no', 'title_zh', 'title_en'];

  /**
   * Save (create or append a version to) a local project.
   * input: {client_id?, title?, direction?, status?, data?, note?, cloud_id?, ...}
   * Adds a new version only when `data` is provided. Returns the stored project plus `warning`.
   */
  function saveLocalProject(input) {
    const inp = input || {};
    const arr = readProjects();
    const now = nowIso();
    let p = inp.client_id ? arr.find(x => x.client_id === inp.client_id) : null;
    if (!p) {
      if (arr.length >= MAX_PROJECTS) {
        const synced = sortNewest(arr.slice()).reverse().find(x => x.cloud_id);
        if (!synced) throw new ApiError('local full', 0, null, 'local_full');
        arr.splice(arr.indexOf(synced), 1);
      }
      p = {
        client_id: inp.client_id || uuid(),
        title: '',
        direction: '',
        status: 'draft',
        version: 0,
        versions: [],
        created_at: now,
        updated_at: now
      };
      arr.push(p);
    }
    for (const f of META_FIELDS) {
      if (inp[f] !== undefined) p[f] = inp[f];
    }
    if (inp.data) {
      p.version = (Number(p.version) || 0) + 1;
      p.versions.push({ version: p.version, data: inp.data, note: String(inp.note || ''), created_at: now });
      if (p.versions.length > MAX_VERSIONS) p.versions = p.versions.slice(-MAX_VERSIONS);
      p.updated_at = now;
    } else if (inp.touch) {
      p.updated_at = now;
    }
    const r = writeProjects(arr);
    const out = JSON.parse(JSON.stringify(p));
    out.warning = r.pruned ? 'pruned' : (nearQuota() ? 'near_quota' : (arr.length >= MAX_PROJECTS - 3 ? 'near_count' : ''));
    return out;
  }

  function updateLocalMeta(clientId, patch) {
    const arr = readProjects();
    const p = arr.find(x => x.client_id === clientId);
    if (!p) return null;
    for (const f of META_FIELDS) {
      if (patch && patch[f] !== undefined) p[f] = patch[f];
    }
    writeProjects(arr);
    return p;
  }

  function deleteLocal(clientId) {
    const arr = readProjects().filter(p => p.client_id !== clientId);
    writeProjects(arr);
  }

  function restoreLocal(clientId, version, note) {
    const p = getLocal(clientId);
    if (!p) throw new ApiError('not found', 404);
    const v = p.versions.find(x => Number(x.version) === Number(version));
    if (!v) throw new ApiError('version not found', 404);
    return saveLocalProject({ client_id: clientId, data: v.data, note: note || '' });
  }

  function latestLocalData(p) {
    if (!p || !p.versions || !p.versions.length) return null;
    return p.versions[p.versions.length - 1].data || null;
  }

  function findLocalByCloudId(cloudId) {
    return readProjects().find(p => p.cloud_id && String(p.cloud_id) === String(cloudId)) || null;
  }

  /* ---------- cloud projects ---------- */

  async function listCloud() {
    return listOf(await api('/api/projects'), ['items', 'projects']);
  }

  async function getCloud(id) {
    return unwrap(await api('/api/projects/' + encodeURIComponent(id)), 'project');
  }

  async function createCloud(body) {
    return unwrap(await api('/api/projects', { method: 'POST', body }), 'project');
  }

  async function updateCloud(id, body) {
    return unwrap(await api('/api/projects/' + encodeURIComponent(id), { method: 'PUT', body }), 'project');
  }

  /** Metadata-only update (is_public / hymn number / titles). Falls back to PUT with the current data. */
  async function patchCloudMeta(id, patch) {
    try {
      return unwrap(await api('/api/projects/' + encodeURIComponent(id), { method: 'PATCH', body: patch }), 'project');
    } catch (err) {
      if (err.status !== 404 && err.status !== 405) throw err;
      const cur = await getCloud(id);
      if (!cur || !cur.data) throw err;
      return updateCloud(id, Object.assign({}, patch, { data: cur.data, base_version: cur.version, note: patch.note || '' }));
    }
  }

  function deleteCloud(id) {
    return api('/api/projects/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  function finalizeCloud(id, final) {
    return api('/api/projects/' + encodeURIComponent(id) + '/finalize', { method: 'POST', body: { final: Boolean(final) } });
  }

  async function versionsCloud(id) {
    return listOf(await api('/api/projects/' + encodeURIComponent(id) + '/versions'), ['items', 'versions']);
  }

  async function versionCloud(id, v) {
    return unwrap(await api('/api/projects/' + encodeURIComponent(id) + '/versions/' + encodeURIComponent(v)), 'version');
  }

  function restoreCloud(id, version) {
    return api('/api/projects/' + encodeURIComponent(id) + '/restore', { method: 'POST', body: { version: Number(version) } });
  }

  async function importCloud(items, mode) {
    const data = await api('/api/projects/import', { method: 'POST', body: { items, mode: mode === 'overwrite' ? 'overwrite' : 'skip' } });
    return listOf(data, ['results']);
  }

  function importItemFromLocal(p) {
    return {
      client_id: p.client_id,
      title: p.title || '',
      direction: p.direction || '',
      status: p.status || 'draft',
      versions: (p.versions || []).map(v => ({ version: v.version, data: v.data, note: v.note || '', created_at: v.created_at })),
      updated_at: p.updated_at
    };
  }

  /**
   * Save a new version: locally always, and in the cloud when logged in.
   * opts: {client_id, title, direction, data, note, is_public?, hymn_no?, title_zh?, title_en?,
   *        onConflict?: async (currentVersion) => 'overwrite'|'reload'|'cancel'}
   */
  async function saveProjectVersion(opts) {
    const o = opts || {};
    const meta = {};
    for (const f of ['title', 'direction', 'is_public', 'hymn_no', 'title_zh', 'title_en']) {
      if (o[f] !== undefined) meta[f] = o[f];
    }
    let local = null;
    let localError = null;
    try {
      local = saveLocalProject(Object.assign({ client_id: o.client_id, data: o.data, note: o.note }, meta));
    } catch (err) {
      localError = err;
    }
    const clientId = local ? local.client_id : (o.client_id || uuid());
    const out = {
      client_id: clientId,
      version: local ? local.version : 0,
      localVersion: local ? local.version : 0,
      cloud_id: (local && local.cloud_id) || o.cloud_id || null,
      cloudVersion: null,
      warning: local ? local.warning : '',
      localError,
      cloudError: null,
      reload: false,
      cancelled: false
    };
    if (!isLoggedIn()) {
      if (localError) throw localError;
      return out;
    }
    try {
      let cloudId = out.cloud_id;
      let base = local && local.cloud_id ? local.cloud_version : o.cloud_version;
      const body = Object.assign({ client_id: clientId, data: o.data, note: o.note || '' }, meta);
      let res = null;
      if (cloudId) {
        if (base == null) {
          const cur = await getCloud(cloudId);
          base = cur && cur.version;
        }
        try {
          res = await updateCloud(cloudId, Object.assign({}, body, { base_version: base }));
        } catch (err) {
          if (err.status === 409) {
            const current = err.data && err.data.current_version;
            const choice = typeof o.onConflict === 'function' ? await o.onConflict(current) : 'cancel';
            if (choice === 'overwrite') {
              res = await updateCloud(cloudId, Object.assign({}, body, { base_version: current }));
            } else {
              out.reload = choice === 'reload';
              out.cancelled = choice !== 'reload';
              return out;
            }
          } else if (err.status === 404) {
            cloudId = null;
          } else {
            throw err;
          }
        }
        if (res) out.cloudVersion = Number(res.version) || (Number(base) || 0) + 1;
      }
      if (!cloudId) {
        res = await createCloud(body);
        cloudId = res && (res.id || res.project_id);
        out.cloudVersion = Number(res && res.version) || 1;
      }
      out.cloud_id = cloudId;
      out.version = out.cloudVersion || out.version;
      if (local) updateLocalMeta(clientId, { cloud_id: cloudId, cloud_version: out.cloudVersion });
    } catch (err) {
      out.cloudError = err;
      if (localError) throw err;
    }
    return out;
  }

  /* ---------- server-side jobs ---------- */

  function listPendingJobs() {
    const arr = readJson(JOBS_KEY, []);
    const now = Date.now();
    return (Array.isArray(arr) ? arr : []).filter(j => j && j.job_id && (now - (Number(j.created_at) || 0)) < JOB_MAX_AGE_MS);
  }

  function writeJobs(arr) {
    try { localStorage.setItem(JOBS_KEY, JSON.stringify(arr)); } catch (_) {}
  }

  function addPendingJob(job) {
    const arr = listPendingJobs().filter(j => j.job_id !== job.job_id);
    arr.push(job);
    writeJobs(arr);
  }

  function removePendingJob(jobId) {
    writeJobs(listPendingJobs().filter(j => j.job_id !== jobId));
  }

  /** POST /api/jobs. Returns {job_id, anon_key, user_id} or {fallback:true} when the backend has no jobs API. */
  async function submitJob(payload) {
    const body = { payload };
    const user = getUser();
    let anonKey = null;
    if (!isLoggedIn()) {
      anonKey = randomKey();
      body.anon_key = anonKey;
    }
    let data;
    try {
      data = await api('/api/jobs', { method: 'POST', body });
    } catch (err) {
      if (err.status === 404 || err.status === 405) return { fallback: true };
      throw err;
    }
    if (!data || !data.job_id) return { fallback: true };
    return {
      job_id: String(data.job_id),
      status: data.status || 'queued',
      anon_key: anonKey,
      user_id: anonKey ? null : (user && user.id != null ? user.id : null)
    };
  }

  function getJob(job) {
    const headers = {};
    if (job.anon_key) headers['x-anon-key'] = job.anon_key;
    return api('/api/jobs/' + encodeURIComponent(job.job_id), { headers, auth: !job.anon_key || isLoggedIn() });
  }

  /**
   * Polls a job every 3 s, backing off ×1.5 up to 10 s, until done/error or the deadline (default 5 min).
   * opts: {deadline?, onTick?(status), isCancelled?()}
   */
  async function pollJob(job, opts) {
    const o = opts || {};
    const deadline = o.deadline || (Date.now() + 5 * 60 * 1000);
    let delay = 3000;
    let netFails = 0;
    while (Date.now() < deadline) {
      await sleep(Math.min(delay, Math.max(0, deadline - Date.now())));
      if (o.isCancelled && o.isCancelled()) throw new ApiError('cancelled', 0, null, 'cancelled');
      try {
        const r = await getJob(job);
        netFails = 0;
        const status = r && r.status;
        if (typeof o.onTick === 'function') o.onTick(status || 'queued');
        if (status === 'done') return r.result;
        if (status === 'error') {
          const msg = r && r.error ? (typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error))) : 'job error';
          throw new ApiError(msg, 0, r, 'job_error');
        }
      } catch (err) {
        if (err && err.code === 'job_error') throw err;
        if (err && (err.status === 404 || err.status === 401 || err.status === 403)) {
          throw new ApiError(err.message, err.status, err.data, err.status === 404 ? 'job_missing' : 'auth');
        }
        netFails++;
        if (typeof o.onTick === 'function') o.onTick('retrying');
      }
      delay = Math.min(10000, Math.round(delay * 1.5));
    }
    throw new ApiError('timeout', 0, null, 'timeout');
  }

  /* ---------- local banner ---------- */

  function isBannerDismissed() {
    const ts = Number(readJson(BANNER_KEY, 0)) || 0;
    return ts > 0 && Date.now() - ts < BANNER_SNOOZE_MS;
  }

  function dismissBanner() {
    try { localStorage.setItem(BANNER_KEY, JSON.stringify(Date.now())); } catch (_) {}
  }

  /* ---------- public / messages / forum / reports ---------- */

  function qs(params) {
    const sp = new URLSearchParams();
    Object.keys(params || {}).forEach(k => {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
    });
    const s = sp.toString();
    return s ? '?' + s : '';
  }

  function checkDuplicate(body, opts) {
    const o = opts || {};
    return api('/api/translations/check-duplicate', {
      method: 'POST',
      body: body || {},
      signal: o.signal,
      auth: o.auth === false ? false : undefined
    });
  }

  const publicApi = {
    list: (params) => api('/api/public/projects' + qs(params), { auth: false }),
    get: async (id) => unwrap(await api('/api/public/projects/' + encodeURIComponent(id), { auth: false }), 'project')
  };

  const messages = {
    unreadCount: async () => {
      const d = await api('/api/messages/unread_count');
      return Math.max(0, Number(d && d.count) || 0);
    },
    threads: async () => listOf(await api('/api/messages/threads'), ['items', 'threads']),
    create: (toUserId, projectId, body) => api('/api/messages/threads', {
      method: 'POST',
      body: Object.assign({ to_user_id: toUserId, body: String(body || '').slice(0, 4000) }, projectId ? { project_id: projectId } : {})
    }),
    thread: (id) => api('/api/messages/threads/' + encodeURIComponent(id)),
    send: (id, body) => api('/api/messages/threads/' + encodeURIComponent(id), { method: 'POST', body: { body: String(body || '').slice(0, 4000) } }),
    block: (userId) => api('/api/blocks', { method: 'POST', body: { user_id: userId } }),
    unblock: (userId) => api('/api/blocks/' + encodeURIComponent(userId), { method: 'DELETE' }),
    blocks: async () => listOf(await api('/api/blocks'), ['items', 'blocks'])
  };

  function report(kind, targetId, reason) {
    return api('/api/reports', { method: 'POST', body: { kind, target_id: targetId, reason: String(reason || '').slice(0, 2000) } });
  }

  const forum = {
    list: (params) => api('/api/forum/posts' + qs(params), { auth: isLoggedIn() }),
    get: (id) => api('/api/forum/posts/' + encodeURIComponent(id), { auth: isLoggedIn() }),
    create: (body) => api('/api/forum/posts', { method: 'POST', body }),
    reply: (id, body) => api('/api/forum/posts/' + encodeURIComponent(id) + '/replies', { method: 'POST', body }),
    edit: (id, body) => api('/api/forum/items/' + encodeURIComponent(id), { method: 'PATCH', body }),
    remove: (id) => api('/api/forum/items/' + encodeURIComponent(id), { method: 'DELETE' })
  };

  /* ---------- safe markdown ---------- */

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function mdInline(escaped) {
    const slots = [];
    const hold = (html) => {
      slots.push(html);
      return `\u0000${slots.length - 1}\u0000`;
    };
    let s = escaped.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${code}</code>`));
    s = s.replace(/\[([^\]\n]{1,300})\]\((https:\/\/[^\s()<>"']{1,2000})\)/g, (_, text, url) => {
      return hold(`<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${text}</a>`);
    });
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
    for (let pass = 0; pass < 3 && s.indexOf('\u0000') !== -1; pass++) {
      s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[Number(i)] || '');
    }
    return s.replace(/\u0000/g, '');
  }

  /**
   * Minimal safe Markdown → HTML. HTML is escaped first; supports paragraphs, line breaks,
   * **bold**, *italic*, `code`, > quotes, - lists and [text](https://…) links only.
   */
  function mdSafe(text) {
    const src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
    const lines = escHtml(src).split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^\s*&gt;\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*&gt;\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*&gt;\s?/, ''));
          i++;
        }
        out.push(`<blockquote>${buf.map(mdInline).join('<br>')}</blockquote>`);
        continue;
      }
      if (/^\s*-\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*-\s+/.test(lines[i])) {
          items.push(`<li>${mdInline(lines[i].replace(/^\s*-\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^\s*&gt;\s?/.test(lines[i]) && !/^\s*-\s+/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      out.push(`<p>${buf.map(mdInline).join('<br>')}</p>`);
    }
    return out.join('');
  }

  /* ---------- public API ---------- */

  const HymnAccount = {
    API,
    ApiError,
    MAX_PROJECTS,
    MAX_VERSIONS,
    uuid,
    randomKey,
    // session
    getSession,
    isLoggedIn,
    getUser,
    displayName,
    isAdmin,
    onChange,
    clearSession,
    ensureAdminSession,
    clearAdminSession,
    getAdminCsrf,
    adminApi,
    authConfig,
    loginUrl,
    safeReturn,
    linkedProviders,
    startLink,
    getPendingLink,
    confirmLink,
    cancelPendingLink,
    exchangeCode,
    refreshMe,
    updateNickname,
    exportMyData,
    deleteAccount,
    logout,
    // local
    listLocal,
    getLocal,
    saveLocalProject,
    updateLocalMeta,
    deleteLocal,
    restoreLocal,
    latestLocalData,
    findLocalByCloudId,
    nearQuota,
    // cloud
    listCloud,
    getCloud,
    createCloud,
    updateCloud,
    patchCloudMeta,
    deleteCloud,
    finalizeCloud,
    versionsCloud,
    versionCloud,
    restoreCloud,
    importCloud,
    importItemFromLocal,
    saveProjectVersion,
    checkDuplicate,
    // jobs
    submitJob,
    pollJob,
    listPendingJobs,
    addPendingJob,
    removePendingJob,
    // banner
    isBannerDismissed,
    dismissBanner,
    // community
    publicApi,
    messages,
    forum,
    report,
    // markdown
    mdSafe
  };

  window.HymnAccount = HymnAccount;
  window.__hymnAccount = { listLocal, saveLocalProject, isLoggedIn };
  window.__hymnMd = mdSafe;

  // Keep tabs in sync when the session changes in another tab.
  window.addEventListener('storage', (ev) => {
    if (ev.key === SESSION_KEY) emit();
  });
})();
