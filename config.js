/* ===== CONFIG: Web App URL ng Code.gs — iisa para sa form at dashboard =====
 * Blank = TEST MODE: sa device lang naka-save (para subukan bago i-deploy). */
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyoOqUUMUMmvN9xKW5PUJEJZFmZ6u2lN44abCt3A4Socsbf793_D5RRDhnQxA_QELJHiw/exec";
/* ========================================================================== */

const TARGET_BRANDS = ['LG', 'PANASONIC', 'CONDURA', 'CARRIER', 'KOLIN', 'TCL'];
const REQUIRED_YEAR = '2026';
const TEST_MODE = !SCRIPT_URL || /[?&]test=1/.test(location.search);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nk = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/* Installation Type: iisang sulat (pareho sa canonType_ ng Code.gs) */
const TYPES = ['Split Type - Wall Mounted', 'Split Type - Floor Mounted', 'Split Type - Ceiling/Cassette', 'Window Type', 'Portable', 'Split Type'];
const canonType = t => { const s = String(t || '').toLowerCase().trim(); if (!s) return '';
  if (/wall/.test(s)) return TYPES[0]; if (/floor|standing/.test(s)) return TYPES[1]; if (/ceil|cassette/.test(s)) return TYPES[2];
  if (/wind|^win|^wi$/.test(s)) return TYPES[3]; if (/portable/.test(s)) return TYPES[4]; if (/^spl|split/.test(s)) return TYPES[5]; return ''; };
/* Stars sa DOE label: '1'–'5', 'Wala' (walang star sa label), '' = hindi pa nabibilang */
const starTxt = v => { const t = String(v ?? '').trim(); return /^[1-5]$/.test(t) ? '★'.repeat(+t) + ' (' + t + ')' : /^wala/i.test(t) ? 'Walang star' : 'Hindi pa nabibilang'; };
const REMARK_REASONS = ['Wala pang 2026 DOE label sa store', 'Walang competitor aircon na naka-display', 'Hindi pinayagang mag-scan', 'Sarado ang store', 'Iba pa'];
const canonBrand = b => { const u = String(b || '').toUpperCase().trim(); for (const t of TARGET_BRANDS) { if (new RegExp('(^|[^A-Z])' + t + '([^A-Z]|$)').test(u)) return t; } return u; };

/** GET: action = 'stores' (form) o 'list' (dashboard) */
async function apiGet(action) {
  if (TEST_MODE) return LocalApi.get(action);
  const r = await fetch(SCRIPT_URL + '?action=' + action + '&t=' + Date.now());
  const j = await r.json(); if (!j.ok) throw new Error(j.error || 'Server error'); return j;
}
/** POST: ibinabalik ang sagot ng server ({ok:false,…} kapag may mali) */
async function apiPost(body) {
  if (TEST_MODE) return LocalApi.post(JSON.parse(JSON.stringify(body)));
  try {
    const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, code: 'net', error: 'Walang connection: ' + e.message }; }
}

/* ---------- TEST MODE: ginagaya ang Code.gs gamit ang localStorage ng device na ito ---------- */
const LocalApi = (() => {
  const ld = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { v.forEach(r => { if (r.photoUrl) r.photoUrl = ''; }); localStorage.setItem(k, JSON.stringify(v)); } };
  const recs = () => ld('els_records'), stores = () => ld('els_stores');
  const sid = (o, S) => { if (o.storeId && S.some(x => x.id === o.storeId)) return o.storeId; const x = S.find(x => nk(x.name) === nk(o.store)); return x ? x.id : ''; };
  const dup = (id, model, qr, cn, skip) => { const S = stores(), nm = nk(model), nc = nk(cn);
    return recs().reverse().find(o => o.id !== skip && sid(o, S) === id && ((nm && nk(o.model) === nm) || (qr && o.qrLink === qr) || (nc && nk(o.cn) === nc))) || null; };
  const out = x => [x.id, x.name, x.region, x.ts, x.outbase ? 1 : 0, x.status, x.grade || '', x.promoter || '', x.dealer || '', x.agency || '', x.note || ''];
  return {
    get(action) {
      if (action === 'stores') return { ok: true, stores: stores().filter(x => x.status === 'ACTIVE').map(x => [x.id, x.name, x.region, x.ts, x.outbase ? 1 : 0, x.agency || '']) };
      return { ok: true, records: recs(), stores: stores().map(out), remarks: ld('els_remarks') };
    },
    post(b) {
      const S = stores();
      switch (b.action) {
        case 'check': return { ok: true, duplicate: dup(b.storeId, b.model, b.qr, b.cn) };
        case 'storeScans': return { ok: true, scans: recs().filter(o => sid(o, S) === b.storeId).map(o => [o.brand, o.model, o.rating, o.respondentName || o.ts, o.timestamp]),
          remarks: ld('els_remarks').filter(x => x.storeId === b.storeId) };
        case 'storeRemark': {
          const st = S.find(x => x.id === b.storeId);
          if (!REMARK_REASONS.includes(b.reason)) return { ok: false, error: 'Piliin ang dahilan.' };
          if (b.reason === 'Iba pa' && !String(b.note || '').trim()) return { ok: false, error: 'Isulat ang dahilan.' };
          if (!st || st.status !== 'ACTIVE') return { ok: false, error: 'Store not found / CLOSED' };
          const L = ld('els_remarks'); if (L.some(x => x.id === b.id)) return { ok: true, again: true };
          L.push({ id: b.id, timestamp: new Date().toISOString(), storeId: st.id, store: st.name, region: st.region, ts: st.ts, agency: st.agency || '', reason: b.reason,
            note: String(b.note || '').trim(), respondentType: b.respondentType, respondentName: b.respondentType === 'Promoter' ? b.respondentName : st.ts });
          sv('els_remarks', L); return { ok: true };
        }
        case 'submit': {
          const r = b.record, st = S.find(x => x.id === r.storeId);
          r.brand = canonBrand(r.brand);
          if (!TARGET_BRANDS.includes(r.brand)) return { ok: false, code: 'not_target' };
          if (String(r.year) !== REQUIRED_YEAR) return { ok: false, code: 'wrong_year' };
          const cy = (String(r.qrLink || '') + ' ' + String(r.cn || '')).match(/[A-Z]{2,5}-\d{3,4}-(20\d\d)-\d{3,7}/i);
          if (cy && cy[1] !== REQUIRED_YEAR) return { ok: false, code: 'wrong_year' };
          if (r.category && !/air\s*-?\s*con/i.test(r.category)) return { ok: false, code: 'not_aircon', error: 'Air Conditioner lang ang tinatanggap.' };
          if (!(+r.rating >= 1 && +r.rating < 10)) return { ok: false, code: 'rating', error: 'Mali ang EER. Hal. 5.36' };
          if (!st || st.status !== 'ACTIVE') return { ok: false, code: 'store', error: 'Store not found / CLOSED' };
          if (r.respondentType !== 'Promoter') r.respondentName = st.ts;
          Object.assign(r, { store: st.name, region: st.region, ts: st.ts, agency: st.agency || '' });
          const d = dup(st.id, r.model, r.qrLink, r.cn); if (d) return { ok: false, code: 'duplicate', duplicate: d };
          r.entryMode = r.entryMode === 'Manual' ? 'Manual' : 'Scan';
          r.installType = canonType(r.installType); r.stars = /^[1-5]$|^Wala$/.test(String(r.stars || '')) ? String(r.stars) : '';
          r.photoUrl = r.entryMode === 'Manual' ? '' : (b.photo || ''); const L = recs(); L.push(r); sv('els_records', L); return { ok: true };
        }
        case 'auth': return { ok: true };
        case 'update': {
          const L = recs(), o = L.find(x => x.id === b.id); if (!o) return { ok: false, error: 'Hindi makita' };
          Object.assign(o, b.fields);
          if (b.fields.storeId) { const st = S.find(x => x.id === b.fields.storeId); if (st) Object.assign(o, { store: st.name, region: st.region, ts: st.ts, agency: st.agency || '' }); }
          const d = dup(sid(o, S), o.model, '', o.cn, o.id); if (d) return { ok: false, error: 'Sa store na ito, may ibang entry na may parehong model / CN' };
          sv('els_records', L); return { ok: true };
        }
        case 'delete': sv('els_records', recs().filter(x => x.id !== b.id)); return { ok: true };
        case 'saveStore': {
          const x = b.store, name = String(x.name || '').toUpperCase().trim();
          if (!name || !x.region || !x.ts) return { ok: false, error: 'Kailangan ang Store Name, Region at TS.' };
          if (b.mode === 'add') { const id = x.id || 'ADD-' + Date.now().toString().slice(-10);
            if (S.some(s => s.id === id || nk(s.name) === nk(name))) return { ok: false, error: 'May store na nito.' };
            S.push({ id, name, region: x.region.toUpperCase(), ts: x.ts.toUpperCase(), agency: x.agency || '', outbase: !!x.outbase, status: 'ACTIVE', source: 'ADDED', note: x.note || '' }); }
          else { const c = S.find(s => s.id === x.id); Object.assign(c, { name, region: x.region.toUpperCase(), ts: x.ts.toUpperCase(), agency: x.agency || '', outbase: !!x.outbase, note: x.note || '' }); }
          sv('els_stores', S); return { ok: true };
        }
        case 'setStoreStatus': {
          if (b.status === 'CLOSED' && !b.reason) return { ok: false, error: 'Ilagay ang dahilan.' };
          (b.ids || [b.id]).forEach(id => { const c = S.find(s => s.id === id); if (c) { c.status = b.status; c.note = b.status === 'CLOSED' ? 'Closed: ' + b.reason : ''; } });
          sv('els_stores', S); return { ok: true };
        }
        case 'importStores': {
          let added = 0, updated = 0; const seen = {};
          b.rows.forEach(r => { const id = String(r[0]); seen[id] = 1; const f = { name: String(r[1]).toUpperCase(), region: String(r[2]).toUpperCase(), ts: String(r[3]).toUpperCase(), grade: r[4], promoter: r[5], dealer: r[6], agency: r[7] };
            const c = S.find(s => s.id === id); if (c) { Object.assign(c, f); updated++; } else { S.push(Object.assign({ id, outbase: false, status: 'ACTIVE', source: 'EXCEL', note: '' }, f)); added++; } });
          sv('els_stores', S); return { ok: true, added, updated, missing: S.filter(x => x.status === 'ACTIVE' && !seen[x.id]).map(x => x.id) };
        }
      }
      return { ok: false, error: 'Unknown action' };
    }
  };
})();
