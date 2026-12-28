'use strict';
/* Helpers for the pages. */
window.Shared = (() => {
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// only links that can't run code
const uploads = {}; // images added to a draft, not yet published
const url = u => /^upload:/.test(u) ? uploads[u.slice(7)] || '' : /^(https?:|mailto:|#|assets\/|data:image\/|data:application\/pdf)/i.test(String(u || '').trim()) ? esc(String(u).trim()) : '';
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/* ---------- Small Markdown reader for posts ---------- */
// a backslash before a formatting sign shows the sign itself
const hide = s => s.replace(/\\([\\*`[\]|#>.-])/g, (m, c) => String.fromCharCode(0xE000 + c.charCodeAt(0))), back = (s, k = '') => s.replace(/[\uE000-\uE07F]/g, c => k + esc(String.fromCharCode(c.charCodeAt(0) - 0xE000)));
const inline = s => esc(hide(s)).split(/(`[^`]+`)/).map(p => p[0] === '`' && p.length > 2 ? `<code>${back(p.slice(1, -1), '\\')}</code>` : back(p
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => url(u) ? `<img src="${url(u).replace(/&amp;amp;/g, '&amp;')}" alt="${a}" loading="lazy">` : a)
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => url(u) ? `<a href="${url(u).replace(/&amp;amp;/g, '&amp;')}">${a}</a>` : a)
  .replace(/\*\*(.+?)\*\*(?!\*)/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>'))).join('');
const markdown = src => {
  const out = []; let m;
  const L = String(src || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < L.length;) {
    if (/^```/.test(L[i])) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre tabindex="0"><code>${esc(b.join('\n'))}</code></pre>`); continue; }
    if (!L[i].trim()) { i++; continue; }
    if (/^(-{3,}|\*{3,})\s*$/.test(L[i])) { out.push('<hr>'); i++; continue; }
    if ((m = L[i].trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"(.*)")?\)$/)) && url(m[2])) { out.push(`<figure><img src="${url(m[2])}" alt="${esc(m[1])}" loading="lazy">${m[3] ? `<figcaption>${inline(m[3])}</figcaption>` : ''}</figure>`); i++; continue; }
    if (/^\|.*\|\s*$/.test(L[i]) && /^\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) {
      const cells = r => r.trim().slice(1, -1).split(/(?<!\\)\|/).map(c => inline(c.trim().replace(/\\\|/g, '|'))), head = cells(L[i]), rows = []; i += 2;
      while (i < L.length && /^\|.*\|\s*$/.test(L[i])) rows.push(cells(L[i++]));
      out.push(`<div class="table" tabindex="0"><table><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    if (m = L[i].match(/^(#{1,3})\s+(.*)/)) { const h = m[1].length > 2 ? 3 : 2; out.push(`<h${h}>${inline(m[2])}</h${h}>`); i++; continue; }
    const block = (re, tag, wrap) => { const b = []; while (i < L.length && re.test(L[i])) b.push(L[i++].replace(re, '')); out.push(wrap ? `<${tag}>${b.map(x => `<li>${inline(x)}</li>`).join('')}</${tag}>` : `<${tag}>${inline(b.join(' '))}</${tag}>`); };
    if (/^[-*]\s+/.test(L[i])) { block(/^[-*]\s+/, 'ul', 1); continue; }
    if (/^\d+\.\s+/.test(L[i])) { block(/^\d+\.\s+/, 'ol', 1); continue; }
    if (/^>\s?/.test(L[i])) { block(/^>\s?/, 'blockquote'); continue; }
    const b = []; while (i < L.length && L[i].trim() && !/^(```|#{1,3}\s|[-*]\s|\d+\.\s|>|\||!\[|-{3,}\s*$)/.test(L[i])) b.push(L[i++]);
    if (!b.length) b.push(L[i++]);
    out.push(`<p>${inline(b.join(' '))}</p>`);
  }
  return out.join('');
};

/* ---------- Contact form ---------- */
// PASTE YOUR FREE WEB3FORMS KEY between the quotes after web3 (get it at web3forms.com). It is made to be public.
// A key saved with the content (section Contact form) is used first.
// Without a key, the older EmailJS codes are used.
const FORM = { web3: '52432ba6-e721-43bd-a6a3-572a0f8b62ce', service: 'service_nm7kw5h', template: 'template_gm9t8qj', key: 'Pb7k6IguYw7JGM-ls' };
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
return { esc, uploads, url, slug, markdown, FORM, sendMail };
})();
