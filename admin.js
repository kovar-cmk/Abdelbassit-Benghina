'use strict';
/* Admin panel. It edits a draft that stays in this browser, and publishes it by
   committing data/content.json (and new files) to your GitHub repository.
   There is no password on this page: GitHub checks your access token, so nobody
   can change the site without one. The token is kept in memory only. */
{
const { live, uploads, markdown, slug, esc, units } = window.Portfolio;
const box = document.getElementById('admin-box'), $ = (s, e = box) => e.querySelector(s);
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* ---------- What can be edited ---------- */
const SCHEMA = {
  posts: { name: 'Blog posts', one: 'post', label: x => x.title, sub: x => (x.type || 'Post') + ', ' + (x.draft ? 'draft' : 'published') + ', ' + (x.date || 'no date'), make: () => ({ title: '', slug: '', type: 'Article', date: today(), draft: true, summary: '', image: '', body: '' }),
    fields: [['title', 'Title'], ['type', 'Kind of post', 'select', [['Article', 'Article'], ['Research', 'Research'], ['Walkthrough', 'Walkthrough']]], ['date', 'Date', 'date'], ['summary', 'Summary for the blog page', 'area', 2], ['image', 'Top image (optional)', 'image'], ['body', 'Text', 'markdown'], ['draft', 'Draft: do not show it on the site (the text can still be found in your public repository)', 'check']] },
  certs: { name: 'Certifications', one: 'certificate', label: x => x.title, sub: x => `${x.issuer}, ${x.date}`, make: () => ({ short: '', title: '', issuer: '', date: '', detail: '', image: '', pdf: '' }),
    fields: [['title', 'Name'], ['issuer', 'Issued by'], ['date', 'Date, as shown'], ['detail', 'Details', 'area', 3], ['image', 'Picture of the certificate', 'image'], ['pdf', 'PDF (optional)', 'pdf']] },
  projects: { name: 'Projects', one: 'project', label: x => x.title, sub: x => (x.side === 'red' ? 'Red side' : 'Blue side') + ', ' + x.unit, make: () => ({ side: 'blue', unit: units[0] || '', title: '', text: '', proof: '', proofText: '', tools: '' }),
    fields: [['title', 'Name'], ['side', 'Side', 'select', [['red', 'Red pill'], ['blue', 'Blue pill']]], ['unit', 'Device that slides out of the rack', 'select', units.map(u => [u, u])], ['text', 'Description', 'area', 4], ['proof', 'Key number (optional)'], ['proofText', 'What the number means'], ['tools', 'Tools']] },
  labs: { name: 'Labs', one: 'lab', label: x => x.title, sub: x => x.area, make: () => ({ title: '', area: '', unit: units[0] || '', goal: '', did: '', result: '', tools: '', image: '', link: '' }),
    fields: [['title', 'Name'], ['area', 'Area, such as SOC or Networking'], ['goal', 'Goal', 'area', 2], ['did', 'What you did, one line each', 'area', 5], ['result', 'Result (optional)', 'area', 2], ['tools', 'Tools'], ['image', 'Screenshot or diagram (optional)', 'image'], ['link', 'Link to the write-up (optional), such as #post-my-title'], ['unit', 'Device that slides out of the rack', 'select', units.map(u => [u, u])]] },
  companies: { name: 'Companies and testimonials', one: 'company', label: x => x.name, sub: x => (x.quote ? 'With testimonial, ' : 'No testimonial yet, ') + x.dates, make: () => ({ name: '', work: '', dates: '', text: '', quote: '', person: '', position: '', logo: '' }),
    fields: [['name', 'Company'], ['work', 'What you did for them, in a few words'], ['dates', 'Dates, as shown'], ['text', 'Description', 'area', 4], ['quote', 'Testimonial, in their own words and with their permission', 'area', 4], ['person', 'Who said it'], ['position', 'Their position'], ['logo', 'Logo (optional)', 'image']] },
  jobs: { name: 'Experience', one: 'job', label: x => x.role, sub: x => `${x.org}, ${x.dates}`, make: () => ({ role: '', org: '', dates: '', points: '' }),
    fields: [['role', 'Role'], ['org', 'Company'], ['dates', 'Dates, as shown'], ['points', 'What you did, one line each', 'area', 6]] },
  education: { name: 'Education', one: 'entry', label: x => x.title, sub: x => x.place, make: () => ({ title: '', place: '' }), fields: [['title', 'Title'], ['place', 'Place or detail']] },
  skills: { name: 'Skills', one: 'group', label: x => x.name, sub: x => x.list, make: () => ({ name: '', list: '' }), fields: [['name', 'Group'], ['list', 'Skills', 'area', 3]] },
  challenges: { name: 'CTF challenges', one: 'challenge', label: x => x.title, sub: x => x.category, make: () => ({ title: '', category: '', story: '', data: '', file: '', hint: '', hash: '' }),
    fields: [['title', 'Name'], ['category', 'Category and difficulty'], ['story', 'Story', 'area', 3], ['data', 'Text to solve (optional)', 'area', 6], ['file', 'Challenge file (optional)', 'file'], ['hint', 'Walkthrough', 'area', 4], ['hash', 'Flag', 'flag']] },
  stats: { name: 'Key numbers', one: 'number', label: x => x.number, sub: x => x.label, make: () => ({ number: '', label: '' }), fields: [['number', 'Number'], ['label', 'What it counts']] },
  profile: { name: 'Profile', single: true, fields: [['name', 'Name'], ['role', 'Role'], ['bio', 'Description the terminal shows for whoami', 'area', 9], ['leadRed', 'About, red side', 'area', 3], ['leadBlue', 'About, blue side', 'area', 3], ['seeking', 'Contact page text', 'area', 3], ['email', 'Email'], ['linkedin', 'LinkedIn address'], ['github', 'GitHub address'], ['x', 'X address'], ['cv', 'Resume', 'pdf']] }
};

/* ---------- Draft ---------- */
let base = clone(live), draft = clone(live), tab = 'posts', open = -1, asking = '', msg = '';
try { const d = localStorage.getItem('ab-draft'), b = localStorage.getItem('ab-base'); if (d) { draft = JSON.parse(d); base = b ? JSON.parse(b) : base; } } catch {}
// a draft saved before a new section existed still opens
for (const o of [base, draft]) for (const k in SCHEMA) o[k] ??= clone(live[k] ?? (SCHEMA[k].single ? {} : []));
const changed = () => JSON.stringify(draft) !== JSON.stringify(base);
const keep = () => {
  try { if (changed()) { localStorage.setItem('ab-draft', JSON.stringify(draft)); localStorage.setItem('ab-base', JSON.stringify(base)); } else { localStorage.removeItem('ab-draft'); localStorage.removeItem('ab-base'); } state(); }
  catch { say('This browser has no room left for the draft. Publish now, or download a backup.'); }
};
const state = () => { const s = $('#a-state'); if (s) s.textContent = changed() ? 'You have unpublished changes.' : 'Everything is published.'; };
const say = t => { msg = t; const m = $('#a-msg'); if (m) m.textContent = t; };

/* ---------- Drawing ---------- */
const val = (o, k) => o[k] ?? '';
const shown = v => !v ? 'No file yet' : v.startsWith('data:') ? 'New file, not published yet' : v;
const field = (o, [k, label, type = 'text', extra], i) => {
  const id = `f-${k}`, v = val(o, k), a = `id="${id}" data-k="${k}" data-i="${i}"`;
  if (type === 'check') return `<label class="check"><input type="checkbox" ${a} ${v ? 'checked' : ''}> ${label}</label>`;
  const l = `<label for="${id}">${label}</label>`;
  if (type === 'area') return `<div>${l}<textarea ${a} rows="${extra}">${esc(v)}</textarea></div>`;
  if (type === 'markdown') return `<div class="md"><div>${l}<textarea ${a} rows="18">${esc(v)}</textarea><p class="hint">## heading, **bold**, *italic*, \`code\`, [link](https://...), - list, > quote, \`\`\` for a code block</p><label class="btn line up">Add an image to the text<input type="file" accept="image/*" data-insert="${i}"></label></div><div><b>Preview</b><div class="post"><div class="body" id="md-out">${markdown(v)}</div></div></div></div>`;
  if (type === 'select') return `<div>${l}<select ${a}>${extra.map(([x, t]) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  if (type === 'flag') return `<div>${l}<input ${a} data-flag placeholder="${v ? 'A flag is set. Type a new one to replace it.' : 'kovar{your_flag}'}" autocomplete="off"><p class="hint">Only a SHA-256 fingerprint is saved, so visitors can't read the flag in the page.</p></div>`;
  if (type === 'image' || type === 'pdf' || type === 'file') {
    const pic = type === 'image' && v ? `<img src="${esc(v)}" alt="">` : '';
    return `<div class="up-row"><b>${label}</b>${pic}<span>${esc(shown(v))}</span><label class="btn line up">${v ? 'Replace' : 'Choose a file'}<input type="file" id="${id}" data-up="${type}" data-k="${k}" data-i="${i}" ${type === 'image' ? 'accept="image/*"' : type === 'pdf' ? 'accept="application/pdf"' : ''}></label>${v ? `<button class="text" type="button" data-act="unfile" data-k="${k}" data-i="${i}">Remove</button>` : ''}</div>`;
  }
  return `<div>${l}<input ${a} type="${type}" value="${esc(v)}"></div>`;
};
const draw = () => {
  const S = SCHEMA[tab], L = draft[tab];
  box.innerHTML = `<div class="a-head"><h1 tabindex="-1">Admin</h1><p id="a-state"></p><div class="row"><button class="btn line" type="button" data-act="preview">Preview the site</button><button class="btn" type="button" data-act="publish">Publish</button></div></div>
  <p class="a-msg" id="a-msg" role="status">${esc(msg)}</p>
  <div class="a-body"><div class="a-tabs" role="group" aria-label="What to edit">${Object.entries({ ...SCHEMA, publish: { name: 'Publish settings' } }).map(([k, s]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${s.name}</button>`).join('')}</div>
  <div class="a-main">${tab === 'publish' ? settings() : S.single ? `<div class="a-form">${S.fields.map(f => field(L, f, -1)).join('')}</div>` : `
    <button class="btn" type="button" data-act="add">Add a ${S.one}</button>
    <ul class="a-list">${L.map((x, i) => `<li class="${i === open ? 'open' : ''}"><div class="a-row"><button type="button" class="a-name" data-act="open" data-i="${i}" aria-expanded="${i === open}"><b>${esc(S.label(x) || 'Untitled')}</b><span>${esc(S.sub(x))}</span></button>
      <button type="button" class="text" data-act="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Move up">Up</button><button type="button" class="text" data-act="down" data-i="${i}" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move down">Down</button>
      <button type="button" class="text ${asking === tab + i ? 'sure' : ''}" data-act="del" data-i="${i}">${asking === tab + i ? 'Really delete?' : 'Delete'}</button></div>
      ${i === open ? `<div class="a-form">${S.fields.map(f => field(x, f, i)).join('')}</div>` : ''}</li>`).join('')}</ul>`}</div></div>`;
  state();
};
const target = i => +i < 0 ? draft[tab] : draft[tab][+i];

/* ---------- Files ---------- */
const read = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
const picture = async f => { // shrink photos so the site stays fast
  if (f.type === 'image/svg+xml') throw Error('SVG files are not accepted. Use a PNG, JPG or WebP picture.');
  const b = await createImageBitmap(f), k = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .84);
};
const take = async (f, kind) => {
  if (kind === 'image') return picture(f);
  if (f.size > 3e6) throw Error('That file is over 3 MB. Choose a smaller one.');
  if (kind === 'pdf' && f.type !== 'application/pdf') throw Error('Choose a PDF file.');
  return (await read(f)).replace(/^data:([^;,]*)/, (m, t) => `data:${t || 'application/octet-stream'};name=${encodeURIComponent(slug(f.name.replace(/\.[^.]*$/, '')) + (f.name.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() || ''))}`);
};

/* ---------- Editing ---------- */
box.addEventListener('input', async e => {
  const t = e.target, k = t.dataset.k; if (!k || t.type === 'file') return;
  const o = target(t.dataset.i);
  if ('flag' in t.dataset) {
    const v = t.value.trim(); if (!v) return;
    o[k] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map(b => b.toString(16).padStart(2, '0')).join('');
  } else o[k] = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'title' && tab === 'posts' && !base.posts.some(p => p.slug && p.slug === o.slug)) { let s = slug(o.title) || 'post-' + o.date; while (draft.posts.some(p => p !== o && p.slug === s)) s += '-2'; o.slug = s; }
  if (k === 'body') $('#md-out').innerHTML = markdown(o.body);
  const row = $('.a-list .open .a-name'); if (row) row.innerHTML = `<b>${esc(SCHEMA[tab].label(o) || 'Untitled')}</b><span>${esc(SCHEMA[tab].sub(o))}</span>`;
  keep();
});
box.addEventListener('change', async e => {
  const t = e.target; if (t.type !== 'file' || !t.files[0]) return;
  try {
    if (t.dataset.insert) { const d = await picture(t.files[0]), a = $('#f-body'), o = target(t.dataset.insert); const n = Date.now().toString(36); (draft._uploads ||= {})[n] = uploads[n] = d; o.body = a.value.slice(0, a.selectionEnd) + `\n\n![Describe the picture](upload:${n})\n\n` + a.value.slice(a.selectionEnd); }
    else target(t.dataset.i)[t.dataset.k] = await take(t.files[0], t.dataset.up);
    msg = ''; keep(); draw();
  } catch (x) { say(x.message || 'That file could not be read.'); }
});
box.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; open = -1; asking = msg = ''; draw(); return; }
  const i = +b.dataset.i, L = draft[tab], a = b.dataset.act; if (!a) return;
  if (a !== 'del') asking = '';
  if (a === 'add') { L.unshift(SCHEMA[tab].make()); open = 0; }
  if (a === 'open') open = open === i ? -1 : i;
  if (a === 'up' || a === 'down') { const j = i + (a === 'up' ? -1 : 1); [L[i], L[j]] = [L[j], L[i]]; if (open === i) open = j; else if (open === j) open = i; }
  if (a === 'del') { if (asking === tab + i) { L.splice(i, 1); open = -1; asking = ''; } else asking = tab + i; }
  if (a === 'unfile') target(i)[b.dataset.k] = '';
  if (a === 'preview') { keep(); if (!changed()) return say('There is nothing to preview: you have no unpublished changes.'); localStorage.setItem('ab-preview', '1'); location.hash = 'home'; location.reload(); return; }
  if (a === 'publish') { if (tab !== 'publish') { tab = 'publish'; msg = ''; draw(); $('#g-token').focus(); } else publish(); return; }
  if (a === 'backup') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 1)], { type: 'application/json' })); l.download = 'content.json'; l.click(); return; }
  if (a === 'discard') { if (asking !== 'all') { asking = 'all'; draw(); return; } draft = clone(live); base = clone(live); asking = ''; msg = 'Your unpublished changes are gone.'; }
  keep(); draw(); if (a === 'add') $('.a-form input')?.focus();
});

/* ---------- Publishing to GitHub ---------- */
let cfg = { owner: 'kovar-cmk', repo: 'colaboration', branch: 'main', folder: '' }, token = '';
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem('ab-github') || '{}') }; } catch {}
const settings = () => `<div class="a-form"><h2>Publish to GitHub</h2>
  <p>Your changes are saved to the repository that holds this website. The site updates about a minute later.</p>
  ${[['owner', 'GitHub user'], ['repo', 'Repository'], ['branch', 'Branch'], ['folder', 'Folder of the site (empty if it is at the top)']].map(([k, l]) => `<div><label for="g-${k}">${l}</label><input id="g-${k}" data-g="${k}" value="${esc(cfg[k])}" autocomplete="off" spellcheck="false"></div>`).join('')}
  <div><label for="g-token">Access token</label><input id="g-token" type="password" autocomplete="off" value="${esc(token)}"><p class="hint">On GitHub, open Settings, Developer settings, Fine-grained tokens. Allow only this repository, with Contents set to Read and write. The token is forgotten when you close the page.</p></div>
  <div class="row"><button class="btn" type="button" data-act="publish">Publish now</button><button class="btn line" type="button" data-act="backup">Download a backup</button><button class="btn line" type="button" data-act="discard">${asking === 'all' ? 'Really discard everything?' : 'Discard my changes'}</button></div></div>`;
box.addEventListener('input', e => { const g = e.target.dataset.g; if (g) { cfg[g] = e.target.value.trim(); try { localStorage.setItem('ab-github', JSON.stringify(cfg)); } catch {} } if (e.target.id === 'g-token') token = e.target.value.trim(); });
const b64 = s => { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(o); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'application/pdf': 'pdf', 'text/plain': 'txt', 'application/zip': 'zip' };
let busy = false;
const publish = async () => {
  if (busy) return;
  if (!token) { say('Paste your GitHub access token first.'); $('#g-token').focus(); return; }
  if (!changed()) return say('There is nothing to publish: you have no changes.');
  const path = p => (cfg.folder ? cfg.folder.replace(/^\/|\/$/g, '') + '/' : '') + p;
  const api = async (p, o = {}) => {
    const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/${p}`, { ...o, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!r.ok) throw Error({ 401: 'GitHub refused the token. Check that you copied all of it and that it has not expired.', 403: 'The token is not allowed to write here. Set Contents to Read and write.', 404: 'GitHub can\'t find that repository, branch or file. Check the settings, and that the token covers this repository.', 409: 'The site changed while you were publishing. Try again.', 422: 'GitHub did not accept the change. Check the branch name.' }[r.status] || `GitHub answered with error ${r.status}. Try again.`);
    return r.json();
  };
  busy = true;
  try {
    say('Checking the published site...');
    const ref = `git/ref/heads/${cfg.branch}`, head = (await api(ref)).object.sha, tree0 = (await api('git/commits/' + head)).tree.sha;
    const file = await api(`contents/${path('data/content.json')}?ref=${head}`);
    const remote = JSON.parse(unb64(file.content || (await api('git/blobs/' + file.sha)).content));
    if (JSON.stringify(remote) !== JSON.stringify(base)) throw Error('The published site has newer content than your draft. Download a backup, discard your changes, reload the page and make them again.');
    // new files are stored inside the draft; turn each into a real file
    const next = clone(draft), files = [], seen = new Map();
    const store = d => {
      if (seen.has(d)) return seen.get(d);
      const m = d.match(/^data:([^;,]*)(?:;name=([^;,]*))?;base64,(.*)$/s); if (!m) return d;
      const n = m[2] ? decodeURIComponent(m[2]) : '', stem = (n.replace(/\.[^.]*$/, '') || 'image'), ext = n.match(/\.([a-z0-9]+)$/)?.[1] || EXT[m[1]] || 'bin';
      const p = `assets/uploads/${stem}-${Date.now().toString(36)}${files.length}.${ext}`; files.push([p, m[3]]); seen.set(d, p); return p;
    };
    for (const k in SCHEMA) for (const o of SCHEMA[k].single ? [next[k]] : next[k]) for (const f in o) if (typeof o[f] === 'string') o[f] = o[f].startsWith('data:') ? store(o[f]) : k === 'posts' && f === 'body' ? o[f].replace(/\]\(upload:([a-z0-9]+)\)/g, (m, n) => draft._uploads?.[n] ? `](${store(draft._uploads[n])})` : '](#)') : o[f];
    delete next._uploads;
    const tree = [];
    for (const [p, c] of files) { say(`Uploading file ${tree.length + 1} of ${files.length}...`); tree.push({ path: path(p), mode: '100644', type: 'blob', sha: (await api('git/blobs', { method: 'POST', body: JSON.stringify({ content: c, encoding: 'base64' }) })).sha }); }
    say('Publishing...');
    tree.push({ path: path('data/content.json'), mode: '100644', type: 'blob', sha: (await api('git/blobs', { method: 'POST', body: JSON.stringify({ content: b64(JSON.stringify(next, null, 1)), encoding: 'base64' }) })).sha });
    // one commit for everything, so the site is never half updated
    const t = await api('git/trees', { method: 'POST', body: JSON.stringify({ base_tree: tree0, tree }) });
    const c = await api('git/commits', { method: 'POST', body: JSON.stringify({ message: 'Update site content', tree: t.sha, parents: [head] }) });
    await api('git/refs/heads/' + cfg.branch, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
    base = clone(next); draft = clone(next); try { localStorage.removeItem('ab-preview'); } catch {}
    msg = 'Published. Your site updates in about a minute.'; keep(); draw();
  } catch (x) { say(x instanceof TypeError ? 'GitHub could not be reached from here. This works on your own website, not in a preview.' : x.message); }
  busy = false;
};
draw();
}
