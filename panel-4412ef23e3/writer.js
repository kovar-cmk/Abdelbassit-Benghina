'use strict';
/* The writing page for blog posts. You edit the article as it will look; it is stored as
   simple Markdown text. Also reads Word, Markdown, HTML and text files. */
window.Writer = ({ markdown, uploads, esc, picture, addUpload, say, changed }) => {
const SLOT = /^\(Picture (\d+): add it here(?:, (.*))?\)$/;
const IMG = /^data:image\/(png|jpe?g|webp|gif);base64,/i;

/* ---------- Page to Markdown ---------- */
const plainEsc = t => t.replace(/[\\*`[\]]/g, '\\$&');
const guard = t => t.replace(/^(#{1,3}\s|-\s|>|\||-{3,}$)/, '\\$1').replace(/^(\d+)\.(\s)/, '$1\\.$2');
const wrap = (t, m) => t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`) : t;
const flat = t => t.replace(/\s+/g, ' ').trim();
const toMarkdown = root => {
  let pics = 0;
  const text = (n, bare) => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return plainEsc(c.data.replace(/\s+/g, ' ')); if (c.nodeType !== 1) return '';
    const t = c.tagName, s = c.getAttribute('style') || ''; if (t === 'BR') return '\n'; if (t === 'IMG' || t === 'BUTTON') return '';
    const x = text(c, bare); if (bare) return x; if (t === 'CODE') return c.textContent.trim() ? '`' + c.textContent.replace(/`/g, "'") + '`' : '';
    if (t === 'A') { const h = c.getAttribute('href') || ''; return /^(https?:|mailto:|#)/i.test(h) && x.trim() ? `[${x.trim()}](${h.replace(/[()*\s]/g, y => '%' + y.charCodeAt(0).toString(16).padStart(2, '0'))})` : x; }
    if (/^(B|STRONG)$/.test(t) && !/font-weight:\s*(normal|400)/.test(s) || t === 'SPAN' && /font-weight:\s*(bold|[6-9]00)/.test(s)) return x.includes('**') ? x : wrap(x, '**');
    if (/^(I|EM)$/.test(t) || t === 'SPAN' && /font-style:\s*italic/.test(s)) return x.includes('*') && !x.includes('**') && !x.includes('\\*') ? x : wrap(x, '*'); return x;
  }).join('').replace(/\*{4}/g, '');
  const BLOCK = 'H1,H2,H3,H4,H5,H6,P,UL,OL,LI,BLOCKQUOTE,PRE,TABLE,FIGURE,DIV,SECTION,ARTICLE,HR,IMG', out = []; let run = '';
  const tidy = t => t.split('\n').map(x => guard(x.trim())).filter(Boolean).join('\n\n'), end = () => { if (run.trim()) out.push(tidy(run)); run = ''; };
  const image = (n, cap = '') => {
    end(); const src = n.getAttribute('src') || '', alt = flat(n.getAttribute('alt') || '').replace(/[[\]]/g, '') || cap.replace(/[[\]]/g, ''); let ref = '';
    if (IMG.test(src)) ref = 'upload:' + (Object.keys(uploads).find(k => uploads[k] === src) || addUpload(src)); else if (/^(\.\.\/)?assets\//.test(src)) ref = src.replace('../', '');
    if (ref.startsWith('upload:')) addUpload(src, ref.slice(7));
    out.push(ref ? `![${alt}](${ref}${cap ? ` "${plainEsc(cap)}"` : ''})` : `(Picture ${++pics}: add it here${cap || alt ? ', ' + (cap || alt) : ''})`);
  };
  const list = (n, o) => [...n.children].flatMap((li, i) => { if (/^[UO]L$/.test(li.tagName)) return list(li, li.tagName === 'OL'); const c = li.cloneNode(true); c.querySelectorAll('ul,ol').forEach(x => x.remove()); const t = flat(text(c)); return [t && (o ? `${i + 1}. ` : '- ') + t, ...[...li.children].filter(x => /^[UO]L$/.test(x.tagName)).map(x => list(x, x.tagName === 'OL'))].filter(Boolean); }).join('\n');
  const walk = n => { for (const c of n.childNodes) {
    const t = c.tagName || '';
    if (t === 'BUTTON') continue;
    if (/^H[1-6]$/.test(t)) { end(); const x = flat(text(c, true)); if (x) out.push((t > 'H2' ? '### ' : '## ') + x); c.querySelectorAll('img').forEach(i => image(i)); }
    else if (t === 'UL' || t === 'OL') { end(); const x = list(c, t === 'OL'); if (x) out.push(x); }
    else if (t === 'BLOCKQUOTE') { end(); const x = flat(text(c)); if (x) out.push('> ' + x); }
    else if (t === 'PRE') { end(); const k = c.cloneNode(true); k.querySelectorAll('br').forEach(b => b.replaceWith('\n')); const x = k.textContent.replace(/\n+$/, '').replace(/^```/gm, "'''"); if (x.trim()) out.push('```\n' + x + '\n```'); }
    else if (t === 'HR') { end(); out.push('---'); }
    else if (t === 'FIGURE' && c.classList.contains('slot')) { end(); pics++; out.push(`(Picture ${pics}: add it here${c.dataset.alt ? ', ' + c.dataset.alt : ''})`); }
    else if (t === 'FIGURE' && c.querySelector('img') && !c.querySelector('table')) { const cap = flat(c.querySelector('figcaption')?.textContent || ''); c.querySelectorAll('img').forEach((i, k, a) => image(i, k === a.length - 1 ? cap : '')); }
    else if (t === 'IMG') image(c);
    else if (t === 'TABLE') { end(); const r = [...c.rows].map(r => '| ' + [...r.cells].map(x => flat(text(x)).replace(/\|/g, '\\|')).join(' | ') + ' |'); if (r.length) { r.splice(1, 0, '|' + ' --- |'.repeat(c.rows[0].cells.length)); out.push(r.join('\n')); } }
    else if (c.nodeType === 1 && c.querySelector(BLOCK)) { end(); walk(c); end(); }
    else if (/^(P|DIV|SECTION|ARTICLE|LI|FIGURE|FIGCAPTION|TR)$/.test(t)) { end(); run = text(c); end(); }
    else { const h = document.implementation.createHTMLDocument('').createElement('i'); h.append(c.cloneNode(true)); run += text(h); }
  } };
  walk(root); end(); return out.filter(x => x.trim()).join('\n\n');
};

/* ---------- Markdown to page ---------- */
const X = '<button type="button" class="fig-x" data-w="unfig">Remove</button>';
const figure = (src, cap = '', alt = '') => `<figure contenteditable="false"><img src="${esc(src)}" alt="${esc(alt)}"><figcaption contenteditable="true" data-hint="Write a caption (optional)">${esc(cap)}</figcaption>${X}</figure>`;
const slot = (alt = '') => `<figure class="slot" contenteditable="false" data-alt="${esc(alt)}"><b>A picture goes here</b>${alt ? `<span>${esc(alt)}</span>` : ''}<button type="button" class="btn line" data-w="fill">Choose the picture</button><span>or drop the file here</span>${X}</figure>`;
const toPage = md => {
  const t = document.createElement('template'); t.innerHTML = markdown(md); const d = t.content;
  const src = i => i.getAttribute('src').replace(/^assets\//, '../assets/');
  d.querySelectorAll('figure').forEach(f => { const i = f.querySelector('img'), c = f.querySelector('figcaption')?.textContent || '', o = document.createElement('template'); o.innerHTML = figure(src(i), c, i.alt); f.replaceWith(o.content); });
  d.querySelectorAll('p').forEach(p => { const i = p.querySelector('img'); if (i) { const o = document.createElement('template'); o.innerHTML = figure(src(i), '', i.alt); i.remove(); p.before(o.content); if (!p.textContent.trim()) p.remove(); return; }
    const m = p.textContent.match(SLOT); if (m) { const o = document.createElement('template'); o.innerHTML = slot(m[2] || ''); p.replaceWith(o.content); } });
  return t.innerHTML;
};

/* ---------- Reading what is pasted or uploaded ---------- */
const toBlob = d => { const [h, b] = d.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: h.match(/data:([^;]+)/)[1] }); };
const read = async html => {
  const doc = new DOMParser().parseFromString(html, 'text/html'); // parsed only, never run
  doc.querySelectorAll('script,style,meta,title,button,svg,noscript,template').forEach(n => n.remove());
  for (const i of doc.querySelectorAll('img')) { const s = i.getAttribute('src') || ''; if (IMG.test(s)) try { const d = await picture(toBlob(s)); addUpload(d); i.setAttribute('src', d); } catch { i.removeAttribute('src'); } else i.removeAttribute('src'); }
  const h = doc.querySelector('h1'), title = h ? flat(h.textContent) : ''; if (title) h.remove();
  return { title, md: toMarkdown(doc.body), rich: !!doc.querySelector('h1,h2,h3,h4,ul,ol,blockquote,table,img,p,a,b,strong,i,em') };
};
const unzip = async f => {
  const b = await f.arrayBuffer(), v = new DataView(b), u = new Uint8Array(b), out = {}; let e = b.byteLength - 22, total = 0;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('This is not a Word .docx file. Old .doc files must be saved as .docx first.');
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if ((total += v.getUint32(p + 24, true)) > 12e7) throw Error('That document is too large.');
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u.subarray(s, s + size);
    out[name] = async () => how ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw;
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
};
const word = async f => {
  const z = await unzip(f), xml = async n => new DOMParser().parseFromString(z[n] ? new TextDecoder().decode(await z[n]()) : '<x/>', 'application/xml');
  const all = (n, t) => [...n.getElementsByTagName(t)], kid = (n, t) => n && [...n.children].find(c => c.tagName === t), val = n => n?.getAttribute('w:val') || '';
  if (!z['word/document.xml']) throw Error('This Word file could not be read.');
  const doc = await xml('word/document.xml'), rel = {}, style = {}, abs = {}, num = {}, pic = {};
  for (const r of all(await xml('word/_rels/document.xml.rels'), 'Relationship')) rel[r.getAttribute('Id')] = r.getAttribute('Target');
  for (const s of all(await xml('word/styles.xml'), 'w:style')) style[s.getAttribute('w:styleId')] = val(kid(s, 'w:name')).toLowerCase(); // names are English in every language version
  const N = await xml('word/numbering.xml'); for (const a of all(N, 'w:abstractNum')) abs[a.getAttribute('w:abstractNumId')] = val(all(a, 'w:numFmt')[0]); for (const n of all(N, 'w:num')) num[n.getAttribute('w:numId')] = abs[val(kid(n, 'w:abstractNumId'))];
  for (const id in rel) if (/\.(png|jpe?g|gif|webp)$/i.test(rel[id])) { const n = 'word/' + rel[id].replace(/^\/?(word\/)?/, ''); if (z[n]) { const u = await z[n](); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); pic[id] = `data:image/${n.match(/\w+$/)[0].toLowerCase().replace('jpg', 'jpeg')};base64,${btoa(s)}`; } }
  const on = n => n && !/^(0|false|off|none)$/.test(val(n));
  const inside = (n, bare) => [...n.children].map(c => {
    if (c.tagName === 'w:hyperlink') { const h = rel[c.getAttribute('r:id')] || ''; return h ? `<a href="${esc(h)}">${inside(c, bare)}</a>` : inside(c, bare); }
    if (/^w:(ins|smartTag|sdt|sdtContent)$/.test(c.tagName)) return inside(c, bare); if (c.tagName !== 'w:r') return '';
    let t = [...c.children].map(x => x.tagName === 'w:t' ? esc(x.textContent) : x.tagName === 'w:br' && x.getAttribute('w:type') !== 'page' ? '<br>' : x.tagName === 'w:tab' ? ' ' : '').join(''); const pr = kid(c, 'w:rPr');
    if (!bare && t.trim() && pr) { if (on(kid(pr, 'w:i'))) t = `<i>${t}</i>`; if (on(kid(pr, 'w:b'))) t = `<b>${t}</b>`; } return t;
  }).join('');
  const parts = [], close = () => { if (li) parts.push(`</${li}>`); li = ''; }; let li = '';
  const block = c => {
    if (c.tagName === 'w:sdt') { const s = kid(c, 'w:sdtContent'); if (s) [...s.children].forEach(block); return; }
    if (c.tagName === 'w:tbl') { close(); parts.push('<table>' + all(c, 'w:tr').map(r => '<tr>' + [...r.children].filter(x => x.tagName === 'w:tc').map(x => `<td>${all(x, 'w:p').map(q => inside(q)).join(' ')}</td>`).join('') + '</tr>').join('') + '</table>'); return; }
    if (c.tagName !== 'w:p') return;
    const pr = kid(c, 'w:pPr'), s = style[val(kid(pr, 'w:pStyle'))] || '', np = kid(pr, 'w:numPr'), id = val(kid(np, 'w:numId')), h = s === 'title' ? 1 : +(s.match(/^heading (\d)/)?.[1] || 0), x = inside(c, h > 0);
    const imgs = [...new Set([...all(c, 'a:blip').map(b => b.getAttribute('r:embed') || b.getAttribute('r:link')), ...all(c, 'v:imagedata').map(b => b.getAttribute('r:id'))])];
    const kind = !h && x.trim() && (id && id !== '0' || /^list (bullet|number|paragraph)/.test(s) && !/paragraph/.test(s)) ? (num[id] ? num[id] === 'bullet' : !/number/.test(s)) ? 'ul' : 'ol' : '';
    if (kind) { if (li !== kind) { close(); parts.push(`<${kind}>`); li = kind; } parts.push(`<li>${x}</li>`); }
    else { close(); if (x.trim()) { const last = parts.at(-1); if (s === 'caption' && /^<figure>/.test(last || '')) parts[parts.length - 1] = last.replace('</figure>', `<figcaption>${x}</figcaption></figure>`); else parts.push(h ? `<h${Math.min(h, 4)}>${x}</h${Math.min(h, 4)}>` : /quote/.test(s) ? `<blockquote>${x}</blockquote>` : `<p>${x}</p>`); } }
    imgs.forEach(i => { close(); parts.push(`<figure><img ${pic[i] ? `src="${pic[i]}"` : ''}></figure>`); });
  };
  const body = all(doc, 'w:body')[0]; if (!body) throw Error('This Word file could not be read.'); [...body.children].forEach(block); close();
  // a document that starts at "heading 1" for every section keeps them as sections
  const html = parts.join(''); const n = (html.match(/<h1>/g) || []).length, first = html.search(/<h1>/) === 0;
  return read(n > 1 && !(first && Object.values(style).includes('title') && /<h[2-4]>/.test(html)) && !first ? html.replace(/(<\/?h)1>/g, '$12>') : html);
};
const file = async f => {
  if (f.size > 4e7) throw Error('That file is over 40 MB. Make its pictures smaller first.');
  const n = f.name.toLowerCase(), base = flat(f.name.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ')); let r;
  if (n.endsWith('.docx')) r = await word(f);
  else if (/\.html?$/.test(n)) r = await read(await f.text());
  else if (/\.(md|markdown|txt)$/.test(n)) {
    let t = (await f.text()).replace(/^\uFEFF/, '').replace(/\r/g, ''), k = 0, title = ''; const fm = t.match(/^---\n([\s\S]*?)\n---\n/); if (fm) { title = fm[1].match(/^title:\s*["']?(.*?)["']?\s*$/m)?.[1] || ''; t = t.slice(fm[0].length); }
    const h = t.match(/^\s*#\s+(.+)\n?/); if (h && !title) { title = flat(h[1]); t = t.slice(h[0].length); }
    t = t.replace(/^!\[([^\]]*)\]\((?!https?:|assets\/)[^)]*\)[ \t]*$/gm, (m, a) => `(Picture ${++k}: add it here${a ? ', ' + a : ''})`).replace(/^#{4,6}\s/gm, '### '); r = { title, md: t.trim() };
  } else throw Error('Choose a Word (.docx), Markdown (.md), HTML or text file. For a PDF, open it, copy the text and paste it into a new post.');
  if (!r.md && !r.title) throw Error('No text was found in that file.'); return { title: r.title || base, md: r.md };
};

/* ---------- The writing area ---------- */
const TOOLS = [['h2', 'Heading'], ['h3', 'Subheading'], ['bold', 'Bold'], ['italic', 'Italic'], ['link', 'Link'], ['ul', 'List'], ['ol', 'Numbers'], ['quote', 'Quote'], ['code', 'Code block'], ['picture', 'Picture'], ['table', 'Table'], ['line', 'Line'], ['undo', 'Undo'], ['redo', 'Redo']];
const bar = () => `<div class="w-bar" role="toolbar" aria-label="Formatting">${TOOLS.map(([k, l]) => `<button type="button" data-w="${k}">${l}</button>`).join('')}</div><div class="w-link" hidden><input type="url" placeholder="https://..." aria-label="Link address"><button type="button" class="btn" data-w="link-ok">Add link</button><button type="button" class="text" data-w="link-no">Cancel</button></div><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="w-file" hidden multiple>`;
const mount = (host, post) => {
  const $ = s => host.querySelector(s), ed = $('.w-body'), link = $('.w-link'), pick = $('.w-file'); let range = null, goal = null, timer = 0;
  const cmd = (c, v) => document.execCommand(c, false, v), sel = () => getSelection();
  const inEd = () => sel().rangeCount && ed.contains(sel().anchorNode), up = s => { let n = inEd() ? sel().anchorNode : null; if (n?.nodeType === 3) n = n.parentNode; const f = n?.closest?.(s); return f && ed.contains(f) && f !== ed ? f : null; };
  const top = () => { let n = inEd() ? sel().anchorNode : null; while (n && n.parentNode !== ed) n = n.parentNode; return n; };
  const caret = (n, atEnd) => { const r = document.createRange(); r.selectNodeContents(n); r.collapse(!atEnd); sel().removeAllRanges(); sel().addRange(r); };
  const tail = () => { const l = ed.lastElementChild; if (!l || !/^(P|H2|H3|UL|OL)$/.test(l.tagName)) ed.insertAdjacentHTML('beforeend', '<p><br></p>'); ed.classList.toggle('empty', !ed.textContent.trim() && !ed.querySelector('figure,li,table,pre,hr,blockquote,h2,h3')); };
  const lift = () => { // the browser can leave a list inside a paragraph; move it out and keep the cursor
    const r = sel().rangeCount && sel().getRangeAt(0), [a, b, c, d] = r ? [r.startContainer, r.startOffset, r.endContainer, r.endOffset] : [];
    ed.querySelectorAll('p>ul,p>ol').forEach(l => { const p = l.parentNode; if (p?.tagName === 'P') p.replaceWith(...p.childNodes); });
    if (a && ed.contains(a)) { const n = document.createRange(); n.setStart(a, b); n.setEnd(c, d); sel().removeAllRanges(); sel().addRange(n); }
  };
  const save = () => { clearTimeout(timer); timer = 0; const md = toMarkdown(ed); if (md !== post.body) { post.body = md; changed(); } };
  const later = () => { tail(); clearTimeout(timer); timer = setTimeout(save, 350); };
  const focus = () => { if (!inEd()) { ed.focus(); if (range && ed.contains(range.startContainer)) { sel().removeAllRanges(); sel().addRange(range); } else caret(ed.lastElementChild, true); } };
  const put = html => { // adds whole blocks after the paragraph the cursor is in
    focus(); const b = top(); 
    if (b && !b.textContent.trim() && !b.querySelector?.('img') && b.tagName === 'P') caret(b);
    else if (b) { const p = document.createElement('p'); p.innerHTML = '<br>'; b.after(p); caret(p); }
    const t = top(), mark = document.createElement('template'); mark.innerHTML = html; const last = mark.content.lastElementChild; t.replaceWith(mark.content);
    let after = last?.nextElementSibling; if (!after || !/^(P|H2|H3)$/.test(after.tagName)) { after = document.createElement('p'); after.innerHTML = '<br>'; last.after(after); } caret(after); after.scrollIntoView({ block: 'nearest' }); later(); hist();
  };
  // undo covers everything, pictures included: steps are kept as whole versions of the page
  let past = [], next = [], hold = 0; const shot = () => ed.innerHTML;
  const hist = () => { clearTimeout(hold); hold = 0; const h = shot(); if (past.at(-1) !== h) { past.push(h); if (past.length > 60) past.shift(); next = []; } };
  const step = (from, to) => { hist2(); if (from.length < (from === past ? 2 : 1)) return; const h = from.pop(); to.push(h); const show = from === past ? past.at(-1) : h; const i = top() ? [...ed.children].indexOf(top()) : -1; ed.innerHTML = show; const b = ed.children[Math.min(i < 0 ? 1e9 : i, ed.children.length - 1)]; if (b) caret(b.matches('figure') ? ed.lastElementChild : b, true); later(); };
  const hist2 = () => { if (hold) { clearTimeout(hold); hold = 0; const h = shot(); if (past.at(-1) !== h) { past.push(h); next = []; } } };
  const undo = () => step(past, next), redo = () => { hist2(); if (!next.length) return; const h = next.pop(); past.push(h); ed.innerHTML = h; caret(ed.lastElementChild, true); later(); };
  const pictures = async (files, where) => {
    for (const f of files) try { say('Preparing the picture...'); const d = await picture(f); addUpload(d); const h = figure(d, where?.dataset?.alt || ''); if (where) { const t = document.createElement('template'); t.innerHTML = h; where.replaceWith(t.content); where = null; later(); hist(); } else put(h); say(''); } catch (x) { say(x.message || 'That picture could not be read. Use PNG, JPG or WebP.'); }
  };
  const take = async (html, plain) => {
    const r = await read(html); if (r.title && !post.title) { post.title = r.title; const t = $('[data-k=title]'); t.value = r.title; t.dispatchEvent(new Event('input', { bubbles: true })); } else if (r.title) r.md = '## ' + plainEsc(r.title) + (r.md ? '\n\n' + r.md : '');
    if (!r.md) return; if (!/\n\n|^(#|- |\d+\. |>|\||```|!\[|\(Picture)/m.test(r.md)) { focus(); cmd('insertHTML', markdown(r.md).replace(/^<p>|<\/p>$/g, '')); return; }
    put(toPage(r.md)); const n = ed.querySelectorAll('.slot').length; say(n ? `Your article is in. ${n === 1 ? 'One picture is' : n + ' pictures are'} missing: use "Choose the picture" in the marked place${n === 1 ? '' : 's'}.` : 'Your article is in.');
  };
  const block = t => { focus(); cmd('formatBlock', up(t) ? 'p' : t); };
  const act = { bold: () => cmd('bold'), italic: () => cmd('italic'), h2: () => block('h2'), h3: () => block('h3'), quote: () => { const q = up('blockquote'); if (q) { const p = document.createElement('p'); p.innerHTML = q.innerHTML; q.replaceWith(p); caret(p, true); } else block('blockquote'); },
    ul: () => { cmd('insertUnorderedList'); lift(); }, ol: () => { cmd('insertOrderedList'); lift(); }, line: () => put('<hr>'), undo, redo,
    code: () => { const c = up('pre'); if (c) { put('<p><br></p>'); return; } const t = sel().toString(); const b = top(); if (t && b) sel().deleteFromDocument(); put(`<pre><code>${esc(t) || '\n'}</code></pre>`); const x = [...ed.querySelectorAll('pre')].find(p => p.nextElementSibling === top()); if (x) caret(x.firstChild); },
    table: () => put('<div class="table"><table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table></div>'),
    picture: () => { goal = null; pick.click(); }, link: () => { focus(); const a = up('a'); if (a) { const r = document.createRange(); r.selectNode(a); sel().removeAllRanges(); sel().addRange(r); cmd('unlink'); return; } range = sel().getRangeAt(0).cloneRange(); link.hidden = false; link.firstElementChild.value = ''; link.firstElementChild.focus(); },
    'link-no': () => { link.hidden = true; ed.focus(); }, 'link-ok': () => { let v = link.firstElementChild.value.trim(); if (!v) return; if (!/^(https?:|mailto:|#)/i.test(v)) v = /^\S+@\S+$/.test(v) ? 'mailto:' + v : 'https://' + v; link.hidden = true; ed.focus(); sel().removeAllRanges(); sel().addRange(range); sel().isCollapsed ? cmd('insertHTML', `<a href="${esc(v)}">${esc(v)}</a>`) : cmd('createLink', v); } };
  host.addEventListener('mousedown', e => { if (e.target.closest('.w-bar button')) e.preventDefault(); });
  host.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return; const k = b.dataset.w;
    if (k === 'fill') { goal = b.closest('figure'); pick.click(); return; } if (k === 'unfig') { b.closest('figure').remove(); later(); hist(); return; }
    if (!/^(picture|link-|undo|redo)/.test(k)) focus(); act[k](); if (!/^(undo|redo|picture|link)$/.test(k)) { later(); hist(); } marks();
  });
  link.firstElementChild.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act['link-ok'](); later(); hist(); } if (e.key === 'Escape') act['link-no'](); });
  pick.addEventListener('change', async () => { const f = [...pick.files]; pick.value = ''; await pictures(f, goal?.isConnected ? goal : null); goal = null; });
  ed.addEventListener('input', () => { later(); clearTimeout(hold); hold = setTimeout(hist, 500); });
  ed.addEventListener('focusout', () => { if (sel().rangeCount && inEd()) range = sel().getRangeAt(0).cloneRange(); });
  ed.addEventListener('keydown', e => {
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (c && k === 'y') { e.preventDefault(); redo(); } else if (c && k === 'k') { e.preventDefault(); act.link(); }
    else if (e.key === 'Enter' && e.target.closest('figcaption')) { e.preventDefault(); let n = e.target.closest('figure').nextElementSibling; if (!n) { tail(); n = ed.lastElementChild; } ed.focus(); caret(n); }
    else if (e.key === 'Enter' && up('pre')) { e.preventDefault(); cmd('insertText', '\n'); }
    else if (e.key === 'Enter' && up('blockquote') && !e.shiftKey) { e.preventDefault(); const p = document.createElement('p'); p.innerHTML = '<br>'; top().after(p); caret(p); later(); }
    else if (e.key === 'Enter' && up('td,th')) { e.preventDefault(); const cells = [...up('table').querySelectorAll('td,th')], i = cells.indexOf(up('td,th')), w = up('table').rows[0].cells.length; if (cells[i + w]) caret(cells[i + w], true); else { const r = up('tr').cloneNode(true); r.querySelectorAll('td,th').forEach(x => { const d = document.createElement('td'); d.innerHTML = '<br>'; x.replaceWith(d); }); (up('table').tBodies[0] || up('table')).append(r); caret(r.cells[i % w]); later(); } }
    else if (e.key === 'Tab' && up('td,th')) { const cells = [...up('table').querySelectorAll('td,th')], n = cells[cells.indexOf(up('td,th')) + (e.shiftKey ? -1 : 1)]; if (n) { e.preventDefault(); caret(n, true); } }
  });
  ed.addEventListener('paste', async e => {
    e.preventDefault(); const d = e.clipboardData, html = d.getData('text/html'), plain = d.getData('text/plain'), f = [...d.files].filter(x => x.type.startsWith('image/'));
    if (e.target.closest?.('figcaption') || up('pre') || up('td,th')) { cmd('insertText', up('pre') ? plain : flat(plain)); return; }
    if (f.length && !plain) return pictures(f);
    if (html && /<(h[1-6]|p|ul|ol|li|blockquote|table|img|a|b|strong|i|em|pre)[\s>]/i.test(html)) return take(html, plain);
    const L = plain.replace(/\r/g, '').split(/\n\s*\n/).filter(x => x.trim()); if (L.length < 2) cmd('insertText', flat(plain)); else put(L.map(x => `<p>${esc(x.trim()).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  ed.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); ed.classList.add('drop'); } });
  ed.addEventListener('dragleave', () => ed.classList.remove('drop'));
  ed.addEventListener('drop', e => {
    ed.classList.remove('drop'); const f = [...e.dataTransfer.files]; if (!f.length) return; e.preventDefault(); const s = e.target.closest?.('.slot'); if (!s) { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r && ed.contains(r.startContainer)) { ed.focus(); sel().removeAllRanges(); sel().addRange(r); } } pictures(f.filter(x => x.type.startsWith('image/')), s); });
  const marks = () => { if (!host.isConnected) return document.removeEventListener('selectionchange', marks); if (!inEd()) return; const on = { bold: document.queryCommandState('bold') && !up('h2,h3'), italic: document.queryCommandState('italic'), h2: up('h2'), h3: up('h3'), ul: up('ul'), ol: up('ol'), quote: up('blockquote'), code: up('pre'), link: up('a') }; host.querySelectorAll('.w-bar [data-w]').forEach(b => { if (b.dataset.w in on) { b.setAttribute('aria-pressed', !!on[b.dataset.w]); if (b.dataset.w === 'link') b.textContent = on.link ? 'Unlink' : 'Link'; } }); };
  document.addEventListener('selectionchange', marks);
  cmd('defaultParagraphSeparator', 'p'); cmd('styleWithCSS', false); ed.innerHTML = toPage(post.body || ''); tail(); hist();
  return { save: () => { if (timer) save(); }, missing: () => ed.querySelectorAll('.slot').length };
};
return { bar, mount, file, toMarkdown, toPage };
};
