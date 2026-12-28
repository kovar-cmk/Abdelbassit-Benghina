'use strict';
/* The editor. login.js starts it after GitHub has accepted the access token.
   It edits a draft that stays in this browser, and publishes by committing
   data/content.json (and new files) to the repository. */
window.startEditor = ({ cfg, api, live, lock, forget }) => {
const { sendMail, FORM, uploads, markdown, slug, esc } = window.Shared;
const units = ['PATCH-01', 'ACC-1', 'CORE-1', 'FW-01', 'WEB-01', 'FILES-01', 'SEG-01', 'DLP-01', 'LOG-01', 'INTEL-01', 'RECON-01', 'PROBE-01', 'PHISH-01', 'UPS-01'];
const box = document.getElementById('admin-box'), $ = (s, e = box) => e.querySelector(s);
const pic = v => /^assets\//.test(v) ? '../' + v : v; // this page sits one folder below the site
const show = t => markdown(t).replace(/(<img src=")(?=assets\/)/g, '$1../');
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* ---------- What can be edited ---------- */
const SCHEMA = {
  posts: { name: 'Blog posts', one: 'post', label: x => x.title, sub: x => (x.type || 'Post') + ', ' + (x.draft ? 'draft' : 'published') + ', ' + (x.date || 'no date'), make: () => ({ title: '', slug: '', type: 'Article', date: today(), draft: true, summary: '', image: '', body: '' }),
    fields: [['title', 'Title'], ['type', 'Kind of post', 'select', [['Article', 'Article'], ['Research', 'Research'], ['Walkthrough', 'Walkthrough']]], ['date', 'Date', 'date'], ['summary', 'Summary for the blog page', 'area', 2], ['image', 'Cover picture, shown above the title (optional)', 'image'], ['body', 'Text', 'markdown'], ['draft', 'Draft: do not show it on the site (the text can still be found in your public repository)', 'check']] },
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
  form: { name: 'Contact form', single: true, fields: [['web3', 'Web3Forms access key (free, recommended)'], ['service', 'EmailJS service ID, used only without a Web3Forms key'], ['template', 'EmailJS template ID'], ['key', 'EmailJS public key']] },
  profile: { name: 'Profile', single: true, fields: [['name', 'Name'], ['role', 'Role'], ['bio', 'Description the terminal shows for whoami', 'area', 9], ['leadRed', 'About, red side', 'area', 3], ['leadBlue', 'About, blue side', 'area', 3], ['seeking', 'Contact page text', 'area', 3], ['email', 'Email'], ['linkedin', 'LinkedIn address'], ['github', 'GitHub address'], ['x', 'X address'], ['cv', 'Resume', 'pdf']] }
};

/* ---------- Draft ---------- */
let base = clone(live), draft = clone(live), tab = 'posts', open = -1, asking = '', msg = '';
try { const d = localStorage.getItem('ab-draft'), b = localStorage.getItem('ab-base'); if (d) { draft = JSON.parse(d); base = b ? JSON.parse(b) : base; } } catch {}
// a draft saved before a new section existed still opens
const complete = o => { for (const k in SCHEMA) o[k] ??= clone(live[k] ?? (k === 'form' ? FORM : SCHEMA[k].single ? {} : [])); return o; };
complete(base); complete(draft);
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
  if (type === 'markdown') return `<div class="md"><div>${l}<textarea ${a} rows="18">${esc(v)}</textarea><p class="hint">You can paste a finished article here, for example from LinkedIn or Word: headings, lists, links, quotes and tables are kept.</p><p class="hint">By hand: ## heading, **bold**, *italic*, \`code\`, [link](https://...), - list, > quote, --- line, \`\`\` for a code block. For a caption under a picture, write it in quotes after the address: ![What it shows](address "Caption")</p><label class="btn line up">Add an image to the text<input type="file" accept="image/*" data-insert="${i}"></label></div><div><b>Preview</b><div class="post"><div class="body" id="md-out">${show(v)}</div></div></div></div>`;
  if (type === 'select') return `<div>${l}<select ${a}>${extra.map(([x, t]) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  if (type === 'flag') return `<div>${l}<input ${a} data-flag placeholder="${v ? 'A flag is set. Type a new one to replace it.' : 'kovar{your_flag}'}" autocomplete="off"><p class="hint">Only a SHA-256 fingerprint is saved, so visitors can't read the flag in the page.</p></div>`;
  if (type === 'image' || type === 'pdf' || type === 'file') {
    const thumb = type === 'image' && v ? `<img src="${esc(pic(v))}" alt="">` : '';
    return `<div class="up-row"><b>${label}</b>${thumb}<span>${esc(shown(v))}</span><label class="btn line up">${v ? 'Replace' : 'Choose a file'}<input type="file" id="${id}" data-up="${type}" data-k="${k}" data-i="${i}" ${type === 'image' ? 'accept="image/*"' : type === 'pdf' ? 'accept="application/pdf"' : ''}></label>${v ? `<button class="text" type="button" data-act="unfile" data-k="${k}" data-i="${i}">Remove</button>` : ''}</div>`;
  }
  return `<div>${l}<input ${a} type="${type}" value="${esc(v)}"></div>`;
};
const draw = () => {
  const S = SCHEMA[tab], L = draft[tab];
  box.innerHTML = `<div class="a-head"><h1 tabindex="-1">Edit my site</h1><p id="a-state"></p><div class="row"><button class="btn line" type="button" data-act="preview">Preview the site</button><button class="btn" type="button" data-act="publish">Publish</button><button class="btn line" type="button" data-act="lock">Lock</button></div></div>
  <p class="a-msg" id="a-msg" role="status">${esc(msg)}</p>
  <div class="a-body"><div class="a-tabs" role="group" aria-label="What to edit">${Object.entries({ ...SCHEMA, publish: { name: 'Publish and security' } }).map(([k, s]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${s.name}</button>`).join('')}</div>
  <div class="a-main">${tab === 'publish' ? settings() : S.single ? `<div class="a-form">${S.fields.map(f => field(L, f, -1)).join('')}${tab === 'form' ? `<p class="hint">Get a free key at web3forms.com by entering your email address. This key is made to be public. Never put a password or an EmailJS private key here.</p><div class="row"><button class="btn" type="button" data-act="mail">Send me a test message</button></div>` : ''}</div>` : `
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

/* ---------- Pasting a finished article keeps its layout ---------- */
const toMarkdown = html => {
  const doc = new DOMParser().parseFromString(html, 'text/html'); let pics = 0; // parsed only, never shown
  doc.querySelectorAll('script,style,meta,title,button,svg,noscript').forEach(n => n.remove());
  if (!doc.querySelector('h1,h2,h3,h4,ul,ol,blockquote,table,img,p+p,p a,p b,p strong')) return null;
  const wrap = (t, m) => t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`) : t;
  const text = (n, plain) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return c.data.replace(/\s+/g, ' '); if (c.nodeType !== 1) return '';
    const t = c.tagName, s = c.getAttribute('style') || '', x = text(c, plain); if (t === 'BR') return '\n'; if (t === 'IMG') { pics++; return ''; }
    if (plain) return x; if (t === 'CODE') return '`' + c.textContent + '`';
    if (t === 'A') { const h = c.getAttribute('href') || ''; return /^(https?:|mailto:)/i.test(h) && x.trim() ? `[${x.trim()}](${h.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20')})` : x; }
    if (/^(B|STRONG)$/.test(t) && !/font-weight:\s*(normal|400)/.test(s) || t === 'SPAN' && /font-weight:\s*(bold|[6-9]00)/.test(s)) return x.includes('**') ? x : wrap(x, '**');
    if (/^(I|EM)$/.test(t)) return wrap(x, '*'); return x;
  }).join('');
  const BLOCK = 'H1,H2,H3,H4,H5,H6,P,UL,OL,LI,BLOCKQUOTE,PRE,TABLE,FIGURE,DIV,SECTION,ARTICLE,HR,IMG', out = []; let run = '';
  const tidy = t => t.split('\n').map(x => x.trim()).filter(Boolean).join('\n\n'), end = () => { if (run.trim()) out.push(tidy(run)); run = ''; };
  const image = n => { pics++; end(); out.push(`(Picture ${pics}: add it here${n.alt ? ', ' + n.alt.replace(/\s+/g, ' ') : ''})`); };
  const list = (n, o) => [...n.children].filter(x => x.tagName === 'LI').flatMap((li, i) => { const c = li.cloneNode(true); c.querySelectorAll('ul,ol').forEach(x => x.remove()); const t = text(c).replace(/\s+/g, ' ').trim(); return [t && (o ? `${i + 1}. ` : '- ') + t, ...[...li.querySelectorAll(':scope>ul,:scope>ol')].map(x => list(x))].filter(Boolean); }).join('\n');
  const walk = n => { for (const c of n.childNodes) {
    const t = c.tagName || '';
    if (/^H[1-6]$/.test(t)) { end(); const x = text(c, true).replace(/\s+/g, ' ').trim(); if (x) out.push((t > 'H2' ? '### ' : '## ') + x); c.querySelectorAll('img').forEach(image); }
    else if (t === 'UL' || t === 'OL') { end(); out.push(list(c, t === 'OL')); }
    else if (t === 'BLOCKQUOTE') { end(); out.push('> ' + text(c).replace(/\s+/g, ' ').trim()); }
    else if (t === 'PRE') { end(); out.push('```\n' + c.textContent.replace(/\n+$/, '') + '\n```'); }
    else if (t === 'HR') { end(); out.push('---'); }
    else if (t === 'IMG') image(c);
    else if (t === 'FIGCAPTION') { end(); const x = text(c).trim(); if (x) out.push('*' + x.replace(/\*/g, '') + '*'); }
    else if (t === 'TABLE') { end(); const r = [...c.rows].map(r => '| ' + [...r.cells].map(x => text(x).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')).join(' | ') + ' |'); if (r.length) { r.splice(1, 0, '|' + ' --- |'.repeat(c.rows[0].cells.length)); out.push(r.join('\n')); } }
    else if (c.nodeType === 1 && c.querySelector(BLOCK)) { end(); walk(c); end(); }
    else if (/^(P|DIV|SECTION|ARTICLE|LI|FIGURE)$/.test(t)) { end(); run = text(c); end(); }
    else { const h = document.createElement('i'); h.append(c.cloneNode(true)); run += text(h); }
  } };
  walk(doc.body); end(); return { md: out.filter(x => x.trim()).join('\n\n'), pics };
};
const insert = (a, t) => { a.focus(); if (!document.execCommand('insertText', false, t)) { a.setRangeText(t, a.selectionStart, a.selectionEnd, 'end'); a.dispatchEvent(new Event('input', { bubbles: true })); } };
box.addEventListener('paste', async e => {
  const a = e.target; if (a.id !== 'f-body') return;
  const html = e.clipboardData.getData('text/html'), f = [...e.clipboardData.files].find(x => x.type.startsWith('image/'));
  if (f && !e.clipboardData.getData('text/plain')) { e.preventDefault(); try { const n = Date.now().toString(36); (draft._uploads ||= {})[n] = uploads[n] = await picture(f); insert(a, `\n\n![Describe the picture](upload:${n})\n\n`); } catch (x) { say(x.message || 'That picture could not be read.'); } return; }
  const r = html && toMarkdown(html); if (!r?.md) return;
  e.preventDefault(); insert(a, r.md);
  say(r.pics ? `Pasted with its layout. ${r.pics === 1 ? 'One picture was' : r.pics + ' pictures were'} not copied. Look for "(Picture 1: add it here)" in the text and replace each note with your own file.` : 'Pasted with its layout.');
});

/* ---------- Editing ---------- */
box.addEventListener('input', async e => {
  const t = e.target, k = t.dataset.k; if (!k || t.type === 'file') return;
  const o = target(t.dataset.i);
  if ('flag' in t.dataset) {
    const v = t.value.trim(); if (!v) return;
    o[k] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map(b => b.toString(16).padStart(2, '0')).join('');
  } else o[k] = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'title' && tab === 'posts' && !base.posts.some(p => p.slug && p.slug === o.slug)) { let s = slug(o.title) || 'post-' + o.date; while (draft.posts.some(p => p !== o && p.slug === s)) s += '-2'; o.slug = s; }
  if (k === 'body') $('#md-out').innerHTML = show(o.body);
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
  if (a === 'preview') { keep(); if (!changed()) return say('There is nothing to preview: you have no unpublished changes.'); localStorage.setItem('ab-preview', '1'); window.open('../', '_blank', 'noopener'); return say('The preview is open in a new tab.'); }
  if (a === 'publish') { if (tab !== 'publish') { tab = 'publish'; msg = ''; draw(); $('.a-form [data-act=publish]').focus(); } else publish(); return; }
  if (a === 'lock') return lock();
  if (a === 'forget') { if (asking !== 'forget') { asking = 'forget'; draw(); return; } return forget(); }
  if (a === 'mail') { say('Sending a test...'); sendMail(draft.form, 'Test from my website', draft.profile.email, 'This is a test of the contact form.').then(w => say(w + ' accepted the message. Check your inbox and your spam folder.'), x => say(x.message)); return; }
  if (a === 'backup') { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 1)], { type: 'application/json' })); l.download = 'content.json'; l.click(); return; }
  if (a === 'discard') { if (asking !== 'all') { asking = 'all'; draw(); return; } draft = complete(clone(live)); base = complete(clone(live)); asking = ''; msg = 'Your unpublished changes are gone.'; }
  keep(); draw(); if (a === 'add') $('.a-form input')?.focus();
});

/* ---------- Publishing to GitHub ---------- */
const settings = () => `<div class="a-form"><h2>Publish</h2>
  <p>Changes go to <b>${esc(cfg.owner)}/${esc(cfg.repo)}</b>, branch ${esc(cfg.branch)}. The site updates about a minute later.</p>
  <div class="row"><button class="btn" type="button" data-act="publish">Publish now</button><button class="btn line" type="button" data-act="backup">Download a backup</button><button class="btn line" type="button" data-act="discard">${asking === 'all' ? 'Really discard everything?' : 'Discard my changes'}</button></div>
  <h2>Security</h2>
  <p>The editor locks after 15 minutes without activity, and when you close or reload the page. Unpublished changes stay in this browser.</p>
  <p>To change your password or your token, or if someone else uses this computer, remove the sign-in from this browser. You then set it up again with a token.</p>
  <div class="row"><button class="btn line" type="button" data-act="forget">${asking === 'forget' ? 'Really remove it?' : 'Remove the sign-in from this browser'}</button></div></div>`;
const b64 = s => { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(o); };
const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'application/pdf': 'pdf', 'text/plain': 'txt', 'application/zip': 'zip' };
let busy = false;
const publish = async () => {
  if (busy) return;
  if (!changed()) return say('There is nothing to publish: you have no changes.');
  const path = p => (cfg.folder ? cfg.folder.replace(/^\/|\/$/g, '') + '/' : '') + p;
  busy = true;
  try {
    say('Checking the published site...');
    const ref = `git/ref/heads/${cfg.branch}`, head = (await api(ref)).object.sha, tree0 = (await api('git/commits/' + head)).tree.sha;
    const file = await api(`contents/${path('data/content.json')}?ref=${head}`);
    const remote = complete(JSON.parse(window.unb64(file.content || (await api('git/blobs/' + file.sha)).content)));
    if (JSON.stringify(remote) !== JSON.stringify(base)) throw Error('The published site has newer content than your draft. Download a backup, discard your changes, sign in again and redo them.');
    // new files are stored inside the draft; turn each into a real file
    const next = clone(draft), files = [], seen = new Map();
    const store = d => {
      if (seen.has(d)) return seen.get(d);
      const m = d.match(/^data:([^;,]*)(?:;name=([^;,]*))?;base64,(.*)$/s); if (!m) return d;
      const n = m[2] ? decodeURIComponent(m[2]) : '', stem = (n.replace(/\.[^.]*$/, '') || 'image'), ext = n.match(/\.([a-z0-9]+)$/)?.[1] || EXT[m[1]] || 'bin';
      const p = `assets/uploads/${stem}-${Date.now().toString(36)}${files.length}.${ext}`; files.push([p, m[3]]); seen.set(d, p); return p;
    };
    for (const k in SCHEMA) for (const o of SCHEMA[k].single ? [next[k]] : next[k]) for (const f in o) if (typeof o[f] === 'string') o[f] = o[f].startsWith('data:') ? store(o[f]) : k === 'posts' && f === 'body' ? o[f].replace(/\]\(upload:([a-z0-9]+)/g, (m, n) => draft._uploads?.[n] ? `](${store(draft._uploads[n])}` : '](#') : o[f];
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
  } catch (x) { say(x instanceof TypeError ? 'GitHub could not be reached from here.' : x.message); }
  busy = false;
};
draw();
};
