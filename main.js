'use strict';
/* All text comes from data/content.json, which the admin panel (#admin) edits. */
(async () => {
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// only links that can't run code
const uploads = {}; // images added to a draft, not yet published
const url = u => /^upload:/.test(u) ? uploads[u.slice(7)] || '' : /^(https?:|mailto:|#|assets\/|data:image\/|data:application\/pdf)/i.test(String(u || '').trim()) ? esc(String(u).trim()) : '';
const reveal = el => { if (matchMedia('(max-width:860px)').matches) el.scrollIntoView(); };
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const day = d => { const t = new Date(d + 'T12:00'); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
const root = document.documentElement;

/* ---------- Content, or the unpublished draft while you preview it ---------- */
let C, live;
try { live = await (await fetch('data/content.json', { cache: 'no-cache' })).json(); }
catch {
  // opened by double-click: browsers block reading files, so use the copy in content.js
  await new Promise(ok => { const s = document.createElement('script'); s.src = 'data/content.js'; s.onload = s.onerror = ok; document.body.append(s); });
  live = window.CONTENT;
}
if (!live) { const n = $('#note'); n.hidden = false; n.textContent = 'The content could not be loaded. Check that the data folder is next to index.html.'; return; }
C = live;
try {
  const d = localStorage.getItem('ab-preview') && localStorage.getItem('ab-draft');
  if (d) {
    C = JSON.parse(d); const n = $('#note'); n.hidden = false; n.innerHTML = 'You are previewing unpublished changes. Only you can see them. <button type="button">Stop preview</button>';
    $('button', n).onclick = () => { localStorage.removeItem('ab-preview'); location.reload(); };
  }
} catch {}
Object.assign(uploads, C._uploads);
const P = C.profile;
$$('[data-t]').forEach(e => e.textContent = P[e.dataset.t] || '');

/* ---------- Small Markdown reader for posts ---------- */
const inline = s => esc(s).split(/(`[^`]+`)/).map(p => p[0] === '`' && p.length > 2 ? `<code>${p.slice(1, -1)}</code>` : p
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => url(u) ? `<img src="${url(u).replace(/&amp;amp;/g, '&amp;')}" alt="${a}" loading="lazy">` : a)
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => url(u) ? `<a href="${url(u).replace(/&amp;amp;/g, '&amp;')}">${a}</a>` : a)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')).join('');
const markdown = src => {
  const out = []; let m;
  const L = String(src || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < L.length;) {
    if (/^```/.test(L[i])) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre tabindex="0"><code>${esc(b.join('\n'))}</code></pre>`); continue; }
    if (!L[i].trim()) { i++; continue; }
    if (m = L[i].match(/^(#{1,3})\s+(.*)/)) { const h = m[1].length > 2 ? 3 : 2; out.push(`<h${h}>${inline(m[2])}</h${h}>`); i++; continue; }
    const block = (re, tag, wrap) => { const b = []; while (i < L.length && re.test(L[i])) b.push(L[i++].replace(re, '')); out.push(wrap ? `<${tag}>${b.map(x => `<li>${inline(x)}</li>`).join('')}</${tag}>` : `<${tag}>${inline(b.join(' '))}</${tag}>`); };
    if (/^[-*]\s+/.test(L[i])) { block(/^[-*]\s+/, 'ul', 1); continue; }
    if (/^\d+\.\s+/.test(L[i])) { block(/^\d+\.\s+/, 'ol', 1); continue; }
    if (/^>\s?/.test(L[i])) { block(/^>\s?/, 'blockquote'); continue; }
    const b = []; while (i < L.length && L[i].trim() && !/^(```|#{1,3}\s|[-*]\s|\d+\.\s|>)/.test(L[i])) b.push(L[i++]);
    if (!b.length) b.push(L[i++]);
    out.push(`<p>${inline(b.join(' '))}</p>`);
  }
  return out.join('');
};

/* ---------- Pages ---------- */
const side = () => root.dataset.side, at = () => root.dataset.at;
const press = (group, i) => [...group.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
$('#stats').innerHTML = C.stats.map(s => `<li><b>${esc(s.number)}</b>${esc(s.label)}</li>`).join('');

let cert = 0;
const certList = $('#cert-list');
certList.innerHTML = C.certs.map(c => `<button type="button"><b>${esc(c.title)}</b><span>${esc(c.issuer)}, ${esc(c.date)}</span></button>`).join('');
const showCert = i => {
  const c = C.certs[cert = i]; if (!c) return; press(certList, i);
  $('#cert').innerHTML = (url(c.image) ? `<button class="paper" type="button" aria-label="Enlarge this certificate"><img src="${url(c.image)}" alt="Certificate: ${esc(c.title)}, ${esc(c.issuer)}"></button>` : '') +
    `<h2>${esc(c.title)}</h2><p>${esc(c.detail)}</p>` + (url(c.pdf) ? `<p><a class="btn line" href="${url(c.pdf)}" download>Download the PDF</a></p>` : '');
};
showCert(0);
certList.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { showCert([...certList.children].indexOf(b)); reveal($('#cert')); } });
$$('#cert, #done').forEach(x => x.addEventListener('click', e => { if (e.target.closest('.paper')) { const z = $('#zoom'), i = $('.paper img', x); $('img', z).src = i.src; $('img', z).alt = i.alt; z.showModal(); } }));
$('#zoom').addEventListener('click', e => e.currentTarget.close());

const proj = { red: 0, blue: 0 }, projList = $('#project-list');
const showProject = i => {
  const list = C.projects.filter(p => p.side === side()), p = list[proj[side()] = Math.min(i, list.length - 1)];
  projList.innerHTML = list.map((x, k) => `<button type="button" aria-pressed="${x === p}">${esc(x.title)}</button>`).join('');
  $('#project').innerHTML = p ? `<h1 tabindex="-1">${esc(p.title)}</h1><p>${esc(p.text)}</p>${p.proof ? `<p class="proof"><b>${esc(p.proof)}</b> ${esc(p.proofText)}</p>` : ''}<p class="kit">${esc(p.tools)}</p>` : '<h1 tabindex="-1">Projects</h1><p>Nothing here yet.</p>';
  if (p && at() === 'projects') Rack.focus(Rack.has(p.unit) ? p.unit : 'end', .85);
};
projList.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = [...projList.children].indexOf(b); showProject(i); projList.children[i].focus({ preventScroll: true }); if (matchMedia('(max-width:860px)').matches) scrollTo(0, 0); });

const LABS = { red: [['attack', 'Attack lab', 'FW-01'], ['ctf', 'CTF', 'labs']], blue: [['network', 'Network lab', 'CORE-1'], ['soc', 'SOC lab', 'labs']] };
const lab = { red: 0, blue: 0 }, labList = $('#lab-list');
const showLab = i => {
  const l = LABS[side()]; lab[side()] = i;
  labList.innerHTML = l.map((x, k) => `<button type="button" aria-pressed="${k === i}">${x[1]}</button>`).join('');
  $$('[data-lab]').forEach(x => x.hidden = x.dataset.lab !== l[i][0]);
  if (at() === 'play') Rack.focus(l[i][2], .34);
};
labList.addEventListener('click', e => { const b = e.target.closest('button'); if (b) location.hash = LABS[side()][[...labList.children].indexOf(b)][0]; });

/* ---------- Labs I have done ---------- */
let done = 0; const LABS_DONE = C.labs || [], doneList = $('#done-list');
doneList.innerHTML = LABS_DONE.map(l => `<button type="button"><b>${esc(l.title)}</b><span>${esc(l.area)}</span></button>`).join('');
const lines = t => String(t || '').split('\n').filter(x => x.trim());
const showDone = i => {
  const l = LABS_DONE[done = i]; if (!l) { $('#done').innerHTML = '<p>Nothing here yet.</p>'; return; }
  press(doneList, i);
  $('#done').innerHTML = `<h2>${esc(l.title)}</h2>` + (url(l.image) ? `<button class="paper" type="button" aria-label="Enlarge the picture"><img src="${url(l.image)}" alt="Screenshot of the lab: ${esc(l.title)}"></button>` : '') +
    `<dl><div><dt>Goal</dt><dd>${esc(l.goal)}</dd></div><div><dt>What I did</dt><dd><ul>${lines(l.did).map(x => `<li>${esc(x)}</li>`).join('')}</ul></dd></div>` +
    (l.result ? `<div><dt>Result</dt><dd>${esc(l.result)}</dd></div>` : '') + `<div><dt>Tools</dt><dd>${esc(l.tools)}</dd></div></dl>` + (url(l.link) ? `<p><a class="btn line" href="${url(l.link)}">Read the write-up</a></p>` : '');
  if (at() === 'labs') Rack.focus(Rack.has(l.unit) ? l.unit : 'end', .5);
};
doneList.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { showDone([...doneList.children].indexOf(b)); reveal($('#done')); } });

/* ---------- Companies. A quote appears only when one has been added in the admin panel. ---------- */
$('#company-list').innerHTML = (C.companies || []).map(c => `<article class="${c.quote ? 'has-quote' : ''}"><div>${url(c.logo) ? `<img src="${url(c.logo)}" alt="">` : ''}<h2>${esc(c.name)}</h2><p class="when">${esc(c.dates)}</p></div>
  <div><h3>${esc(c.work)}</h3><p>${esc(c.text)}</p>${c.quote ? `<blockquote><p>${esc(c.quote)}</p><footer>${esc(c.person)}${c.position ? `, ${esc(c.position)}` : ''}</footer></blockquote>` : ''}</div></article>`).join('') || '<p>Nothing here yet.</p>';

/* ---------- Blog ---------- */
const TYPES = ['Article', 'Research', 'Walkthrough'], PLURAL = { Article: 'Articles', Research: 'Research', Walkthrough: 'Walkthroughs' };
const posts = C.posts.filter(p => !p.draft || C !== live).sort((a, b) => String(b.date).localeCompare(String(a.date)));
let kind = '';
const minutes = t => Math.max(1, Math.round(String(t || '').split(/\s+/).length / 200));
const showBlog = id => {
  const p = id && posts.find(x => (x.slug || slug(x.title)) === id), L = posts.filter(x => !kind || x.type === kind);
  $('#blog-box').innerHTML = p ? `<article class="post"><a href="#blog">All posts</a><h1 tabindex="-1">${esc(p.title)}</h1><p class="meta">${esc(p.type)}, ${day(p.date)}, ${minutes(p.body)} min read</p><div class="body">${url(p.image) ? `<img src="${url(p.image)}" alt="">` : ''}${markdown(p.body)}</div></article>`
    : `<div class="top"><h1 tabindex="-1">Blog</h1><p>Articles, research and walkthroughs from my work in networks and security.</p></div>
      <div class="tabs" role="group" aria-label="Filter posts">${['', ...TYPES].map(t => `<button type="button" data-kind="${t}" aria-pressed="${t === kind}">${t ? PLURAL[t] : 'All'}</button>`).join('')}</div>` +
      (L.length ? `<div class="posts">${L.map(x => `<a href="#post-${esc(x.slug || slug(x.title))}"><span>${esc(x.type)}<br>${day(x.date)}</span><b>${esc(x.title)}</b><p>${esc(x.summary)}</p></a>`).join('')}</div>`
      : `<div class="empty"><p>${kind ? `No ${PLURAL[kind].toLowerCase()} yet.` : 'The first posts are on their way.'}</p></div>`);
  return p;
};
$('#blog-box').addEventListener('click', e => { const b = e.target.closest('[data-kind]'); if (b) { kind = b.dataset.kind; showBlog(); $(`#blog-box [data-kind="${kind}"]`).focus(); } });
$('#cv').innerHTML = url(P.cv) ? `<a class="btn" href="${url(P.cv)}" download>Download as PDF</a>` : '';
$('#jobs').innerHTML = C.jobs.map(j => `<article class="job"><h2>${esc(j.role)}</h2><p>${esc(j.org)}</p><p class="when">${esc(j.dates)}</p><ul>${String(j.points || '').split('\n').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`).join('');
$('#side').innerHTML = `<div class="box"><h2>Skills</h2><dl>${C.skills.map(s => `<div><dt>${esc(s.name)}</dt><dd>${esc(s.list)}</dd></div>`).join('')}</dl></div><div class="box"><h2>Education and training</h2><dl>${C.education.map(s => `<div><dt>${esc(s.title)}</dt><dd>${esc(s.place)}</dd></div>`).join('')}</dl></div>`;
$('#mail').href = 'mailto:' + P.email; $('#mail').textContent = P.email;
$('#links').innerHTML = [['LinkedIn', P.linkedin], ['GitHub', P.github], ['X', P.x]].filter(l => url(l[1])).map(l => `<li><a href="${url(l[1])}">${l[0]}</a></li>`).join('');

/* ---------- Red or blue ---------- */
const sweep = $('.sweep');
const setSide = (s, animate = true) => {
  const swap = () => { root.dataset.side = s; showProject(proj[s]); showLab(lab[s]); if (at() === 'play' && ALIAS[location.hash.slice(1)]) history.replaceState(null, '', '#play'); };
  if (s !== side() && animate) { sweep.classList.remove('go'); void sweep.offsetWidth; sweep.classList.add('go'); setTimeout(swap, 330); } else swap();
  Rack.side(s === 'red', animate);
  $$('[data-other]').forEach(e => e.textContent = `Take the ${s === 'red' ? 'blue' : 'red'} pill`);
  try { sessionStorage.setItem('ab-side', s); } catch {}
};
$$('[data-swap]').forEach(b => b.addEventListener('click', () => setSide(side() === 'red' ? 'blue' : 'red')));
const home = $('.home');
home.addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  setSide(b.dataset.pick, false); home.classList.add('to-' + b.dataset.pick);
  setTimeout(() => { if (location.hash === '#about') route(); location.hash = 'about'; }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 480);
});

/* ---------- Router: every menu item is its own page ---------- */
const ALIAS = { attack: ['red', 0], ctf: ['red', 1], network: ['blue', 0], soc: ['blue', 1] };
const SHOT = { about: ['hero'], certifications: ['labs', .3], blog: ['end', .3], resume: ['labs', .3], companies: ['end', .2], contact: ['hero'], admin: ['labs', .14] };
let first = true;
const route = () => {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', al = ALIAS[h], post = h.startsWith('post-');
  let v = al ? 'play' : post ? 'blog' : h; if (!$(`[data-view="${v}"]`)) v = 'home';
  if (al) { lab[al[0]] = al[1]; if (al[0] !== side()) setSide(al[0], false); }
  const same = at() === v; root.dataset.at = v; home.classList.remove('to-red', 'to-blue');
  $$('.view').forEach(x => x.hidden = x.dataset.view !== v);
  $$('nav a').forEach(l => { const on = l.hash === '#' + v; on ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'); if (on) l.parentNode.scrollTo({ left: l.offsetLeft - 90 }); });
  let title = v[0].toUpperCase() + v.slice(1);
  if (v === 'blog') title = showBlog(post && h.slice(5))?.title || 'Blog';
  if (v === 'projects') showProject(proj[side()]);
  if (v === 'play') showLab(lab[side()]);
  if (v === 'labs') showDone(done);
  if (v === 'admin') openAdmin();
  dock(v);
  if (SHOT[v]) Rack.focus(...SHOT[v]);
  Rack.pause(v === 'home');
  document.title = v === 'home' ? `${P.name}, ${P.role.toLowerCase().replace('soc', 'SOC')}` : `${title}, ${P.name}`;
  if (!(same && v === 'play')) scrollTo(0, 0);
  if (!first && !same && !term.contains(document.activeElement)) { const t = $$(`[data-view="${v}"] h1`).find(x => x.offsetParent); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
  first = false;
};
const openAdmin = () => {
  if ($('#admin-js')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'admin.css'; document.head.append(l);
  window.Portfolio = { sendMail, form: FORM, live, uploads, markdown, slug, esc, units: Rack.names || [] };
  const s = document.createElement('script'); s.id = 'admin-js'; s.src = 'admin.js'; document.body.append(s);
};

/* ---------- Red: get past my SOC ---------- */
const MOVES = [
  { name: 'Map', at: 'FW-01', t: 'First, learn what the target has online.', opts: [
    { t: 'Scan every port in one minute', n: 45, log: 'Snort      TCP portscan, 65,535 ports from one source', why: 'Fast scans are the easiest thing to detect.' },
    { t: 'Read public DNS and certificate records', n: 5, log: '(no event)', why: 'You never touched the target, so there was nothing to log.' }] },
  { name: 'Break in', at: 'WEB-01', t: 'The web server has an image loader that accepts any address.', opts: [
    { t: 'Test it by hand, one request at a time', n: 10, log: 'WAF        2 unusual requests, below threshold', why: 'Two odd requests look like a broken link.' },
    { t: 'Run an automated scanner at full speed', n: 40, log: 'WAF        3,900 requests blocked in 2 minutes', why: 'The firewall saw the same tool signature 3,900 times.' }] },
  { name: 'Dig in', at: 'WEB-01', t: 'The loader will fetch internal addresses for you. That is SSRF.', opts: [
    { t: 'Make it try every internal address', n: 45, log: 'NetFlow    WEB-01 contacted 254 hosts in 40 s', why: 'Web servers have a few regular contacts. 254 new ones is an alarm.' },
    { t: 'Ask for the one settings page you need', n: 20, log: 'Proxy      WEB-01 requested an internal settings page', why: 'It worked, but a good analyst has a rule for this.' }] },
  { name: 'Move', at: 'FILES-01', t: 'You found a password for a service account.', opts: [
    { t: 'Try it once, during working hours', n: 15, log: 'Windows    4624 logon, svc-web on FILES-01', why: 'One normal logon among thousands. The new source is the only clue.' },
    { t: 'Try it on all 40 servers', n: 50, log: 'Windows    4625 failed logon x 39 in 12 s', why: 'Thirty-nine failures in a row is a textbook alert.' }] },
  { name: 'Prove it', at: 'FILES-01', t: 'You can read the customer files.', opts: [
    { t: 'Copy everything tonight', n: 45, log: 'NetFlow    38 GB outbound at 03:10', why: 'You also broke the rules of engagement. Proof never needs all the data.' },
    { t: 'Take a screenshot, stop and write the report', n: 5, log: '(no event)', why: 'Enough to prove the risk and touch nothing. That is responsible disclosure.' }] }
];
const heist = $('#heist'); let step = 0, noise = 0, picked = null, logs = [];
const drawHeist = () => {
  const m = MOVES[step], caught = noise >= 100, end = picked && (caught || step === MOVES.length - 1);
  heist.innerHTML = `<div class="meter"><span>Alert level</span><i style="--v:${Math.min(noise, 100) / 100}"></i><output>${Math.min(noise, 100)}%</output></div>
  <ol class="path">${MOVES.map((x, i) => `<li class="${i < step || (picked && i === step) ? 'done' : i === step ? 'now' : ''}">${x.name}</li>`).join('')}</ol>
  <div class="play"><h3 tabindex="-1">${m.t}</h3>
  <div class="opts">${m.opts.map((o, i) => `<button type="button" data-o="${i}" ${picked ? 'disabled' : ''} class="${picked === o ? 'yes' : ''}">${o.t}</button>`).join('')}</div>
  <pre tabindex="0">What my SOC sees\n${logs.length ? esc(logs.join('\n')) : '(nothing yet)'}</pre>
  ${picked ? `<div class="why" role="status"><b>${caught ? 'Caught. Your session is cut and the server is isolated.' : `+${picked.n}% noise`}</b>${picked.why}${end && !caught ? ` You got through at ${noise}%.` : ''}</div>` : ''}
  ${picked ? `<button type="button" class="btn" data-go>${end ? (caught ? 'Try again' : 'Play again') : 'Next move'}</button>` : ''}</div>`;
};
heist.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.o) { picked = MOVES[step].opts[b.dataset.o]; noise += picked.n; logs.push(picked.log); drawHeist(); $('[data-go]', heist).focus({ preventScroll: true }); return; }
  if (noise >= 100 || step === MOVES.length - 1) { step = noise = 0; logs = []; } else step++;
  picked = null; drawHeist(); Rack.focus(MOVES[step].at, 0.34); $('h3', heist).focus({ preventScroll: true });
});
drawHeist();

/* ---------- Networks: find the fault ---------- */
const ICON = {
  pc: 'M2 1h12v8H2zM6 9h4v2H6zM4 11h8v1H4z',
  sw: 'M0 3h16v6H0z',
  srv: 'M3 0h10v12H3z'
};
const HOLES = {
  pc: '<path d="M3 2h10v6H3z"/>',
  sw: '<path d="M2 5h1v2H2zM4 5h1v2H4zM6 5h1v2H6zM8 5h1v2H8zM10 5h1v2h-1zM13 5h1v2h-1z"/>',
  srv: '<path d="M4 2h6v1H4zM4 5h6v1H4zM4 8h6v1H4zM11 2h1v1h-1zM11 5h1v1h-1zM11 8h1v1h-1z"/>'
};
const DEVICES = [
  { id: 'PC-20', icon: 'pc', out: `C:\\> ipconfig
   IPv4 Address. . . . . : 10.0.20.31
   Subnet Mask . . . . . : 255.255.255.0
   Default Gateway . . . : 10.0.20.1

C:\\> ping 10.0.20.1
Reply from 10.0.20.31: Destination host unreachable.` },
  { id: 'ACC-1', rack: 'ACC-1', icon: 'sw', out: `ACC-1# show vlan brief
VLAN Name      Status    Ports
20   USERS     active    Gi1/0/1-24

ACC-1# show interfaces trunk
Port       Mode   Encapsulation  Status     Native vlan
Gi1/0/48   on     802.1q         trunking   1

Port       Vlans allowed on trunk
Gi1/0/48   10,20,30` },
  { id: 'CORE-1', rack: 'CORE-1', icon: 'sw', out: `CORE-1# show ip interface brief
Interface   IP Address    Interface Status
Vlan20      10.0.20.1     protocol-down/link-down/admin-up
Vlan100     10.0.100.1    protocol-up/link-up/admin-up

CORE-1# show interface trunk
Port        Native Vlan   Status
Eth1/1      1             trunking

Port        Vlans Allowed on Trunk
Eth1/1      10,30` },
  { id: 'FILES-01', rack: 'FILES-01', icon: 'srv', out: `$ ip -br addr show eth0
eth0   UP   10.0.100.10/24

$ ping -c 2 10.0.100.1
2 packets transmitted, 2 received, 0% packet loss

$ systemctl is-active smbd
active` }
];
const FIXED = `CORE-1(config)# interface ethernet 1/1
CORE-1(config-if)# switchport trunk allowed vlan add 20

C:\\> ping 10.0.100.10
Reply from 10.0.100.10: bytes=32 time<1ms TTL=63
Reply from 10.0.100.10: bytes=32 time<1ms TTL=63`;
const FIXES = [
  { t: 'PC-20: change the default gateway', no: 'The gateway, 10.0.20.1, is right. PC-20 can\'t reach it even inside its own subnet, so look at layer 2.' },
  { t: 'ACC-1: move the user\'s port to VLAN 20', no: 'Ports 1 to 24 are already in VLAN 20, and this side of the trunk carries it.' },
  { t: 'CORE-1: allow VLAN 20 on the trunk', ok: true },
  { t: 'FILES-01: restart file sharing', no: 'The service is active and the server reaches its own gateway. The fault is closer to the user.' }
];
const topo = $('.topo'), con = $('#console'), fixes = $('#fault .opts'), fixOut = $('#fix-out');
topo.innerHTML = DEVICES.map((d, i) => `<button type="button" aria-pressed="${!i}"><svg viewBox="0 0 16 12" aria-hidden="true"><path d="${ICON[d.icon]}"/>${HOLES[d.icon]}</svg>${d.id}</button>`).join('');
fixes.innerHTML = FIXES.map(f => `<button type="button">${f.t}</button>`).join('');
con.textContent = DEVICES[0].out;
[...topo.children].forEach((b, i) => b.addEventListener('click', () => { press(topo, i); con.textContent = DEVICES[i].out; if (Rack.has(DEVICES[i].rack)) Rack.focus(DEVICES[i].rack, 0.34); }));
[...fixes.children].forEach((b, i) => b.addEventListener('click', () => {
  if (!FIXES[i].ok) { b.className = 'no'; fixOut.textContent = FIXES[i].no; return; }
  b.className = 'yes';
  [...fixes.children].forEach(x => x.disabled = true);
  topo.classList.add('up'); Rack.focus('CORE-1', 0.34);
  press(topo, 2);
  con.textContent = FIXED;
  fixOut.textContent = 'Link restored. The core trunk allowed only VLANs 10 and 30, so VLAN 20 had no path to its gateway and its interface went down. The word "add" matters: without it, the command replaces the whole list and cuts off the other VLANs.';
}));

/* ---------- SOC: triage ---------- */
const ALERTS = [
  { t: 'Many failed logons, then a success', src: 'Windows Security, 02:14', bad: true,
    log: `EventID 4625  count=214  window=3m
  account   svc-backup
  source    203.0.113.44
EventID 4624  LogonType=10
  account   svc-backup
  source    203.0.113.44`,
    why: 'The same outside address failed 214 times and then opened a remote desktop session as a service account. The password was guessed. Disable the account, isolate the host and block the source. ATT&CK T1110 and T1078.003.' },
  { t: 'Port scan across the server VLAN', src: 'Snort, 03:00', bad: false,
    log: `alert     TCP portscan
  source    10.0.5.20
  targets   10.0.100.0/24
asset     10.0.5.20 = vuln-scanner-01
change    CHG-1182, approved
          weekly scan, 03:00 to 04:30`,
    why: 'It is our own vulnerability scanner, running inside its approved window. Close it, and tune the rule to ignore this source during that window.' },
  { t: 'Strange DNS from one workstation', src: 'DNS logs, 03:22', bad: true,
    log: `host      WS-117
queries   4,100 TXT in 20m
domain    one parent, first seen today
sample    mzxw6ytboi4dcmrtgq2tmnzyhe.
          a91.updates.example
entropy   high in every label`,
    why: 'Thousands of long random-looking names under one new domain is data leaving through DNS. Isolate WS-117, sinkhole the domain and find the process that sends the queries. ATT&CK T1048 and T1071.004.' },
  { t: 'Login from two countries in 6 minutes', src: 'Identity provider, 08:41', bad: false,
    log: `user      n.haddad
08:35     Algiers, WS-042, MFA ok
08:41     Paris,   WS-042, MFA ok
Paris IP  198.51.100.7
asset     198.51.100.7 = company VPN exit`,
    why: 'Same laptop, MFA passed both times, and the Paris address is the company\'s own VPN exit. The user connected to the VPN. Close it, and add the exit address to the known locations.' },
  { t: 'Word started PowerShell', src: 'EDR, 09:07', bad: true,
    log: `parent    WINWORD.EXE
          invoice_0932.docm
child     powershell.exe -nop -w hidden
          -enc SQBFAFgAIAAoAE4AZQB3...
network   tcp/443 to 203.0.113.80`,
    why: 'A macro document launched a hidden, encoded PowerShell command that called an outside server. Isolate the host, pull the email from every mailbox and look for other people who opened it. ATT&CK T1566.001 and T1059.001.' }
];
const triage = $('#triage'), queue = $('.queue', triage), kase = $('#case'), calls = [];
let cur = 0;
const drawAlert = () => {
  const a = ALERTS[cur], c = calls[cur], done = calls.filter(x => x !== undefined).length;
  queue.innerHTML = ALERTS.map((x, i) => `<button type="button" aria-pressed="${i === cur}"><b>${x.t}</b><span>${calls[i] === undefined ? x.src : calls[i] === x.bad ? 'Right call' : 'Wrong call'}</span></button>`).join('');
  const cls = v => c !== undefined && a.bad === v ? 'class="yes"' : '';
  const off = c === undefined ? '' : 'disabled';
  let after = '';
  if (c !== undefined) {
    const right = ALERTS.filter((x, i) => calls[i] === x.bad).length;
    after = `<div class="why"><b>${c === a.bad ? 'Right call.' : a.bad ? 'This one was an attack.' : 'This one was harmless.'}</b>${esc(a.why)}</div>` +
      (done < ALERTS.length ? '<p><button type="button" class="btn" data-next>Next alert</button></p>'
        : `<p><b>Shift over: ${right} of ${ALERTS.length} right.</b> <button type="button" class="btn line" data-again>Start again</button></p>`);
  }
  kase.innerHTML = `<h3>${a.t}</h3><pre tabindex="0">${esc(a.log)}</pre><div class="answer"><button type="button" data-v="1" ${cls(true)} ${off}>Escalate</button><button type="button" data-v="0" ${cls(false)} ${off}>Close as harmless</button></div>${after}`;
};
queue.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  cur = [...queue.children].indexOf(b); drawAlert(); queue.children[cur].focus({ preventScroll: true }); reveal(kase);
});
kase.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { calls[cur] = b.dataset.v === '1'; drawAlert(); $('.why ~ p button', kase)?.focus({ preventScroll: true }); return; }
  if ('next' in b.dataset) { do cur = (cur + 1) % ALERTS.length; while (calls[cur] !== undefined); }
  if ('again' in b.dataset) { calls.length = 0; cur = 0; }
  drawAlert(); $('.answer button', kase).focus({ preventScroll: true });
});
drawAlert();

/* ---------- CTF ---------- */
const CHALLENGES = C.challenges;
const KEY = 'ab-flags';
let solved = [];
try { solved = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
if (!Array.isArray(solved)) solved = [];
const list = $('#flags .queue'), chal = $('#chal');
let ci = 0;
const drawList = () => {
  list.innerHTML = CHALLENGES.map((c, i) => `<button type="button" aria-pressed="${i === ci}"><b>${esc(c.title)}</b><span>${solved.includes(c.hash) ? 'Solved' : esc(c.category)}</span></button>`).join('');
};
const drawChal = () => {
  const c = CHALLENGES[ci], ok = solved.includes(c.hash);
  chal.innerHTML = `<h3>${esc(c.title)}</h3><p>${esc(c.story)}</p>` +
    (c.data ? `<pre tabindex="0">${esc(c.data)}</pre>` : '') + (c.file ? `<p><a href="${url(c.file)}" download>Download the file</a></p>` : '') +
    `<form class="flag"><label for="flag-in">Flag</label><input id="flag-in" placeholder="kovar{...}" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="btn">Submit flag</button></form>
    <p class="verdict" role="status">${ok ? 'You have solved this one.' : ''}</p>
    <details><summary>Show the walkthrough</summary><p>${esc(c.hint)}</p></details>`;
};
list.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  ci = [...list.children].indexOf(b); drawList(); drawChal(); list.children[ci].focus({ preventScroll: true }); reveal(chal);
});
chal.addEventListener('submit', async e => {
  e.preventDefault();
  const c = CHALLENGES[ci], out = $('.verdict', chal);
  if (!window.crypto?.subtle) { out.textContent = 'Flags can only be checked over HTTPS. Open the published site to submit.'; return; }
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode($('#flag-in').value.trim()));
  const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (hex !== c.hash) { out.textContent = 'Not this one. Check the format: kovar{some_words}'; return; }
  if (!solved.includes(c.hash)) solved.push(c.hash);
  try { localStorage.setItem(KEY, JSON.stringify(solved)); } catch {}
  drawList();
  const left = CHALLENGES.filter(x => !solved.includes(x.hash)).length;
  out.textContent = left ? `Correct. ${left} to go.` : 'Correct, and that was the last one. Tell me how you did it: my contact details are below.';
});
if (CHALLENGES.length) { drawList(); drawChal(); }

/* ---------- Contact ---------- */
const MAIL = C.profile.email;
const copy = $('#copy');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(MAIL); copy.textContent = 'Copied'; }
  catch { copy.textContent = 'Select it to copy'; }
  setTimeout(() => copy.textContent = 'Copy', 2500);
});
const form = $('#form'), sent = $('#sent');
// PASTE YOUR FREE WEB3FORMS KEY between the quotes after web3 (get it at web3forms.com). It is made to be public.
// A key saved in the admin panel, under Contact form, is used first.
// Without a key, the older EmailJS codes are used.
const FORM = { web3: '', service: 'service_nm7kw5h', template: 'template_gm9t8qj', key: '52432ba6-e721-43bd-a6a3-572a0f8b62ce' };
const sendMail = async (f, name, email, message) => {
  const web3 = (f.web3 || FORM.web3).trim(), who = web3 ? 'Web3Forms' : 'EmailJS';
  let r;
  try {
    r = await fetch(web3 ? 'https://api.web3forms.com/submit' : 'https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(web3 ? { access_key: web3, subject: `Website message from ${name}`, from_name: name, name, email, message }
        : { service_id: f.service, template_id: f.template, user_id: f.key, template_params: { from_name: name, from_email: email, reply_to: email, name, email, message } }) });
  } catch { throw Error(`${who} could not be reached. An ad blocker or the network may be stopping it.`); }
  const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch {}
  if (!r.ok || (web3 && !j.success)) throw Error(`${who} answered ${r.status}: ${(j.message || j.body?.message || text).slice(0, 300)}`);
  return who;
};
form.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('.btn', form), [n, m, t] = ['#name', '#email', '#message'].map(x => $(x).value); btn.disabled = true; sent.textContent = 'Sending...';
  try { await sendMail({ ...FORM, ...C.form }, n, m, t); form.reset(); sent.textContent = 'Message sent.'; }
  catch (x) {
    console.warn('Contact form:', x.message);
    sent.innerHTML = 'The form is not working right now. Your message is still here: <a>send it from your email app</a>.';
    $('a', sent).href = `mailto:${MAIL}?subject=${encodeURIComponent('Message from ' + n)}&body=${encodeURIComponent(t + '\n\n' + n + '\n' + m)}`;
  }
  btn.disabled = false;
});

/* ---------- Terminal: a guide to the site ---------- */
const term = $('#term'), out = $('#term-out'), keys = $('#term-keys'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
// what the guide says about each page; it counts the real content
const PAGE = {
  about: () => ({ red: 'The red side: how I look at a system as an attacker.', blue: 'The blue side: how I run a network and watch it.' })[side()] + ' Use the pill in the menu to switch.',
  certifications: () => `${many(C.certs.length, 'certificate', 'certificates')}, starting with ${C.certs[0]?.title || 'none yet'}. Select one to read it, or click the picture to enlarge it.`,
  projects: () => `${many(C.projects.filter(p => p.side === side()).length, 'project', 'projects')} on the ${side()} side. Each one is a device in the rack. Type ${side() === 'red' ? 'blue' : 'red'} to see the others.`,
  labs: () => `${many(LABS_DONE.length, 'lab', 'labs')} I have worked on: ${LABS_DONE.map(l => l.title).join('; ')}.`,
  companies: () => `Companies I have worked for: ${(C.companies || []).map(c => c.name).join(' and ')}.`,
  blog: () => posts.length ? `${many(posts.length, 'post', 'posts')}. The latest is "${posts[0].title}".` : 'Articles, research and walkthroughs. The first posts are on their way.',
  resume: () => `My experience, skills and education.${url(P.cv) ? ' You can download it as a PDF.' : ''}`,
  contact: () => `${P.seeking} Write to ${P.email}.`
};
const ORDER = Object.keys(PAGE), HIDDEN = ['home', 'play', 'attack', 'ctf', 'network', 'soc', 'admin'];
let stop = -1, typing = 0;
const add = (text, cls) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; out.append(p); follow(); return p; };
// keep the start of the latest answer in view
function follow() { const c = $$('.cmd', out).pop(); out.scrollTop = c ? Math.min(out.scrollHeight, c.offsetTop - 2) : out.scrollHeight; }
const reply = text => {
  clearInterval(typing); $('.typing', out)?.remove();
  for (const t of String(text).split('\n\n').slice(0, -1)) add(t, 'say');
  const last = String(text).split('\n\n').pop(); add(last, 'say');
};
const type = text => { // types an answer on screen; screen readers get it whole
  if (calm) return reply(text);
  clearInterval(typing); $$('.typing', out).forEach(p => { p.textContent = p.dataset.all; p.className = 'say'; });
  const parts = String(text).split('\n\n'); let k = 0, n = 0, p = null;
  typing = setInterval(() => {
    if (!p) { p = add('', 'say typing'); p.dataset.all = parts[k]; n = 0; }
    n += 4; p.textContent = parts[k].slice(0, n); follow();
    if (n >= parts[k].length) { p.className = 'say'; p = null; if (++k === parts.length) clearInterval(typing); }
  }, 16);
};
const suggest = (...c) => { keys.innerHTML = c.map(x => `<button type="button" data-cmd="${x}">${x}</button>`).join(''); };
const go = id => { if (location.hash.slice(1) === id) route(); else location.hash = id; };
const visit = id => { openTerm(true); go(id); return PAGE[id] ? PAGE[id]() : `Opening ${id}.`; };
const tour = i => {
  stop = i;
  if (i >= ORDER.length) { stop = -1; suggest('contact', 'home', 'help'); return 'That was the whole site. Thank you for visiting. Type contact to write to me.'; }
  suggest('next', 'stop'); return `${i + 1} of ${ORDER.length}, ${ORDER[i]}. ${visit(ORDER[i])}`;
};
const CMDS = {
  help: () => 'whoami: who I am\ntour: a guided walk through the site\nabout, certifications, projects, labs, companies, blog, resume, contact: open a page\nred, blue: choose a side\nplay: try my interactive demos\nhome, clear',
  whoami: () => P.bio || `${P.name}. ${P.role}.`,
  tour: () => tour(0),
  next: () => stop < 0 ? tour(0) : tour(stop + 1),
  stop: () => { stop = -1; idle(); return 'Tour stopped. Pick a page, or type help.'; },
  home: () => { stop = -1; go('home'); return 'Back at the start.'; },
  red: () => { setSide('red', at() !== 'home'); if (at() === 'home') return visit('about'); return 'You are on the red side now.'; },
  blue: () => { setSide('blue', at() !== 'home'); if (at() === 'home') return visit('about'); return 'You are on the blue side now.'; },
  play: () => { openTerm(true); go('play'); return 'Interactive demos. Red has an attack simulation and a CTF, blue has a network fault and a SOC shift.'; },
  ls: () => ORDER.join('  '),
  cd: a => { a = (a || '').replace(/^[./~]+|\/$/g, ''); return !a ? CMDS.home() : PAGE[a] ? visit(a) : HIDDEN.includes(a) ? (go(a), `Opening ${a}.`) : `cd: ${a}: no such page. Type ls to see them.`; },
  strings: () => 'Good instinct. Do it on your own machine.',
  sudo: () => 'You are not in the sudoers file. My SOC has been told.'
};
const SAME = { certs: 'certifications', cert: 'certifications', cv: 'resume', lab: 'labs', project: 'projects', company: 'companies', testimonials: 'companies', posts: 'blog', start: 'tour', exit: 'stop', '?': 'help', dir: 'ls' };
const idle = () => suggest(...(at() === 'home' ? ['tour', 'whoami', 'certifications', 'labs', 'contact'] : ['tour', 'whoami', 'home', 'help']));
const run = v => {
  v = v.trim(); if (!v) return;
  let [c, arg] = v.toLowerCase().split(/\s+/); c = SAME[c] || c;
  if (c === 'clear') { clearInterval(typing); out.textContent = ''; return; }
  add('$ ' + v, 'cmd');
  const text = Object.hasOwn(CMDS, c) ? CMDS[c](arg) : PAGE[c] ? (stop = -1, visit(c)) : `${c}: command not found. Type help to see what you can do.`;
  if (stop < 0 && c !== 'next' && c !== 'tour') idle();
  type(text);
};
const openTerm = o => { term.classList.toggle('open', o); $('.term-bar').setAttribute('aria-expanded', o); };
const dock = v => { // on the landing page the terminal sits under the photo, elsewhere in the corner
  const slot = v === 'home' ? $('#term-home') : document.body;
  if (term.parentNode !== slot) { const f = term.contains(document.activeElement) && document.activeElement; slot.append(term); if (f) f.focus({ preventScroll: true }); follow(); }
  if (stop < 0) idle();
};
$('.term-bar').addEventListener('click', () => { const o = !term.classList.contains('open'); openTerm(o); if (o) $('#term-in').focus(); });
$('#term-form').addEventListener('submit', e => { e.preventDefault(); const f = $('#term-in'); run(f.value); f.value = ''; });
keys.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { run(b.dataset.cmd); keys.firstElementChild?.focus({ preventScroll: true }); } });

/* ---------- Start ---------- */
let s0 = 'red'; try { s0 = sessionStorage.getItem('ab-side') === 'blue' ? 'blue' : 'red'; } catch {}
setSide(s0, false);
addEventListener('hashchange', route); route();
if (at() === 'home') run('whoami'); else add('Type tour and I will show you around, or type help.', 'say');
})();
