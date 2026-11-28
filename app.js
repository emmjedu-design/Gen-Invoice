'use strict';
/* CeejLux Invoice Studio — local-first invoice & receipt generator */

/* ============================= utils ============================= */
const MM = 96 / 25.4;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const addDays = (iso, days) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const fmtDate = iso => { if (!iso) return '—'; const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const trimNum = v => String(Math.round(num(v) * 100) / 100);
const fmtQty = v => String(Math.round(num(v) * 100) / 100);

const CURRENCIES = {
  NGN: { symbol: '₦', major: 'naira', minor: 'kobo' },
  USD: { symbol: '$', major: 'dollar', majorPlural: 'dollars', minor: 'cents' },
  GBP: { symbol: '£', major: 'pound', majorPlural: 'pounds', minor: 'pence' },
  EUR: { symbol: '€', major: 'euro', majorPlural: 'euros', minor: 'cents' },
};
const FONTS = {
  georgia: "Georgia,'Times New Roman',serif",
  times: "'Times New Roman',Times,serif",
  inter: "Inter,-apple-system,'Segoe UI',sans-serif",
};
const PAPER = { A4: [210, 297], A5: [148, 210], 80: [80, 0], 58: [58, 0] };

function shade(hex, f) {
  let h = String(hex || '#b99a4b').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f <= 1) { r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f); }
  else { const t = f - 1; r = Math.round(r + (255 - r) * t); g = Math.round(g + (255 - g) * t); b = Math.round(b + (255 - b) * t); }
  return '#' + [r, g, b].map(x => clamp(x, 0, 255).toString(16).padStart(2, '0')).join('');
}
function hexA(hex, a) {
  let h = String(hex || '#b99a4b').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ============================= words & money ============================= */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under100(n) { if (n < 20) return ONES[n]; const t = Math.floor(n / 10), r = n % 10; return TENS[t] + (r ? '-' + ONES[r] : ''); }
function under1000(n) { const h = Math.floor(n / 100), r = n % 100; let s = ''; if (h) s += ONES[h] + ' hundred'; if (r) s += (h ? ' and ' : '') + under100(r); return s; }
function intWords(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const scale = ['', 'thousand', 'million', 'billion', 'trillion'];
  const groups = [];
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000); }
  const parts = [];
  for (let i = groups.length - 1; i >= 0; i--) if (groups[i]) parts.push(under1000(groups[i]) + (scale[i] ? ' ' + scale[i] : ''));
  return parts.join(', ');
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function amountWords(total, code) {
  const c = CURRENCIES[code] || CURRENCIES.NGN;
  const cents = Math.round(num(total) * 100);
  const whole = Math.floor(cents / 100);
  const rem = cents % 100;
  let s = cap(intWords(whole)) + ' ' + (whole === 1 ? c.major : (c.majorPlural || c.major));
  if (rem) s += ' and ' + intWords(rem) + ' ' + c.minor;
  return s + ' only';
}
function money(n, code) {
  const c = CURRENCIES[code] || CURRENCIES.NGN;
  return c.symbol + num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function compactMoney(n) {
  return num(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/* ============================= storage ============================= */
const LS = { cur: 'ceejlux.current.v1', set: 'ceejlux.settings.v1', docs: 'ceejlux.docs.v1' };
const DB_NAME = 'ceejlux-studio', STORE = 'images';
let db = null;
let memImages = new Map();   // imageId -> dataURL

function readLS(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
function writeLS(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage full / blocked */ } }

function openDb() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in window)) return rej(new Error('no idb'));
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function idbPut(id, data) {
  return new Promise((res, rej) => {
    if (!db) return res();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id, data }, id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
function idbAll() {
  return new Promise((res) => {
    if (!db) return res([]);
    const out = [];
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).openCursor();
    req.onsuccess = e => { const c = e.target.result; if (c) { out.push(c.value); c.continue(); } else res(out); };
    req.onerror = () => res([]);
  });
}

/* ============================= state ============================= */
let S = { businessId: '', profiles: [], customers: [], templates: [], signatures: [], docs: [], lastBackupAt: null };
let doc = null;
const ui = { design: false, sampleDismissed: false, invQuery: '', invStatus: '' };
let mounted = [];
let drawerOpen = false;
let saveTimer = null, previewTimer = null;

const biz = () => S.profiles.find(p => p.id === S.businessId) || S.profiles[0];

function DEFAULT_DESIGN() {
  return { font: 'georgia', table: 'minimal', accent: '#b99a4b', header: 'band', layout: {}, hidden: [], margins: { top: 36, x: 16 }, templateId: '' };
}

function blankDoc(sample) {
  return {
    id: uid(), sample: !!sample, type: 'invoice', paper: 'A4',
    number: nextNumber(), issueDate: todayISO(), dueDate: addDays(todayISO(), 14), poRef: '',
    status: 'Unpaid', currency: 'NGN', showStatus: true,
    customerId: null,
    customer: { name: '', address1: '', address2: '', phone: '', email: '' },
    items: [{ id: uid(), desc: '', note: '', qty: 1, unit: '', rate: 0 }],
    taxLabel: 'VAT', taxRate: 7.5, discountType: 'percent', discountValue: 0, shipping: 0,
    bank: { bankName: '', accountName: '', accountNo: '' },
    notes: '', terms: '',
    signature: { imageId: null, caption: '', visible: true, w: 29, pos: { x: 0, y: 0 } },
    design: DEFAULT_DESIGN(),
    receiptOpts: { business: true, items: true, tax: true, payment: true, thanks: true, barcode: true },
  };
}

function seedData() {
  const bid = uid();
  const profile = {
    id: bid, name: 'Adebayo & Sons', companyName: 'Adebayo & Sons', tagline: 'Trading Limited · Lagos',
    address1: '12 Adeola Odeku Street', address2: 'Victoria Island, Lagos', phone: '+234 801 234 5678',
    email: 'hello@adebayosons.ng', tin: '23456789-0001', rc: 'RC 1234567', letterheadId: null, logoId: null, lhFit: 'cover',
  };
  S.profiles = [profile]; S.businessId = bid; S.customers = []; S.templates = []; S.signatures = []; S.docs = []; S.lastBackupAt = null;
  doc = blankDoc(true);
  doc.customer = { name: 'Lagos Interiors Ltd', address1: '45 Adebayo Doherty Road', address2: 'Lekki Phase 1, Lagos', phone: '+234 802 555 0101', email: 'accounts@lagosinteriors.ng' };
  doc.number = 'INV-0001';
  doc.items = [
    { id: uid(), desc: 'Executive oak desk', note: 'Custom finish requested by client', qty: 2, unit: 'set', rate: 120000 },
    { id: uid(), desc: 'Ergonomic task chair', note: 'Mesh back, adjustable arms', qty: 4, unit: 'unit', rate: 40000 },
    { id: uid(), desc: 'Delivery & assembly', note: 'Lekki Phase 1, Lagos', qty: 1, unit: 'trip', rate: 80000 },
  ];
  doc.discountType = 'percent'; doc.discountValue = 5;
  doc.bank = { bankName: 'Guaranty Trust Bank', accountName: 'Adebayo & Sons Ltd', accountNo: '0123456789' };
  doc.terms = 'Payment due within 14 days of issue.';
  doc.notes = 'Thank you for your business.';
  doc.signature.caption = 'A. O. Adebayo · Managing Director';
}

function normalizeDoc(d) {
  d.id = d.id || uid();
  d.type = d.type === 'receipt' ? 'receipt' : 'invoice';
  d.paper = d.paper || 'A4';
  d.currency = d.currency || 'NGN';
  d.items = Array.isArray(d.items) ? d.items : [];
  d.items.forEach(i => { i.id = i.id || uid(); i.qty = i.qty ?? 1; i.rate = i.rate ?? 0; i.desc = i.desc || ''; i.note = i.note || ''; i.unit = i.unit || ''; });
  d.customer = Object.assign({ name: '', address1: '', address2: '', phone: '', email: '' }, d.customer || {});
  d.bank = Object.assign({ bankName: '', accountName: '', accountNo: '' }, d.bank || {});
  d.signature = Object.assign({ imageId: null, caption: '', visible: true, w: 29, pos: { x: 0, y: 0 } }, d.signature || {});
  d.signature.pos = Object.assign({ x: 0, y: 0 }, d.signature.pos || {});
  d.design = Object.assign(DEFAULT_DESIGN(), d.design || {});
  d.design.margins = Object.assign({ top: 36, x: 16 }, d.design.margins || {});
  d.design.layout = d.design.layout || {};
  d.design.hidden = d.design.hidden || [];
  d.receiptOpts = Object.assign({ business: true, items: true, tax: true, payment: true, thanks: true, barcode: true }, d.receiptOpts || {});
  d.taxLabel = d.taxLabel ?? 'VAT';
  d.discountType = d.discountType || 'percent';
  d.status = d.status || 'Unpaid';
  d.showStatus = d.showStatus !== false;
  return d;
}

function totalsOf(d) {
  const subtotal = (d.items || []).reduce((a, it) => a + num(it.qty) * num(it.rate), 0);
  let discount = d.discountType === 'percent' ? subtotal * num(d.discountValue) / 100 : num(d.discountValue);
  discount = clamp(discount, 0, subtotal);
  const taxable = subtotal - discount;
  const tax = taxable * num(d.taxRate) / 100;
  const shipping = Math.max(0, num(d.shipping));
  return { subtotal, discount, tax, shipping, total: Math.max(0, taxable + tax + shipping) };
}
function computeTotals(d) { return totalsOf(d || doc); }

function nextNumber() {
  const list = (S.docs || []).concat(doc ? [{ number: doc.number }] : []);
  let max = 0;
  list.forEach(d => { const m = String(d.number || '').match(/(\d+)\s*$/); if (m) max = Math.max(max, +m[1]); });
  return 'INV-' + String(max + 1).padStart(4, '0');
}

/* ============================= persistence ============================= */
function upsertDoc() {
  if (!doc) return;
  const entry = {
    id: doc.id, businessId: S.businessId, updatedAt: Date.now(),
    number: doc.number, customerName: doc.customer?.name || '', status: doc.status,
    total: totalsOf(doc).total, currency: doc.currency, type: doc.type,
    doc: JSON.parse(JSON.stringify(doc)),
  };
  const i = S.docs.findIndex(x => x.id === doc.id);
  if (i >= 0) S.docs[i] = entry; else S.docs.unshift(entry);
  S.docs.sort((a, b) => b.updatedAt - a.updatedAt);
  S.docs = S.docs.slice(0, 200);
  updateInvoiceCount();
  if (drawerOpen) renderInvoicesList();
}
function saveNow() {
  if (doc) upsertDoc();
  writeLS(LS.cur, doc);
  writeLS(LS.set, { businessId: S.businessId, profiles: S.profiles, customers: S.customers, templates: S.templates, signatures: S.signatures, lastBackupAt: S.lastBackupAt || null });
  writeLS(LS.docs, S.docs);
}
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
function schedulePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(renderPreview, 90); }

/* ============================= money on doc ============================= */
const moneyDoc = (n, code) => money(n, code || doc.currency);

/* ============================= page builders ============================= */
function initials(name) {
  const w = String(name || '').replace(/[^A-Za-z&\s]/g, '').split(/\s+/).filter(Boolean).slice(0, 3);
  return w.map(x => x[0].toUpperCase()).join('') || 'CL';
}

const HEADER_H = { A4: { band: 34, minimal: 30, center: 32 }, A5: { band: 34, minimal: 26, center: 28 } };

function headerStyle() {
  const h = doc.design && doc.design.header;
  return h === 'minimal' || h === 'center' ? h : 'band';
}

function letterheadMarkup(p) {
  const img = p.letterheadId ? memImages.get(p.letterheadId) : null;
  if (img) {
    const fit = p.lhFit === 'fill' ? ' fill' : p.lhFit === 'contain' ? ' contain' : '';
    return `<div class="lh${fit}"><img class="lh-img" src="${img}" alt=""></div>`;
  }
  const style = headerStyle();
  const logo = p.logoId ? memImages.get(p.logoId) : '';
  const mark = logo
    ? `<div class="lh-logo-wrap"><img src="${logo}" alt=""></div>`
    : `<div class="lh-def-mark">${esc(initials(p.companyName))}</div>`;
  const contact = [p.address1, p.address2, p.phone, p.email].filter(Boolean).map(esc);
  const name = esc(p.companyName || 'Your Company');
  const tag = esc(p.tagline || '');
  if (style === 'minimal') {
    return `<div class="lh lh-default on lh-min">
      <div class="lh-min-inner">
        <div class="lh-min-brand">${mark}<div class="lh-min-txt">
          <div class="lh-min-name">${name}</div>
          ${p.tagline ? `<div class="lh-min-tag">${tag}</div>` : ''}
        </div></div>
        <div class="lh-def-right">${contact.join('<br>') || '&nbsp;'}</div>
      </div>
      <div class="lh-min-rule"></div>
    </div>`;
  }
  if (style === 'center') {
    return `<div class="lh lh-default on lh-center">
      <div class="lh-c-inner">
        ${mark}
        <div class="lh-c-name">${name}</div>
        ${p.tagline ? `<div class="lh-c-tag">${tag}</div>` : ''}
        ${contact.length ? `<div class="lh-c-contact">${contact.join(' · ')}</div>` : ''}
      </div>
      <div class="lh-c-rule"></div>
    </div>`;
  }
  return `<div class="lh lh-default on lh-band">
    <div class="lh-def-band"></div>
    <div class="lh-def-inner">
      <div class="lh-def-left">
        ${mark}
        <div>
          <div class="lh-def-name">${name}</div>
          <div class="lh-def-tag">${tag}</div>
        </div>
      </div>
      <div class="lh-def-right">${contact.join('<br>') || '&nbsp;'}</div>
    </div>
  </div>`;
}

function buildDocHead() {
  const d = doc;
  const chip = d.showStatus ? `<div class="status-chip ${esc(d.status)}">${esc(d.status)}</div>` : '';
  const n = el('div', 'dochead');
  n.innerHTML = `<div>
      <div class="dh-label">${d.type === 'receipt' ? 'Receipt' : 'Invoice'}</div>
      <div class="dh-title">${d.type === 'receipt' ? 'RECEIPT' : 'INVOICE'}<span class="gold-dash"></span></div>
    </div>
    <div class="dh-right">${chip}<div class="dh-num">No. ${esc(d.number || '—')}</div></div>`;
  return n;
}

function buildBillMeta() {
  const c = doc.customer || {};
  const lines = [c.address1, c.address2].filter(Boolean).map(esc).join('<br>');
  const contact = [c.phone, c.email].filter(Boolean).map(esc).join(' · ');
  const rows = [['Invoice no.', esc(doc.number || '—')]];
  if (doc.poRef) rows.push(['PO reference', esc(doc.poRef)]);
  rows.push(['Issue date', esc(fmtDate(doc.issueDate))]);
  rows.push(['Due date', esc(fmtDate(doc.dueDate))]);
  const n = el('div', 'bill-meta');
  n.innerHTML = `<div>
      <div class="bm-label">Bill to</div>
      <div class="bm-name">${esc(c.name || 'Customer name')}</div>
      ${lines || contact ? `<div class="bm-lines">${lines}${lines && contact ? '<br>' : ''}${contact}</div>` : ''}
    </div>
    <div class="meta-rows">${rows.map(([k, v]) => `<div class="meta-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
  return n;
}

function itemRow(it, n) {
  const tr = document.createElement('tr');
  const amt = num(it.qty) * num(it.rate);
  tr.innerHTML = `<td class="num">${n}</td>
    <td class="desc">${esc(it.desc || 'Item')}${it.note ? `<span class="inote">${esc(it.note)}</span>` : ''}</td>
    <td class="num">${fmtQty(it.qty)}</td>
    <td>${esc(it.unit || '')}</td>
    <td class="num rate">${moneyDoc(num(it.rate))}</td>
    <td class="num amt">${moneyDoc(amt)}</td>`;
  return tr;
}

function buildItemsTable(indices) {
  const t = el('table', 'items table-' + (doc.design.table || 'minimal'));
  t.innerHTML = `<thead><tr><th>#</th><th>Description</th><th class="num">Qty</th><th>Unit</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody></tbody>`;
  const tb = t.tBodies[0];
  indices.forEach(i => { if (doc.items[i]) tb.appendChild(itemRow(doc.items[i], i + 1)); });
  return t;
}

function buildSummary() {
  const T = totalsOf(doc);
  const n = el('div', 'summary');
  const discLbl = doc.discountType === 'percent' ? `Discount (${trimNum(doc.discountValue)}%)` : 'Discount';
  n.innerHTML = `<div class="words">
      <b>Amount in words</b>
      <span>${esc(amountWords(T.total, doc.currency))}</span>
    </div>
    <div class="totals">
      <div class="trow"><span>Subtotal</span><span>${moneyDoc(T.subtotal)}</span></div>
      ${T.discount > 0 ? `<div class="trow"><span>${discLbl}</span><span>−${moneyDoc(T.discount)}</span></div>` : ''}
      ${T.tax > 0 ? `<div class="trow"><span>${esc(doc.taxLabel || 'Tax')} (${trimNum(doc.taxRate)}%)</span><span>${moneyDoc(T.tax)}</span></div>` : ''}
      ${T.shipping > 0 ? `<div class="trow"><span>Shipping</span><span>${moneyDoc(T.shipping)}</span></div>` : ''}
      <div class="trow total"><span>Total</span><b>${moneyDoc(T.total)}</b></div>
    </div>`;
  return n;
}

function buildPayCard() {
  const b = doc.bank || {};
  const hasBank = b.bankName || b.accountName || b.accountNo;
  const hasNotes = (doc.terms || '').trim() || (doc.notes || '').trim();
  if (!hasBank && !hasNotes) return null;
  const card = el('div', 'pay-card');
  card.style.background = hexA(doc.design.accent, 0.13);
  card.style.borderLeftColor = doc.design.accent;
  card.innerHTML = `<div>
      <div class="pc-label">Payment details</div>
      <div class="pc-grid">
        ${b.bankName ? `<span>Bank</span><b>${esc(b.bankName)}</b>` : ''}
        ${b.accountName ? `<span>Account name</span><b>${esc(b.accountName)}</b>` : ''}
        ${b.accountNo ? `<span>Account no.</span><b>${esc(b.accountNo)}</b>` : ''}
        ${!hasBank ? '<span>—</span><b>Add bank details in the panel</b>' : ''}
      </div>
    </div>
    <div>
      <div class="pc-label">Notes &amp; terms</div>
      <div class="pc-note">${doc.terms ? `<p>${esc(doc.terms)}</p>` : ''}${doc.notes ? `<p>${esc(doc.notes)}</p>` : ''}</div>
    </div>`;
  return card;
}

function buildSignature() {
  const s = doc.signature || {};
  if (!s.visible) return null;
  const area = el('div', 'sign-area');
  const sig = el('div', 'sig');
  sig.style.width = (num(s.w) || 29) + '%';
  const img = s.imageId ? memImages.get(s.imageId) : null;
  sig.innerHTML = `${img ? `<img src="${img}" alt="signature">` : '<div style="height:19mm"></div>'}
    <div class="sig-line"></div>
    ${s.caption ? `<div class="sig-cap">${esc(s.caption)}</div>` : ''}`;
  area.append(sig);
  return area;
}

function decorate(node, key, label, design, hideable = true) {
  node.dataset.block = key;
  applyLayout(node, key);
  if (design) {
    node.insertAdjacentHTML('beforeend', `<span class="block-tag">${label}</span>` +
      (hideable ? `<div class="block-toolbar"><button data-hide="${key}" title="Hide block"><svg><use href="#i-eye"/></svg></button></div>` : ''));
  }
  return node;
}

function buildLastFlow(design) {
  const flow = el('div', 'last-flow');
  const hidden = doc.design.hidden || [];
  if (!hidden.includes('totals')) flow.append(decorate(buildSummary(), 'totals', 'Totals', design));
  const pay = buildPayCard();
  if (pay && !hidden.includes('payment')) flow.append(decorate(pay, 'payment', 'Payment', design));
  const sig = buildSignature();
  if (sig) { decorate(sig.firstChild, 'signature', 'Signature', design, false); flow.append(sig); }
  return flow;
}

function buildSheetShell(paper, pageNo, pageCount) {
  const sheet = el('div', 'sheet ' + paper);
  const d = doc.design, p = biz();
  sheet.style.setProperty('--font-page', FONTS[d.font] || FONTS.georgia);
  sheet.style.setProperty('--accent', d.accent);
  sheet.style.setProperty('--accent-d', shade(d.accent, 0.55));
  sheet.style.setProperty('--accent-dd', shade(d.accent, 0.34));
  sheet.style.setProperty('--accent-3', shade(d.accent, 1.5));
  const lhImg = p.letterheadId ? memImages.get(p.letterheadId) : null;
  const hh = (HEADER_H[paper] || HEADER_H.A4)[headerStyle()];
  sheet.style.setProperty('--content-top', (lhImg ? num(d.margins.top) : Math.max(num(d.margins.top), hh + 2)) + 'mm');
  sheet.style.setProperty('--content-x', num(d.margins.x) + 'mm');
  sheet.insertAdjacentHTML('beforeend', letterheadMarkup(p));
  const body = el('div', 'sheet-body');
  sheet.append(body);
  const foot = el('div', 'sheet-footer',
    `<span>${esc([p.companyName, p.rc].filter(Boolean).join(' · '))}</span><span class="page-x">Page ${pageNo} of ${pageCount}</span>`);
  sheet.append(foot);
  sheet.append(el('div', 'sheet-credit', 'Generated with CeejLux · Emmanuel'));
  return { sheet, body };
}

function contHead(pageNo) {
  const n = el('div', 'cont-head');
  n.innerHTML = `<span>${doc.type === 'receipt' ? 'Receipt' : 'Invoice'} ${esc(doc.number || '')} · continued</span><span>Page ${pageNo}</span>`;
  return n;
}

/* ============================= pagination ============================= */
const measureRoot = el('div');
measureRoot.id = 'measureRoot';
document.body.append(measureRoot);

const pagesEl = $('#pages');

function stageAvailW() {
  const c = $('#stageCanvas');
  const cs = getComputedStyle(c);
  return Math.max(240, c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
}
function scaleFor(W) { return Math.min(1, (stageAvailW() - 8) / (W * MM)); }

function mount(sheetEl, W, H, maxScale = 1) {
  const s = Math.min(maxScale, scaleFor(W));
  const slot = el('div', 'page-slot');
  slot.style.width = (W * MM * s) + 'px';
  slot.style.height = (H * MM * s) + 'px';
  sheetEl.style.transform = `scale(${s})`;
  slot.append(sheetEl);
  pagesEl.append(slot);
  mounted.push({ sheet: sheetEl, slot, W, H });
  return slot;
}

function fit() {
  mounted.forEach(m => {
    const s = Math.min(m.sheet.classList.contains('receipt-sheet') ? 1.5 : 1, scaleFor(m.W));
    m.slot.style.width = (m.W * MM * s) + 'px';
    m.slot.style.height = (m.H * MM * s) + 'px';
    m.sheet.style.transform = `scale(${s})`;
  });
}

function paginate(paper, W, H) {
  const d = doc;
  const m = measureRoot;
  m.innerHTML = '';
  const { sheet, body } = buildSheetShell(paper, 1, 1);
  m.append(sheet);

  const hidden = d.design.hidden || [];
  let headH = 0, partiesH = 0;
  if (!hidden.includes('head')) { const h = buildDocHead(); body.append(h); headH = h.getBoundingClientRect().height; }
  if (!hidden.includes('parties')) { const p = buildBillMeta(); body.append(p); partiesH = p.getBoundingClientRect().height; }

  const rowH = [];
  let thH = 0;
  const hideItems = hidden.includes('items');
  if (d.items.length && !hideItems) {
    const t = buildItemsTable([]);
    body.append(t);
    thH = t.tHead.getBoundingClientRect().height;
    d.items.forEach((it, i) => {
      const tr = itemRow(it, i + 1);
      t.tBodies[0].appendChild(tr);
      rowH.push(tr.getBoundingClientRect().height);
    });
  }

  const cont = contHead(2); body.append(cont);
  const contH = cont.getBoundingClientRect().height;
  cont.remove();

  const flow = buildLastFlow(false); body.append(flow);
  const fc = getComputedStyle(flow);
  const lastH = flow.getBoundingClientRect().height + parseFloat(fc.marginTop || 0) + parseFloat(fc.marginBottom || 0);

  const avail = body.clientHeight;
  m.innerHTML = '';

  if (!d.items.length || hideItems) return { pages: [[]] };

  const safe = 4 * MM;
  const firstCap = avail - headH - partiesH - thH - safe;
  const contCap = avail - contH - thH - safe;
  const lastCap = avail - contH - thH - lastH - safe;
  const soloCap = avail - headH - partiesH - thH - lastH - safe;
  const capFor = (pi) => pi === 0 ? firstCap : contCap;

  const packWith = (n) => {
    const out = [];
    let idx = 0;
    for (let p = 0; p < n; p++) {
      const cap = p === n - 1 ? (n === 1 ? soloCap : lastCap) : capFor(p);
      const rows = [];
      let u = 0;
      while (idx < d.items.length && u + rowH[idx] <= cap) { rows.push(idx); u += rowH[idx]; idx++; }
      out.push(rows);
    }
    return idx >= d.items.length ? out : null;
  };

  let pages = [], cur = [], used = 0, cap = firstCap;
  d.items.forEach((it, i) => {
    const h = rowH[i] || 0;
    if (cur.length && used + h > cap) { pages.push(cur); cur = []; used = 0; cap = contCap; }
    cur.push(i); used += h;
  });
  if (cur.length) pages.push(cur);
  if (!pages.length) pages = [[]];

  const usedOf = (pi) => {
    const base = pi === 0 ? headH + partiesH : contH;
    return base + thH + pages[pi].reduce((a, i) => a + (rowH[i] || 0), 0);
  };
  if (usedOf(pages.length - 1) + lastH + safe > avail) {
    let packed = null;
    for (let n = pages.length; n <= pages.length + 40 && !packed; n++) packed = packWith(n);
    pages = packed || pages.concat([[]]);
  }
  return { pages };
}

/* ============================= render: invoice ============================= */
function renderInvoicePreview() {
  const paper = doc.paper === 'A5' ? 'A5' : 'A4';
  const [W, H] = PAPER[paper];
  const layout = paginate(paper, W, H);
  pagesEl.innerHTML = '';
  mounted = [];
  const hidden = doc.design.hidden || [];
  layout.pages.forEach((indices, pi) => {
    const { sheet, body } = buildSheetShell(paper, pi + 1, layout.pages.length);
    const isLast = pi === layout.pages.length - 1;
    const totalsOnly = isLast && layout.pages.length > 1 && !indices.length;
    if (pi === 0) {
      if (!hidden.includes('head')) body.append(decorate(buildDocHead(), 'head', 'Header', ui.design));
      if (!hidden.includes('parties')) body.append(decorate(buildBillMeta(), 'parties', 'Bill to', ui.design));
    } else if (!totalsOnly) {
      body.append(contHead(pi + 1, layout.pages.length));
    }
    if (doc.items.length && !hidden.includes('items') && !totalsOnly) {
      const wrap = el('div', 'items-wrap');
      wrap.append(buildItemsTable(indices));
      body.append(decorate(wrap, 'items', 'Items', ui.design));
    } else if (pi === 0) {
      body.append(decorate(el('div', 'empty-items', 'No items yet — add your first line item.'), 'items', 'Items', ui.design));
    }
    if (isLast) body.append(buildLastFlow(ui.design));
    mount(sheet, W, H);
    if (ui.design) attachDesign(sheet, W);
  });
  updateStageMeta(layout.pages.length);
}

/* ============================= render: receipt ============================= */
function receiptHeaderMarkup(p) {
  const style = headerStyle();
  const logo = p.logoId ? memImages.get(p.logoId) : '';
  const name = esc(p.companyName || 'Your Company');
  const phoneMail = [p.phone, p.email].filter(Boolean).map(esc).join(' · ');
  const contact = [p.address1, p.address2, phoneMail].filter(Boolean).map(esc);
  const tin = p.tin ? `TIN ${esc(p.tin)}` : '';
  const img = logo ? `<img class="rc-logo" src="${logo}" alt="">` : '';
  const contactLines = contact.length ? `<div class="rc-h-cont">${contact.join('<br>')}</div>` : '';
  if (style === 'minimal') {
    return `<div class="rc-head rc-h-min">
      <div class="rc-h-row">${img}<div class="rc-h-name">${name}</div></div>
      ${contactLines}
      ${tin ? `<div class="rc-h-cont">${tin}</div>` : ''}
    </div><div class="rc-h-rule"></div>`;
  }
  if (style === 'band') {
    return `<div class="rc-head rc-h-band">
      ${logo ? `<div class="rc-logo-chip">${img}</div>` : ''}
      <div class="rc-h-name">${name}</div>
      ${contactLines}
      ${tin ? `<div class="rc-h-cont">${tin}</div>` : ''}
    </div>`;
  }
  return `<div class="rc-head rc-h-center">
    ${img}
    <div class="rc-h-name">${name}</div>
    ${contactLines}
    ${tin ? `<div class="rc-h-cont">${tin}</div>` : ''}
  </div>`;
}

function receiptMarkup(compact) {
  const d = doc, o = d.receiptOpts || {}, p = biz(), T = totalsOf(d);
  const L = [];
  if (o.business) L.push(receiptHeaderMarkup(p));
  L.push('<hr>');
  L.push(`<div class="line"><span>${d.type === 'receipt' ? 'Receipt' : 'Invoice'} no.</span><b>${esc(d.number || '—')}</b></div>`);
  L.push(`<div class="line"><span>Date</span><span>${esc(fmtDate(d.issueDate))}</span></div>`);
  if (d.customer?.name) L.push(`<div class="line"><span>Customer</span><span>${esc(d.customer.name)}</span></div>`);
  if (o.items && d.items.length) {
    L.push('<hr>');
    d.items.forEach(it => {
      L.push(`<div class="prod">${esc(it.desc || 'Item')}</div>
        <div class="line sub"><span>${fmtQty(it.qty)} ${esc(it.unit || '')} × ${moneyDoc(num(it.rate))}</span><span>${moneyDoc(num(it.qty) * num(it.rate))}</span></div>`);
    });
  }
  L.push('<hr>');
  L.push(`<div class="line"><span>Subtotal</span><span>${moneyDoc(T.subtotal)}</span></div>`);
  if (o.tax && T.discount > 0) L.push(`<div class="line"><span>Discount</span><span>-${moneyDoc(T.discount)}</span></div>`);
  if (o.tax && T.tax > 0) L.push(`<div class="line"><span>${esc(d.taxLabel || 'Tax')} ${trimNum(d.taxRate)}%</span><span>${moneyDoc(T.tax)}</span></div>`);
  if (o.tax && T.shipping > 0) L.push(`<div class="line"><span>Shipping</span><span>${moneyDoc(T.shipping)}</span></div>`);
  L.push(`<div class="line b" style="font-size:1.15em;margin-top:3px"><span>TOTAL</span><span>${moneyDoc(T.total)}</span></div>`);
  if (d.status === 'Paid') L.push('<div class="c b" style="margin-top:6px;letter-spacing:.3em">*** PAID ***</div>');
  if (o.payment && (d.bank?.bankName || d.bank?.accountNo)) {
    L.push('<hr>');
    L.push('<div class="c b">Payment</div>');
    if (d.bank.bankName) L.push(`<div class="c mut">${esc(d.bank.bankName)}</div>`);
    if (d.bank.accountNo) L.push(`<div class="c mut">Acct ${esc(d.bank.accountNo)}</div>`);
    if (d.bank.accountName) L.push(`<div class="c mut">${esc(d.bank.accountName)}</div>`);
  }
  if (o.thanks) {
    L.push('<hr>');
    L.push(`<div class="c">${esc(d.notes || 'Thank you for your purchase!')}</div>`);
  }
  if (o.barcode) L.push(`<div class="barcode"></div><div class="c mut" style="font-size:9px">${esc(d.number || '')}</div>`);
  L.push('<div class="r-credit">Generated with CeejLux · Emmanuel</div>');
  return `<div class="rc ${compact ? 'rc-58' : ''}">${L.join('')}</div>`;
}

function renderReceiptPreview() {
  const w = doc.paper === '58' ? 58 : 80;
  pagesEl.innerHTML = '';
  mounted = [];
  const r = el('div', 'sheet receipt-sheet');
  r.style.width = w + 'mm';
  r.innerHTML = receiptMarkup(w <= 58);
  pagesEl.append(r);
  const hmm = Math.ceil(r.getBoundingClientRect().height / MM) + 4;
  const s = Math.min(1.5, scaleFor(w));
  const slot = el('div', 'page-slot');
  slot.style.width = (w * MM * s) + 'px';
  slot.style.height = (hmm * MM * s) + 'px';
  r.style.transform = `scale(${s})`;
  slot.append(r);
  pagesEl.innerHTML = '';
  pagesEl.append(slot);
  mounted.push({ sheet: r, slot, W: w, H: hmm });
  updateStageMeta(1);
}

/* ============================= stage meta & preview ============================= */
function updateStageMeta(count) {
  const isRc = doc.type === 'receipt';
  $('#paperLabel').textContent = isRc
    ? `Receipt · ${doc.paper === '58' ? '58' : '80'} mm thermal`
    : `${doc.paper} · ${doc.paper === 'A5' ? '148 × 210' : '210 × 297'} mm`;
  const chip = $('#pageChip');
  chip.textContent = count + ' page' + (count > 1 ? 's' : '');
  chip.hidden = isRc || count < 2;
}

function renderPreview() {
  if (!doc) return;
  try {
    if (doc.type === 'receipt') renderReceiptPreview();
    else renderInvoicePreview();
    updateSums();
    renderBlockToggles();
    updateSigMeta();
    syncSampleBanner();
    requestAnimationFrame(fit);
  } catch (e) { console.error('render error', e); }
}

/* ============================= sidebar sync ============================= */
function getPath(p) {
  const parts = p.split('.');
  let o = parts[0] === 'biz' ? biz() : doc;
  for (let i = 1; i < parts.length; i++) o = o ? o[parts[i]] : undefined;
  return o;
}
function setPath(p, v) {
  const parts = p.split('.');
  let o = parts[0] === 'biz' ? biz() : doc;
  for (let i = 1; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
  o[parts[parts.length - 1]] = v;
}

function syncSidebar() {
  $$('[data-model]').forEach(inp => {
    const v = getPath(inp.dataset.model);
    if (inp.type === 'checkbox') inp.checked = !!v;
    else inp.value = v == null ? '' : v;
  });
  $('#selCurrency').value = doc.currency || 'NGN';
  $('#selLhFit').value = biz()?.lhFit || 'cover';
  $$('#statusSeg button').forEach(b => b.classList.toggle('active', b.dataset.status === doc.status));
  $('#chkShowStatus').checked = !!doc.showStatus;
  $('#chkSigVisible').checked = !!doc.signature?.visible;
  $('#inpSigWidth').value = num(doc.signature?.w) || 29;
  const ro = { roBusiness: 'business', roItems: 'items', roTax: 'tax', roPayment: 'payment', roThanks: 'thanks', roBarcode: 'barcode' };
  Object.entries(ro).forEach(([id, k]) => { $('#' + id).checked = doc.receiptOpts?.[k] !== false; });
  updateSums();
}

function updateSums() {
  const p = biz() || {};
  $('#sumFormat').textContent = doc.type === 'receipt' ? `Receipt · ${doc.paper === '58' ? '58' : '80'} mm` : `Invoice · ${doc.paper}`;
  $('#sumDesign').textContent = templateName();
  $('#sumBiz').textContent = p.companyName || 'Business profile';
  $('#sumBill').textContent = doc.customer?.name || 'Customer';
  $('#sumDetails').textContent = doc.number || 'INV-0001';
  $('#sumItems').textContent = `${doc.items.length} item${doc.items.length === 1 ? '' : 's'}`;
  $('#sumTax').textContent = num(doc.taxRate) > 0 ? `${doc.taxLabel || 'Tax'} ${trimNum(doc.taxRate)}%` : 'No tax';
  $('#sumPay').textContent = doc.bank?.bankName || 'Bank details';
  $('#sumSig').textContent = doc.signature?.imageId ? 'Added' : 'Not added';
  $('#sumReceipt').textContent = `${doc.paper === '58' ? '58' : '80'} mm thermal`;
  const T = totalsOf(doc);
  $('#itemsCount').textContent = `${doc.items.length} item${doc.items.length === 1 ? '' : 's'}`;
  $('#itemsSubtotal').textContent = moneyDoc(T.subtotal);
}

function templateName() {
  const id = doc.design?.templateId;
  if (!id) return 'Custom design';
  return (BUILTIN_TEMPLATES.find(t => t.id === id) || S.templates.find(t => t.id === id))?.name || 'Custom design';
}

function syncDesignControls() {
  $('#selFont').value = doc.design.font || 'georgia';
  $('#selTable').value = doc.design.table || 'minimal';
  $('#selHeader').value = headerStyle();
  $('#selHeaderRc').value = headerStyle();
  $('#inpAccent').value = doc.design.accent || '#b99a4b';
  const m = doc.design.margins || { top: 36, x: 16 };
  $('#inpMarginTop').value = m.top; $('#mTopLbl').textContent = Math.round(m.top) + ' mm';
  $('#inpMarginX').value = m.x; $('#mXLbl').textContent = Math.round(m.x) + ' mm';
  renderBlockToggles();
}

/* ============================= invoice list ============================= */
function updateInvoiceCount() {
  $('#invoiceCount').textContent = Math.max(S.docs.length, doc ? 1 : 0);
}

function renderInvoicesList() {
  const list = $('#invoicesList');
  if (!S.docs.length) {
    list.innerHTML = '<div class="empty-inv">No saved invoices yet. This one saves automatically as you type.</div>';
    renderBackupNudge();
    return;
  }
  const q = ui.invQuery.trim().toLowerCase();
  const st = ui.invStatus;
  const rows = S.docs.filter(d => {
    if (st && (d.status || 'Draft') !== st) return false;
    if (!q) return true;
    const hay = [d.number, d.customerName, d.type === 'receipt' ? 'receipt' : 'invoice', ...(d.doc?.items || []).map(i => i.desc)];
    return hay.some(v => String(v || '').toLowerCase().includes(q));
  });
  if (!rows.length) list.innerHTML = '<div class="empty-inv">No invoices match this search or status.</div>';
  else list.innerHTML = rows.map(d => {
    const sym = (CURRENCIES[d.currency] || CURRENCIES.NGN).symbol;
    return `<div class="inv-card ${d.id === doc.id ? 'current' : ''}" data-open="${d.id}">
      <div class="inv-line1"><span class="inv-no">${esc(d.number || '—')}</span><span class="inv-amt">${sym}${compactMoney(d.total)}</span></div>
      <div class="inv-line2"><span>${esc(d.customerName || 'No customer')}</span><span class="badge ${esc(d.status || 'Draft')}">${esc(d.status || 'Draft')}</span></div>
      <div class="inv-line2" style="margin-top:1px"><span>${new Date(d.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span><span>${d.type === 'receipt' ? 'Receipt' : 'Invoice'}</span></div>
      <div class="row-actions">
        <button class="icon-btn" data-dup="${d.id}" title="Duplicate"><svg><use href="#i-copy"/></svg></button>
        <button class="icon-btn" data-del-inv="${d.id}" title="Delete"><svg><use href="#i-trash"/></svg></button>
      </div>
    </div>`;
  }).join('');
  renderBackupNudge();
}

function renderBackupNudge() {
  const n = $('#backupNote');
  if (!n) return;
  let txt;
  if (!S.lastBackupAt) txt = 'No backup yet — export one to keep invoices safe.';
  else {
    const days = Math.floor((Date.now() - S.lastBackupAt) / 86400000);
    txt = days <= 0 ? 'Backed up today.' : days === 1 ? 'Backed up yesterday.' : `Last backup ${days} days ago.`;
  }
  n.textContent = txt;
  n.classList.toggle('warn', !S.lastBackupAt);
}

async function openDoc(id) {
  const entry = S.docs.find(d => d.id === id);
  if (!entry) return;
  if (doc.id === id) { closeDrawer(); return; }
  saveNow();
  S.businessId = entry.businessId || S.businessId;
  doc = normalizeDoc(JSON.parse(JSON.stringify(entry.doc)));
  doc.sample = false;
  closeDrawer();
  refreshEverything();
  toast('Invoice opened');
}

function duplicateDoc(id) {
  const entry = S.docs.find(d => d.id === id);
  if (!entry) return;
  saveNow();
  const copy = normalizeDoc(JSON.parse(JSON.stringify(entry.doc)));
  copy.id = uid();
  copy.number = nextNumber();
  copy.issueDate = todayISO();
  copy.dueDate = addDays(copy.issueDate, 14);
  copy.status = 'Draft';
  copy.sample = false;
  S.businessId = entry.businessId || S.businessId;
  doc = copy;
  upsertDoc(); saveNow();
  closeDrawer();
  refreshEverything();
  toast('Duplicated as ' + doc.number);
}

function deleteDoc(id) {
  const entry = S.docs.find(d => d.id === id);
  if (!entry) return;
  if (!confirm(`Delete ${entry.number || 'this invoice'}? This cannot be undone.`)) return;
  S.docs = S.docs.filter(d => d.id !== id);
  if (doc.id === id) { doc = blankDoc(false); refreshEverything(); }
  saveNow();
  renderInvoicesList();
  toast('Deleted');
}

function newInvoice() {
  saveNow();
  doc = blankDoc(false);
  doc.businessId = S.businessId;
  closeDrawer();
  refreshEverything();
  toast('New invoice started');
}

/* ============================= signature ============================= */
let sigCv = null, sigCtx = null, sigStrokes = [], sigDrawing = false;

function initSigPad() {
  sigCv = $('#sigCanvas');
  sigCtx = sigCv.getContext('2d');
  redrawSig();
  const pos = e => { const r = sigCv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (sigCv.width / r.width), y: (e.clientY - r.top) * (sigCv.height / r.height) }; };
  sigCv.addEventListener('pointerdown', e => {
    e.preventDefault();
    sigCv.setPointerCapture(e.pointerId);
    sigDrawing = true;
    sigStrokes.push([pos(e)]);
    redrawSig();
  });
  sigCv.addEventListener('pointermove', e => {
    if (!sigDrawing) return;
    sigStrokes[sigStrokes.length - 1].push(pos(e));
    redrawSig();
  });
  const end = () => { sigDrawing = false; };
  sigCv.addEventListener('pointerup', end);
  sigCv.addEventListener('pointercancel', end);
}

function redrawSig() {
  if (!sigCtx) return;
  sigCtx.clearRect(0, 0, sigCv.width, sigCv.height);
  sigCtx.strokeStyle = '#241c0f';
  sigCtx.lineWidth = 4.2;
  sigCtx.lineCap = 'round';
  sigCtx.lineJoin = 'round';
  sigStrokes.forEach(pts => {
    if (!pts.length) return;
    sigCtx.beginPath();
    sigCtx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      sigCtx.quadraticCurveTo(q.x, q.y, (q.x + p.x) / 2, (q.y + p.y) / 2);
    }
    const l = pts[pts.length - 1];
    sigCtx.lineTo(l.x, l.y);
    sigCtx.stroke();
  });
}

function trimCanvas(src) {
  const w = src.width, h = src.height;
  const ctx = src.getContext('2d');
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = 0, maxY = 0, found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        found = true;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (!found) return null;
  const pad = 18;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

async function renderTypedSig(name) {
  try { await document.fonts.load('140px "Great Vibes"'); } catch (e) { /* system fallback */ }
  const c = document.createElement('canvas');
  c.width = 1400; c.height = 380;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241c0f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 170;
  do {
    ctx.font = `${size}px "Great Vibes", cursive`;
    size -= 10;
  } while (ctx.measureText(name).width > 1250 && size > 60);
  ctx.fillText(name, 700, 190);
  return trimCanvas(c);
}

function useDrawnSignature() {
  if (!sigStrokes.some(s => s.length > 1)) return toast('Draw your signature first');
  const url = trimCanvas(sigCv);
  if (!url) return toast('Draw your signature first');
  addSignature(url, 'Drawn signature');
}

async function useTypedSignature() {
  const name = ($('#inpSigType').value || '').trim();
  if (!name) return toast('Type a name first');
  const url = await renderTypedSig(name);
  if (url) addSignature(url, name);
}

async function addSignature(url, name) {
  const imgId = 'sig-' + uid();
  memImages.set(imgId, url);
  try { await idbPut(imgId, url); } catch (e) { /* keep in memory */ }
  S.signatures.unshift({ id: uid(), name: name || 'Signature', imageId: imgId });
  doc.signature.imageId = imgId;
  doc.signature.visible = true;
  doc.signature.caption = doc.signature.caption || name || '';
  $('#chkSigVisible').checked = true;
  renderSavedSigs();
  renderPreview();
  scheduleSave();
  toast('Signature added');
}

function renderSavedSigs() {
  const box = $('#savedSigs');
  if (!S.signatures.length) { box.innerHTML = '<span class="empty-sigs">No saved signatures yet — draw, type or upload one above.</span>'; return; }
  box.innerHTML = S.signatures.map(s => `<div class="sig-thumb ${doc.signature?.imageId === s.imageId ? 'active' : ''}" data-sig="${esc(s.imageId)}" title="${esc(s.name)}">
      <img src="${memImages.get(s.imageId) || ''}" alt="">
      <button class="x" data-sigdel="${esc(s.id)}" title="Remove">×</button>
    </div>`).join('');
}

async function fileToDataURL(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
async function downscale(src, maxW, quality) {
  const img = await loadImg(src);
  const s = Math.min(1, maxW / img.naturalWidth);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
async function prepLogo(src, maxW) {
  const img = await loadImg(src);
  const s = Math.min(1, maxW / img.naturalWidth);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
async function cleanSignatureImage(src) {
  const img = await loadImg(src);
  const s = Math.min(1, 1000 / img.naturalWidth);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (l > 236) d[i + 3] = 0;
    else if (l > 214) d[i + 3] = Math.round(d[i + 3] * (236 - l) / 22);
  }
  ctx.putImageData(id, 0, 0);
  return trimCanvas(c);
}

/* ============================= design mode ============================= */
const BUILTIN_TEMPLATES = [{ id: 'studio', name: 'Studio Default', design: { font: 'georgia', table: 'minimal', accent: '#b99a4b', layout: {}, hidden: [], margins: { top: 36, x: 16 } } }];
const BLOCKS = [['head', 'Header'], ['parties', 'Bill to & details'], ['items', 'Items table'], ['totals', 'Totals'], ['payment', 'Payment & notes']];

function layoutFor(key) {
  if (key === 'signature') { doc.signature.pos = doc.signature.pos || { x: 0, y: 0 }; return doc.signature.pos; }
  doc.design.layout = doc.design.layout || {};
  if (!doc.design.layout[key]) doc.design.layout[key] = { x: 0, y: 0 };
  return doc.design.layout[key];
}
function applyLayout(node, key) {
  const L = layoutFor(key);
  if (L.x || L.y) node.style.transform = `translate(${L.x}mm,${L.y}mm)`;
}

function setDesign(v) {
  if (doc.type === 'receipt') v = false;
  ui.design = v;
  document.querySelector('.stage').classList.toggle('stage-design', v);
  $('#designControls').hidden = !v;
  if (v) $('#cardDesign').classList.add('open');
  $('#btnPreview').classList.toggle('active', !v);
  $('#btnDesign').classList.toggle('active', v);
  $('#btnEditDesign').classList.toggle('active', v);
  $('#btnEditDesign').innerHTML = v ? '<svg><use href="#i-check"/></svg> Done designing' : '<svg><use href="#i-layout"/></svg> Edit design';
  renderPreview();
}

let drag = null;
function attachDesign(sheetEl, W) {
  sheetEl.addEventListener('pointerdown', e => {
    if (!ui.design) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const blk = e.target.closest('[data-block]');
    if (!blk) return;
    if (e.target.closest('.block-toolbar')) return;
    e.preventDefault();
    const sr = sheetEl.getBoundingClientRect();
    const L = layoutFor(blk.dataset.block);
    drag = { blk, pxmm: sr.width / W, sx: e.clientX, sy: e.clientY, ox: L.x || 0, oy: L.y || 0, moved: false };
    sheetEl.setPointerCapture(e.pointerId);
    $$('.sheet [data-block].selected', pagesEl).forEach(s => s.classList.remove('selected'));
    blk.classList.add('selected', 'dragging');
  });
}
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = (e.clientX - drag.sx) / drag.pxmm;
  const dy = (e.clientY - drag.sy) / drag.pxmm;
  const nx = Math.round((drag.ox + dx) * 2) / 2;
  const ny = Math.round((drag.oy + dy) * 2) / 2;
  if (Math.abs(nx - drag.ox) > 0.1 || Math.abs(ny - drag.oy) > 0.1) drag.moved = true;
  const L = layoutFor(drag.blk.dataset.block);
  L.x = nx; L.y = ny;
  drag.blk.style.transform = `translate(${nx}mm,${ny}mm)`;
  if (drag.blk.dataset.block === 'signature') requestAnimationFrame(updateSigMeta);
});
document.addEventListener('pointerup', () => {
  if (!drag) return;
  drag.blk.classList.remove('dragging');
  if (drag.moved) scheduleSave();
  drag = null;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.design) setDesign(false); });

function renderBlockToggles() {
  const box = $('#blockToggles');
  if (!box) return;
  const hidden = doc.design.hidden || [];
  box.innerHTML = BLOCKS.map(([k, l]) => `<label class="toggle-row"><span>${l}</span><input type="checkbox" class="switch" data-blk="${k}" ${hidden.includes(k) ? '' : 'checked'}></label>`).join('');
}

function buildAccentRow() {
  const ACCENTS = ['#b99a4b', '#9a7c35', '#7c622a', '#3a2f19', '#8a3b2e', '#3d6b4f', '#3d5f80'];
  const row = $('#accentRow');
  row.innerHTML = ACCENTS.map(c => `<button class="sw" data-c="${c}" style="background:${c}" title="${c}"></button>`).join('');
  row.addEventListener('click', e => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    $$('.sw', row).forEach(s => s.classList.toggle('active', s === b));
    doc.design.accent = b.dataset.c;
    customDesign();
  });
}

function customDesign() {
  doc.design.templateId = '';
  const sel = $('#selTemplate');
  if (sel) sel.value = '';
  $('#btnDelTemplate').style.display = 'none';
  syncDesignControls();
  schedulePreview(); scheduleSave();
  updateSums();
}

function buildTemplateSelect() {
  const sel = $('#selTemplate');
  const cur = doc.design.templateId || '';
  sel.innerHTML = '<option value="">Custom (this invoice)</option>' +
    '<optgroup label="Built-in">' + BUILTIN_TEMPLATES.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('') + '</optgroup>' +
    (S.templates.length ? '<optgroup label="My templates">' + S.templates.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('') + '</optgroup>' : '');
  sel.value = cur;
  $('#btnDelTemplate').style.display = S.templates.some(t => t.id === cur) ? '' : 'none';
}

function applyTemplate() {
  const v = $('#selTemplate').value;
  if (!v) { doc.design.templateId = ''; updateSums(); return; }
  const t = BUILTIN_TEMPLATES.find(x => x.id === v) || S.templates.find(x => x.id === v);
  if (!t) return;
  doc.design = Object.assign(DEFAULT_DESIGN(), JSON.parse(JSON.stringify(t.design)), { templateId: v });
  syncDesignControls();
  renderPreview();
  scheduleSave();
  updateSums();
}

function saveTemplate() {
  const name = prompt('Template name', templateName() === 'Custom design' ? 'My template' : templateName());
  if (!name) return;
  const design = JSON.parse(JSON.stringify(doc.design));
  delete design.templateId;
  const t = { id: uid(), name, design };
  S.templates.push(t);
  doc.design.templateId = t.id;
  buildTemplateSelect();
  updateSums();
  saveNow();
  toast(`Template “${name}” saved`);
}

function deleteTemplate() {
  const id = doc.design.templateId;
  const t = S.templates.find(x => x.id === id);
  if (!t) return;
  if (!confirm(`Delete template “${t.name}”?`)) return;
  S.templates = S.templates.filter(x => x.id !== id);
  doc.design.templateId = '';
  buildTemplateSelect();
  updateSums();
  saveNow();
  toast('Template deleted');
}

/* ============================= signature meta ============================= */
function updateSigMeta() {
  const s = doc.signature || {};
  const W = doc.paper === 'A5' ? 148 : (doc.paper === '80' ? 80 : doc.paper === '58' ? 58 : 210);
  const bw = W - 2 * num(doc.design.margins.x);
  $('#sigWidthLbl').textContent = Math.round(bw * (num(s.w) || 29) / 100) + ' mm';
  $('#inpSigWidth').value = num(s.w) || 29;
  const sheet = pagesEl.querySelector('.sheet');
  const sig = sheet && sheet.querySelector('.sig');
  if (sheet && sig) {
    const sr = sheet.getBoundingClientRect(), r = sig.getBoundingClientRect();
    const pxmm = sr.width / W;
    $('#sigPos').textContent = `X ${Math.round((r.left - sr.left) / pxmm)} mm · Y ${Math.round((r.top - sr.top) / pxmm)} mm`;
  } else {
    $('#sigPos').textContent = 'not on this page';
  }
}

/* ============================= export ============================= */
function busy(on, text) {
  $('#busy').hidden = !on;
  if (text) $('#busyText').textContent = text;
}
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

function pdfFileName() {
  const slug = v => String(v || '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 48);
  const base = slug(doc.number) || 'invoice';
  const who = slug(doc.customer?.name);
  const kind = doc.type === 'receipt' ? '-receipt' : '';
  const date = String(doc.issueDate || todayISO()).slice(0, 10);
  return [base + kind, who, date].filter(Boolean).join('-') + '.pdf';
}

async function buildPdf() {
  if (!window.html2canvas || !window.jspdf) throw new Error('pdf-tools');
  if (ui.design) setDesign(false);
  if (!mounted.length) return null;
  await document.fonts.ready;
  const root = el('div');
  root.id = 'exportRoot';
  document.body.append(root);
  try {
    const clones = mounted.map(m => {
      const c = m.sheet.cloneNode(true);
      c.style.transform = 'none';
      c.style.position = 'relative';
      c.style.boxShadow = 'none';
      c.querySelectorAll('.block-tag,.block-toolbar').forEach(n => n.remove());
      root.append(c);
      return c;
    });
    const { jsPDF } = window.jspdf;
    const fmt = doc.type === 'receipt'
      ? [mounted[0].W, mounted[0].H]
      : (doc.paper === 'A5' ? [148, 210] : [210, 297]);
    let pdf = null;
    for (let i = 0; i < clones.length; i++) {
      busy(true, `Rendering page ${i + 1} of ${clones.length}…`);
      const canvas = await html2canvas(clones[i], { scale: 2.2, backgroundColor: '#ffffff', useCORS: true, logging: false });
      const img = canvas.toDataURL('image/jpeg', 0.93);
      if (!pdf) pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: fmt });
      else pdf.addPage(fmt);
      pdf.addImage(img, 'JPEG', 0, 0, fmt[0], fmt[1]);
    }
    return { pdf, name: pdfFileName() };
  } finally {
    root.remove();
  }
}

async function downloadPdf() {
  busy(true, 'Preparing pages…');
  try {
    const res = await buildPdf();
    if (!res) return;
    res.pdf.save(res.name);
    toast('PDF downloaded');
  } catch (e) {
    console.error(e);
    toast(e.message === 'pdf-tools' ? 'PDF tools not loaded — reload the page and retry.' : 'Could not create the PDF — please try again.');
  } finally {
    busy(false);
  }
}

function shareText() {
  const kind = doc.type === 'receipt' ? 'Receipt' : 'Invoice';
  const no = String(doc.number || '').trim();
  const who = String(doc.customer?.name || '').trim();
  return [kind, no, who && `for ${who}`].filter(Boolean).join(' ');
}

async function sharePdf() {
  busy(true, 'Preparing PDF…');
  try {
    const res = await buildPdf();
    if (!res) return;
    const file = new File([res.pdf.output('blob')], res.name, { type: 'application/pdf', lastModified: Date.now() });
    busy(false);
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `CeejLux · ${shareText()}`, text: shareText() });
        toast('Shared');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        console.warn(e);
      }
    }
    res.pdf.save(res.name);
    toast('Sharing isn’t available in this browser — PDF downloaded instead');
  } catch (e) {
    console.error(e);
    toast(e.message === 'pdf-tools' ? 'PDF tools not loaded — reload the page and retry.' : 'Could not create the PDF — please try again.');
  } finally {
    busy(false);
  }
}

function printDoc() {
  if (ui.design) setDesign(false);
  if (!mounted.length) return;
  const fmt = doc.type === 'receipt'
    ? `${mounted[0].W}mm ${Math.ceil(mounted[0].H)}mm`
    : (doc.paper === 'A5' ? '148mm 210mm' : '210mm 297mm');
  let st = $('#printPage');
  if (!st) { st = el('style'); st.id = 'printPage'; document.head.append(st); }
  st.textContent = `@media print{@page{size:${fmt};margin:0}}`;
  setTimeout(() => window.print(), 80);
}

function exportJson() {
  saveNow();
  const data = {
    app: 'ceejlux-invoice-studio', version: 1, exportedAt: new Date().toISOString(),
    settings: { businessId: S.businessId, profiles: S.profiles, customers: S.customers, templates: S.templates, signatures: S.signatures },
    docs: S.docs, current: doc, images: Object.fromEntries(memImages),
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ceejlux-backup-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  S.lastBackupAt = Date.now();
  saveNow();
  renderBackupNudge();
  toast('Backup downloaded');
}

async function importJson(file) {
  const text = await file.text();
  let data;
  try { data = JSON.parse(text); } catch (e) { return toast('That file is not valid JSON.'); }
  if (!data || data.app !== 'ceejlux-invoice-studio') return toast('That is not a CeejLux backup file.');
  if (!confirm('Importing replaces your saved invoices, profiles and signatures on this device. Continue?')) return;
  try {
    for (const [id, val] of Object.entries(data.images || {})) {
      memImages.set(id, val);
      try { await idbPut(id, val); } catch (e) { /* ignore */ }
    }
    const s = data.settings || {};
    S.profiles = s.profiles || [];
    S.businessId = s.businessId || S.profiles[0]?.id;
    S.customers = s.customers || [];
    S.templates = s.templates || [];
    S.signatures = s.signatures || [];
    S.docs = data.docs || [];
    S.lastBackupAt = null;
    doc = normalizeDoc(data.current || blankDoc(false));
    doc.sample = false;
    if (!S.profiles.length) seedData();
    refreshEverything();
    saveNow();
    toast('Backup imported');
  } catch (e) {
    console.error(e);
    toast('Import failed — the file may be damaged.');
  }
}

/* ============================= refresh ============================= */
function refreshEverything() {
  normalizeDoc(doc);
  document.body.classList.toggle('mode-receipt', doc.type === 'receipt');
  syncChips();
  buildBusinessSelect();
  buildCustomerSelect();
  buildTemplateSelect();
  renderLhCard();
  syncSidebar();
  syncDesignControls();
  renderItemsEditor();
  renderSavedSigs();
  renderPreview();
  updateInvoiceCount();
  renderBackupNudge();
  if (ui.design && doc.type === 'receipt') setDesign(false);
}

function syncChips() {
  const rc = doc.type === 'receipt';
  $$('#chipsInvoice .chip').forEach(c => c.classList.toggle('active', c.dataset.paper === doc.paper));
  $$('#chipsReceipt .chip').forEach(c => c.classList.toggle('active', c.dataset.paper === doc.paper));
  $('#segInvoice').classList.toggle('active', !rc);
  $('#segReceipt').classList.toggle('active', rc);
  $('#chipsInvoice').hidden = rc;
  $('#chipsReceipt').hidden = !rc;
  $('#cardReceipt').hidden = !rc;
  $('#btnDesign').disabled = rc;
  if (rc) $('#chipsReceipt').querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.paper === doc.paper));
}

function setType(t) {
  if (t === 'receipt' && doc.type !== 'receipt') {
    doc.prevPaper = doc.paper;
    doc.paper = (doc.paper === '58' || doc.paper === '80') ? doc.paper : '80';
    doc.type = 'receipt';
    if (ui.design) setDesign(false);
  } else if (t === 'invoice' && doc.type !== 'invoice') {
    doc.type = 'invoice';
    doc.paper = (doc.prevPaper === 'A5') ? 'A5' : 'A4';
  }
  document.body.classList.toggle('mode-receipt', doc.type === 'receipt');
  syncChips();
  syncSidebar();
  renderPreview();
  scheduleSave();
}

function setPaper(p) {
  doc.paper = p;
  syncChips();
  renderPreview();
  scheduleSave();
}

/* ============================= items editor ============================= */
function renderItemsEditor() {
  const box = $('#itemsEditor');
  if (!box) return;
  box.innerHTML = '';
  doc.items.forEach((it, i) => {
    const row = el('div', 'item-row');
    row.dataset.i = i;
    row.innerHTML = `<div class="ir-head">
        <span class="ir-num">${i + 1}</span>
        <div class="cell ir-desc"><input type="text" data-f="desc" placeholder="Item description" value="${esc(it.desc)}"></div>
        <span class="ir-total">${moneyDoc(num(it.qty) * num(it.rate))}</span>
        <button class="del-item" data-del="${i}" title="Remove item"><svg><use href="#i-trash"/></svg></button>
      </div>
      <div class="ir-grid">
        <div class="cell"><span class="lbl">Qty</span><input type="number" min="0" step="1" data-f="qty" value="${esc(it.qty)}"></div>
        <div class="cell"><span class="lbl">Unit</span><input type="text" data-f="unit" value="${esc(it.unit || '')}" placeholder="unit"></div>
        <div class="cell"><span class="lbl">Rate</span><input type="number" min="0" step="0.01" data-f="rate" value="${esc(it.rate)}"></div>
        <div class="cell"><span class="lbl">Amount</span><div class="ir-amount ir-amt">${moneyDoc(num(it.qty) * num(it.rate))}</div></div>
      </div>
      <div class="ir-note cell"><input type="text" data-f="note" value="${esc(it.note || '')}" placeholder="Optional note for the client"></div>`;
    box.append(row);
  });
  updateItemsSummary();
}

function updateItemsSummary() {
  const T = totalsOf(doc);
  $('#itemsCount').textContent = `${doc.items.length} item${doc.items.length === 1 ? '' : 's'}`;
  $('#itemsSubtotal').textContent = moneyDoc(T.subtotal);
  $('#sumItems').textContent = `${doc.items.length} item${doc.items.length === 1 ? '' : 's'}`;
  $('#sumTax').textContent = num(doc.taxRate) > 0 ? `${doc.taxLabel || 'Tax'} ${trimNum(doc.taxRate)}%` : 'No tax';
}

/* ============================= select builders ============================= */
function buildBusinessSelect() {
  const sel = $('#selBusiness');
  sel.innerHTML = S.profiles.map(p => `<option value="${p.id}">${esc(p.companyName || p.name || 'Business')}</option>`).join('');
  sel.value = S.businessId;
}

function buildCustomerSelect() {
  const sel = $('#selCustomer');
  sel.innerHTML = '<option value="">— Saved customers —</option>' +
    S.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  sel.value = doc.customerId && S.customers.some(c => c.id === doc.customerId) ? doc.customerId : '';
}

function renderLhCard() {
  const p = biz() || {};
  const img = p.letterheadId ? memImages.get(p.letterheadId) : null;
  const th = $('#lhThumb');
  th.style.backgroundImage = img ? `url("${img}")` : '';
  th.innerHTML = img ? '' : '<span>No<br>letterhead</span>';
  $('#lhTitle').textContent = img ? (p.companyName || 'Letterhead') : 'Upload your letterhead';
  $('#lhMeta').textContent = img ? 'A4 letterhead · stored on this device only' : 'A4 image · PNG or JPG · stays on this device';
  $('#btnLhRemove').hidden = !img;
  $('#selLhFit').value = p.lhFit || 'cover';

  const logo = p.logoId ? memImages.get(p.logoId) : null;
  const lt = $('#logoThumb');
  lt.style.backgroundImage = logo ? `url("${logo}")` : '';
  lt.innerHTML = logo ? '' : '<span>No<br>logo</span>';
  $('#logoTitle').textContent = logo ? (p.companyName || 'Logo') : 'Upload your logo';
  $('#logoMeta').textContent = logo ? 'Shown in the header · stored on this device only' : 'PNG or JPG · shown in the page header';
  $('#btnLogoRemove').hidden = !logo;
}

/* ============================= drawer ============================= */
function openDrawer() {
  renderInvoicesList();
  $('#drawerBackdrop').hidden = false;
  $('#invoicesDrawer').hidden = false;
  drawerOpen = true;
}
function closeDrawer() {
  $('#drawerBackdrop').hidden = true;
  $('#invoicesDrawer').hidden = true;
  drawerOpen = false;
}

/* ============================= events ============================= */
function bindEvents() {
  /* accordions */
  $$('.card-head[data-accordion]').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
  ['cardFormat', 'cardBusiness', 'cardItems'].forEach(id => $('#' + id)?.classList.add('open'));

  /* format */
  $('#segInvoice').onclick = () => setType('invoice');
  $('#segReceipt').onclick = () => setType('receipt');
  $$('#chipsInvoice .chip').forEach(c => c.onclick = () => setPaper(c.dataset.paper));
  $$('#chipsReceipt .chip').forEach(c => c.onclick = () => setPaper(c.dataset.paper));
  const RO = { roBusiness: 'business', roItems: 'items', roTax: 'tax', roPayment: 'payment', roThanks: 'thanks', roBarcode: 'barcode' };
  Object.entries(RO).forEach(([id, k]) => {
    $('#' + id).onchange = e => { doc.receiptOpts[k] = e.target.checked; renderPreview(); scheduleSave(); };
  });

  /* design */
  $('#btnEditDesign').onclick = () => setDesign(!ui.design);
  $('#btnDesign').onclick = () => setDesign(true);
  $('#btnPreview').onclick = () => setDesign(false);
  $('#selFont').onchange = e => { doc.design.font = e.target.value; customDesign(); };
  $('#selTable').onchange = e => { doc.design.table = e.target.value; customDesign(); };
  $('#selHeader').onchange = e => { doc.design.header = e.target.value; customDesign(); };
  $('#selHeaderRc').onchange = e => { doc.design.header = e.target.value; syncDesignControls(); renderPreview(); scheduleSave(); };
  $('#inpAccent').oninput = e => { doc.design.accent = e.target.value; customDesign(); };
  $('#selTemplate').onchange = applyTemplate;
  $('#btnSaveTemplate').onclick = saveTemplate;
  $('#btnDelTemplate').onclick = deleteTemplate;
  $('#btnResetLayout').onclick = () => {
    doc.design.layout = {};
    doc.design.margins = { top: 36, x: 16 };
    doc.signature.pos = { x: 0, y: 0 };
    syncDesignControls();
    renderPreview();
    scheduleSave();
    toast('Positions reset');
  };
  $('#inpMarginTop').oninput = e => { doc.design.margins.top = +e.target.value; $('#mTopLbl').textContent = e.target.value + ' mm'; customDesign(); };
  $('#inpMarginX').oninput = e => { doc.design.margins.x = +e.target.value; $('#mXLbl').textContent = e.target.value + ' mm'; customDesign(); };

  /* business */
  $('#selBusiness').onchange = e => {
    S.businessId = e.target.value;
    renderLhCard();
    syncSidebar();
    buildBusinessSelect();
    renderPreview();
    scheduleSave();
  };
  $('#btnNewBusiness').onclick = () => {
    const name = prompt('New business name');
    if (!name) return;
    const p = { id: uid(), name, companyName: name, tagline: '', address1: '', address2: '', phone: '', email: '', tin: '', rc: '', letterheadId: null, logoId: null, lhFit: 'cover' };
    S.profiles.push(p);
    S.businessId = p.id;
    buildBusinessSelect();
    renderLhCard();
    syncSidebar();
    renderPreview();
    scheduleSave();
    toast('Business profile created');
  };
  $('#btnDeleteBusiness').onclick = () => {
    if (S.profiles.length < 2) return toast('Keep at least one business profile');
    const p = biz();
    if (!confirm(`Delete the profile “${p.companyName || p.name}”?`)) return;
    S.profiles = S.profiles.filter(x => x.id !== p.id);
    S.businessId = S.profiles[0].id;
    buildBusinessSelect();
    renderLhCard();
    syncSidebar();
    renderPreview();
    scheduleSave();
  };
  $('#btnLhPick').onclick = () => $('#lhFile').click();
  $('#lhFile').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    toast('Adding letterhead…');
    try {
      const raw = await fileToDataURL(f);
      const data = await downscale(raw, 1800, 0.87);
      const id = 'lh-' + uid();
      memImages.set(id, data);
      try { await idbPut(id, data); } catch (err) { /* memory only */ }
      biz().letterheadId = id;
      renderLhCard();
      renderPreview();
      scheduleSave();
      toast('Letterhead added');
    } catch (err) { console.error(err); toast('Could not read that image'); }
  };
  $('#btnLhRemove').onclick = () => {
    if (!confirm('Remove this letterhead?')) return;
    biz().letterheadId = null;
    renderLhCard();
    renderPreview();
    scheduleSave();
  };
  $('#selLhFit').onchange = e => { biz().lhFit = e.target.value; renderPreview(); scheduleSave(); };
  $('#btnLogoPick').onclick = () => $('#logoFile').click();
  $('#logoFile').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    toast('Adding logo…');
    try {
      const raw = await fileToDataURL(f);
      const data = await prepLogo(raw, 640);
      const id = 'logo-' + uid();
      memImages.set(id, data);
      try { await idbPut(id, data); } catch (err) { /* memory only */ }
      biz().logoId = id;
      renderLhCard();
      renderPreview();
      scheduleSave();
      toast('Logo added');
    } catch (err) { console.error(err); toast('Could not read that image'); }
  };
  $('#btnLogoRemove').onclick = () => {
    if (!confirm('Remove this logo?')) return;
    biz().logoId = null;
    renderLhCard();
    renderPreview();
    scheduleSave();
  };

  /* bill to */
  $('#selCustomer').onchange = e => {
    const c = S.customers.find(x => x.id === e.target.value);
    if (!c) { doc.customerId = null; return; }
    doc.customerId = c.id;
    doc.customer = { name: c.name, address1: c.address1 || '', address2: c.address2 || '', phone: c.phone || '', email: c.email || '' };
    syncSidebar();
    renderPreview();
    scheduleSave();
  };
  $('#btnSaveCustomer').onclick = () => {
    const current = (doc.customer?.name || '').trim();
    const name = prompt('Save customer as', current || 'Customer');
    if (!name) return;
    let rec = doc.customerId ? S.customers.find(c => c.id === doc.customerId) : null;
    if (!rec) { rec = { id: uid() }; S.customers.push(rec); }
    Object.assign(rec, doc.customer, { name });
    doc.customer.name = name;
    doc.customerId = rec.id;
    buildCustomerSelect();
    syncSidebar();
    scheduleSave();
    toast(`Customer “${name}” saved`);
  };
  $('#btnDeleteCustomer').onclick = () => {
    const id = doc.customerId || $('#selCustomer').value;
    const rec = S.customers.find(c => c.id === id);
    if (!rec) return toast('No saved customer selected');
    if (!confirm(`Delete saved customer “${rec.name}”?`)) return;
    S.customers = S.customers.filter(c => c.id !== id);
    doc.customerId = null;
    buildCustomerSelect();
    scheduleSave();
    toast('Customer removed');
  };

  /* details */
  $$('#statusSeg button').forEach(b => b.onclick = () => {
    doc.status = b.dataset.status;
    $$('#statusSeg button').forEach(x => x.classList.toggle('active', x === b));
    renderPreview();
    scheduleSave();
  });
  $('#selCurrency').onchange = e => { doc.currency = e.target.value; renderPreview(); scheduleSave(); };
  $('#chkShowStatus').onchange = e => { doc.showStatus = e.target.checked; renderPreview(); scheduleSave(); };

  /* items */
  $('#btnAddItem').onclick = () => {
    doc.items.push({ id: uid(), desc: '', note: '', qty: 1, unit: '', rate: 0 });
    renderItemsEditor();
    renderPreview();
    scheduleSave();
    const rows = $$('.item-row');
    rows[rows.length - 1]?.querySelector('input[data-f="desc"]')?.focus();
  };
  $('#itemsEditor').addEventListener('input', e => {
    const inp = e.target.closest('input[data-f]');
    if (!inp) return;
    const row = inp.closest('.item-row');
    const i = +row.dataset.i;
    const f = inp.dataset.f;
    if (!doc.items[i]) return;
    doc.items[i][f] = (f === 'qty' || f === 'rate') ? num(inp.value) : inp.value;
    const amt = num(doc.items[i].qty) * num(doc.items[i].rate);
    const t = row.querySelector('.ir-total'); if (t) t.textContent = moneyDoc(amt);
    const a = row.querySelector('.ir-amt'); if (a) a.textContent = moneyDoc(amt);
    updateItemsSummary();
    schedulePreview();
    scheduleSave();
  });
  $('#itemsEditor').addEventListener('click', e => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    doc.items.splice(+b.dataset.del, 1);
    if (!doc.items.length) doc.items.push({ id: uid(), desc: '', note: '', qty: 1, unit: '', rate: 0 });
    renderItemsEditor();
    renderPreview();
    scheduleSave();
  });

  /* generic model inputs */
  $$('[data-model]').forEach(inp => {
    const evt = (inp.tagName === 'SELECT' || inp.type === 'date' || inp.type === 'checkbox') ? 'change' : 'input';
    inp.addEventListener(evt, () => {
      let v = inp.type === 'checkbox' ? inp.checked : inp.value;
      if (inp.hasAttribute('data-num')) v = num(v);
      setPath(inp.dataset.model, v);
      if (inp.dataset.model === 'biz.companyName') {
        const p = biz(); if (p) p.name = v;
        buildBusinessSelect();
        renderLhCard();
      }
      schedulePreview();
      scheduleSave();
    });
  });

  /* design block toggles */
  $('#blockToggles').addEventListener('change', e => {
    const c = e.target.closest('[data-blk]');
    if (!c) return;
    const k = c.dataset.blk;
    doc.design.hidden = (doc.design.hidden || []).filter(x => x !== k);
    if (!c.checked) doc.design.hidden.push(k);
    renderPreview();
    scheduleSave();
  });

  /* signature */
  $$('#sigTabs button').forEach(b => b.onclick = () => {
    $$('#sigTabs button').forEach(x => x.classList.toggle('active', x === b));
    $$('[data-sigpanel]').forEach(p => p.hidden = p.dataset.sigpanel !== b.dataset.sigtab);
  });
  $('#btnSigUndo').onclick = () => { sigStrokes.pop(); redrawSig(); };
  $('#btnSigClear').onclick = () => { sigStrokes = []; redrawSig(); };
  $('#btnSigSave').onclick = useDrawnSignature;
  $('#inpSigType').oninput = e => { $('#sigTypePreview').textContent = e.target.value || 'A. Adebayo'; };
  $('#btnUseTyped').onclick = useTypedSignature;
  $('#sigUpload').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const raw = await fileToDataURL(f);
      const cleaned = await cleanSignatureImage(raw);
      if (!cleaned) return toast('No signature found in that image');
      addSignature(cleaned, 'Uploaded signature');
    } catch (err) { console.error(err); toast('Could not read that image'); }
  };
  $('#chkSigVisible').onchange = e => { doc.signature.visible = e.target.checked; renderPreview(); scheduleSave(); };
  $('#inpSigWidth').oninput = e => {
    doc.signature.w = +e.target.value;
    const W = doc.paper === 'A5' ? 148 : 210;
    const bw = W - 2 * num(doc.design.margins.x);
    $('#sigWidthLbl').textContent = Math.round(bw * doc.signature.w / 100) + ' mm';
    schedulePreview();
    scheduleSave();
  };
  $('#btnSigReset').onclick = () => { doc.signature.pos = { x: 0, y: 0 }; renderPreview(); scheduleSave(); };
  $('#savedSigs').addEventListener('click', e => {
    const del = e.target.closest('[data-sigdel]');
    if (del) {
      e.stopPropagation();
      const rec = S.signatures.find(s => s.id === del.dataset.sigdel);
      if (!rec || !confirm('Remove this saved signature?')) return;
      S.signatures = S.signatures.filter(s => s.id !== rec.id);
      if (doc.signature.imageId === rec.imageId) doc.signature.imageId = null;
      renderSavedSigs();
      renderPreview();
      scheduleSave();
      return;
    }
    const th = e.target.closest('[data-sig]');
    if (th) {
      doc.signature.imageId = th.dataset.sig;
      doc.signature.visible = true;
      $('#chkSigVisible').checked = true;
      renderSavedSigs();
      renderPreview();
      scheduleSave();
    }
  });

  /* hide block from canvas */
  pagesEl.addEventListener('click', e => {
    const h = e.target.closest('[data-hide]');
    if (!h) return;
    const k = h.dataset.hide;
    doc.design.hidden = doc.design.hidden || [];
    if (!doc.design.hidden.includes(k)) doc.design.hidden.push(k);
    renderPreview();
    scheduleSave();
  });

  /* app actions */
  $('#btnInvoices').onclick = openDrawer;
  $('#btnDrawerClose').onclick = closeDrawer;
  $('#drawerBackdrop').onclick = closeDrawer;
  $('#btnNewInvoice').onclick = newInvoice;
  $('#invSearch').oninput = e => { ui.invQuery = e.target.value; renderInvoicesList(); };
  $('#invFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    ui.invStatus = b.dataset.status;
    $$('#invFilters .inv-filter').forEach(x => x.classList.toggle('active', x === b));
    renderInvoicesList();
  });
  $('#btnBackupNow').onclick = exportJson;
  $('#invoicesList').addEventListener('click', e => {
    const dup = e.target.closest('[data-dup]');
    if (dup) { e.stopPropagation(); duplicateDoc(dup.dataset.dup); return; }
    const del = e.target.closest('[data-del-inv]');
    if (del) { e.stopPropagation(); deleteDoc(del.dataset.delInv); return; }
    const card = e.target.closest('[data-open]');
    if (card) openDoc(card.dataset.open);
  });

  $('#btnReset').onclick = () => {
    if (!confirm('Clear this invoice? Saved invoices and your business profile stay.')) return;
    saveNow();
    doc = blankDoc(false);
    refreshEverything();
    toast('Invoice cleared');
  };
  $('#btnPrint').onclick = printDoc;
  $('#btnShare').onclick = sharePdf;
  $('#btnPdf').onclick = downloadPdf;
  $('#btnExport').onclick = exportJson;
  $('#btnImport').onclick = () => $('#fileImport').click();
  $('#fileImport').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importJson(f).catch(() => toast('Import failed'));
  };
  $('#btnStartBlank').onclick = () => {
    doc.sample = false;
    doc.customer = { name: '', address1: '', address2: '', phone: '', email: '' };
    doc.customerId = null;
    doc.items = [{ id: uid(), desc: '', note: '', qty: 1, unit: '', rate: 0 }];
    doc.notes = ''; doc.terms = '';
    doc.discountValue = 0;
    doc.signature.imageId = null;
    doc.signature.caption = '';
    doc.number = nextNumber();
    refreshEverything();
    saveNow();
    toast('Ready — fill in your details');
  };
  $('#btnDismissSample').onclick = () => { ui.sampleDismissed = true; syncSampleBanner(); };

  window.addEventListener('resize', () => requestAnimationFrame(fit));
  window.addEventListener('beforeunload', () => { upsertDoc(); saveNow(); });
}

function syncSampleBanner() {
  const show = !!(doc && doc.sample && !ui.sampleDismissed);
  $('#sampleBanner').hidden = !show;
}

/* ============================= demo signature ============================= */
async function maybeDemoSignature() {
  if (!doc || !doc.sample) return;
  if (doc.signature.imageId) return;
  if (memImages.has('sig-demo')) { doc.signature.imageId = 'sig-demo'; waitRender(); return; }
  try {
    const url = await renderTypedSig('A. Adebayo');
    if (!url) return;
    memImages.set('sig-demo', url);
    try { await idbPut('sig-demo', url); } catch (e) { /* ignore */ }
    if (!doc.signature.imageId) doc.signature.imageId = 'sig-demo';
    waitRender();
    scheduleSave();
  } catch (e) { /* fonts may not be ready */ }
}
function waitRender() {
  renderPreview();
}

/* ============================= boot ============================= */
async function boot() {
  if (navigator.storage && navigator.storage.persist) {
    try { navigator.storage.persist().catch(() => {}); } catch (e) { /* ignore */ }
  }
  try { db = await openDb(); } catch (e) { db = null; }
  if (db) {
    try { (await idbAll()).forEach(v => memImages.set(v.id, v.data)); } catch (e) { /* ignore */ }
  }

  const settings = readLS(LS.set);
  if (settings && Array.isArray(settings.profiles) && settings.profiles.length) {
    S = {
      businessId: settings.businessId || settings.profiles[0].id,
      profiles: settings.profiles,
      customers: settings.customers || [],
      templates: settings.templates || [],
      signatures: settings.signatures || [],
      docs: readLS(LS.docs) || [],
      lastBackupAt: settings.lastBackupAt || null,
    };
  } else {
    seedData();
  }

  const saved = readLS(LS.cur);
  if (saved && saved.id) doc = normalizeDoc(saved);
  else if (S.docs.length) doc = normalizeDoc(JSON.parse(JSON.stringify(S.docs[0].doc)));
  else if (!doc) doc = blankDoc(false);

  normalizeDoc(doc);
  bindEvents();
  buildAccentRow();
  initSigPad();
  refreshEverything();
  upsertDoc();
  saveNow();

  if (doc.type === 'receipt') document.body.classList.add('mode-receipt');

  document.fonts.ready.then(() => {
    maybeDemoSignature().then(() => {
      renderPreview();
      requestAnimationFrame(fit);
    });
  });

  setTimeout(() => requestAnimationFrame(fit), 300);
}

document.addEventListener('DOMContentLoaded', boot);