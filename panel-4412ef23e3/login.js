'use strict';
/* Sign-in for the editor.
   GitHub decides who may change the site: every publish needs an access token that can
   write to the repository. The first time, you paste that token and choose a password.
   The token is then encrypted with the password (PBKDF2, AES-GCM) and kept in this
   browser only. It is never part of the website. */
window.unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
(() => {
if (window.top !== window.self) return; // never run inside another page
const { esc } = window.Shared, gate = document.getElementById('gate'), $ = s => gate.querySelector(s);
const VAULT = 'ab-vault', FAILS = 'ab-fails', TRIES = 5, ROUNDS = 600000, IDLE = 15 * 60e3;
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const keyFrom = async (pass, salt, rounds) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const seal = async (pass, data) => {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pass, salt, ROUNDS), new TextEncoder().encode(JSON.stringify(data)));
  localStorage.setItem(VAULT, JSON.stringify({ rounds: ROUNDS, salt: hex(salt), iv: hex(iv), box: hex(box) }));
};
const unseal = async (pass, v) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(v.iv) }, await keyFrom(pass, bytes(v.salt), v.rounds), bytes(v.box))));

const connect = ({ cfg, token }) => async (p, o = {}) => {
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/${p}`, { ...o, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' } });
  if (!r.ok) throw Object.assign(Error({ 401: 'GitHub refused the token. It may be incomplete, expired or deleted.', 403: 'This token can\'t write to the repository. Set Contents to Read and write.', 404: 'GitHub can\'t find that repository, branch or file with this token. Check the names, and that the token covers this repository.', 409: 'The site changed while you were publishing. Try again.', 422: 'GitHub did not accept the change. Check the branch name.' }[r.status] || `GitHub answered with error ${r.status}. Try again.`), { status: r.status });
  return r.json();
};
const enter = async s => {
  const api = connect(s), f = s.cfg.folder ? s.cfg.folder.replace(/^\/|\/$/g, '') + '/' : '';
  // a real write check: stores one loose object that no commit uses, so nothing on the site changes
  await api('git/blobs', { method: 'POST', body: JSON.stringify({ content: 'sign-in check', encoding: 'utf-8' }) });
  const file = await api(`contents/${f}data/content.json?ref=${encodeURIComponent(s.cfg.branch)}`);
  const live = JSON.parse(window.unb64(file.content || (await api('git/blobs/' + file.sha)).content));
  return () => {
    gate.remove(); document.title = 'Edit my site';
    let last = Date.now(); for (const e of ['pointerdown', 'keydown', 'input']) addEventListener(e, () => last = Date.now(), { passive: true });
    const late = () => { if (Date.now() - last > IDLE) location.reload(); };
    setInterval(late, 15e3); document.addEventListener('visibilitychange', late);
    window.startEditor({ cfg: s.cfg, api, live, lock: () => location.reload(), forget: () => { localStorage.removeItem(VAULT); localStorage.removeItem(FAILS); location.reload(); } });
  };
};
const say = t => $('#g-msg').textContent = t;
const offline = x => x instanceof TypeError ? 'GitHub could not be reached. Check your connection.' : x.message;
let busy = false;
const submit = work => $('form').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; busy = true; $('.btn').disabled = true; say('Checking...');
  try { await work(); } catch (x) { if ($('#g-msg')) say(offline(x)); }
  busy = false; const b = document.querySelector('#gate .btn'); if (b) b.disabled = false;
});

const signIn = () => {
  gate.innerHTML = `<h1>Sign in</h1><p class="a-msg" id="g-msg" role="alert"></p><form class="a-form"><input type="text" name="username" autocomplete="username" value="site-editor" hidden>
    <div><label for="g-pass">Password</label><input id="g-pass" type="password" autocomplete="current-password" required></div><div class="row"><button class="btn">Sign in</button></div></form>`;
  $('#g-pass').focus();
  submit(async () => {
    const v = get(VAULT), n = +get(FAILS) || 0; let s;
    if (!v) return setUp();
    if (n) await new Promise(r => setTimeout(r, 2 ** n * 500)); // slower after each wrong password
    try { s = await unseal($('#g-pass').value, v); }
    catch {
      if (n + 1 >= TRIES) { localStorage.removeItem(VAULT); localStorage.removeItem(FAILS); setUp(); return say('Too many wrong passwords. The saved sign-in was removed from this browser.'); }
      localStorage.setItem(FAILS, n + 1); $('#g-pass').value = ''; $('#g-pass').focus();
      const left = TRIES - n - 1; throw Error(`Wrong password. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
    }
    localStorage.removeItem(FAILS);
    let open; try { open = await enter(s); } catch (x) {
      if (x.status !== 401) throw x;
      localStorage.removeItem(VAULT); setUp(s.cfg); return say('Your password is right, but GitHub no longer accepts the saved token. Add a new one.');
    }
    open();
  });
};
const setUp = old => {
  const [sub, dom] = [location.hostname.split('.')[0], location.hostname.endsWith('.github.io')], dirs = location.pathname.split('/').filter(x => x && x !== 'index.html');
  const c = { owner: dom ? sub : 'kovar-cmk', repo: dom ? (dirs.length > 1 ? dirs[0] : location.hostname) : '', branch: 'main', folder: '', ...old };
  gate.innerHTML = `<h1>First sign-in</h1><p>This browser isn't set up yet. You need a GitHub token that can write to the site's repository.</p><p class="a-msg" id="g-msg" role="alert"></p>
    <form class="a-form"><input type="text" name="username" autocomplete="username" value="site-editor" hidden>
    <div><label for="g-repo">Repository</label><input id="g-repo" value="${esc(c.repo)}" autocomplete="off" spellcheck="false" required></div>
    <div><label for="g-token">GitHub token</label><input id="g-token" type="password" autocomplete="off" required></div>
    <div><label for="g-new">Choose a password, at least 12 characters</label><input id="g-new" type="password" minlength="12" autocomplete="new-password" required></div>
    <div><label for="g-again">Type the password again</label><input id="g-again" type="password" autocomplete="new-password" required></div>
    <details><summary>Other settings</summary>${[['owner', 'GitHub user'], ['branch', 'Branch'], ['folder', 'Folder of the site (empty if it is at the top)']].map(([k, l]) => `<div><label for="g-${k}">${l}</label><input id="g-${k}" value="${esc(c[k])}" autocomplete="off" spellcheck="false"></div>`).join('')}</details>
    <div class="row"><button class="btn">Save and sign in</button></div></form>`;
  $(c.repo ? '#g-token' : '#g-repo').focus();
  submit(async () => {
    const t = id => $('#g-' + id).value.trim(), pass = $('#g-new').value;
    if (pass !== $('#g-again').value) throw Error('The two passwords are different.');
    const s = { cfg: { owner: t('owner'), repo: t('repo').replace(/^.*\//, ''), branch: t('branch') || 'main', folder: t('folder') }, token: t('token') };
    const open = await enter(s); await seal(pass, s); localStorage.removeItem(FAILS); open();
  });
};
if (!window.crypto?.subtle) gate.innerHTML = '<h1>Sign in</h1><p>Open this page over https, or on localhost.</p>';
else get(VAULT) ? signIn() : setUp();
})();
