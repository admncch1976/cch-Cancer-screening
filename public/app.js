/* CCH Cancer Screening – UI logic. Pure data logic lives in schema.js */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STEPS = ['Patient', 'Presenting history', 'Past / personal / family', 'General exam', 'Examinations', 'Outcome & referral'];
  const STEP_ICO = ['🧑', '🗣️', '📋', '🩺', '🔬', '✅'];
  const STEP_COL = ['#2563eb', '#ea7a1a', '#7c3aed', '#0d9488', '#e11d48', '#16a34a'];
  const AV_COL = ['#2563eb', '#7c3aed', '#db2777', '#ea7a1a', '#0d9488', '#e11d48', '#0891b2'];
  const avColor = s => AV_COL[(String(s || '?').charCodeAt(0) || 0) % AV_COL.length];
  let rec = {}, meta = { id: '', status: '' }, step = 0, dirty = false, records = [], showNA = {}, busy = false;
  const DEFAULT_HOSPITAL = 'Chinchpada Christian Hospital';
  let doctors = [], me = null, editKey = '', curView = 'viewHome', prevView = 'viewHome';
  try { me = JSON.parse(localStorage.getItem('cchMe') || 'null'); } catch (e) { me = null; }


  // ---- display-only emojis (never written to the sheet) ----
  const FIELD_ICO = {
    patientName: '👤', regNo: '🆔', age: '🎂', sex: '🚻', village: '🏡', taluka: '📍', screenDate: '📅', doctor: '👨‍⚕️', dept: '🏥', hospital: '🏨',
    s_oralUlcer: '👄', s_breathing: '🫁', s_eyes: '👁️', s_urineYellow: '🟡', s_bone: '🦴', s_dysphagia: '🍽️', s_appetite: '🍚', s_weight: '⚖️',
    s_breastLump: '🎀', s_swelling: '🎈', s_bowel: '🚽', s_bladder: '💧', s_hematuria: '🩸', s_bloodStool: '🩸', s_haematemesis: '🤮', s_melena: '⚫', s_discharge: '🌸',
    addComplaints: '📝', comorbid: '💊', surgeries: '🩹', prevCancer: '🎗️', prevCancerD: '🎗️', smoking: '🚬', smokingD: '🚬', alcohol: '🍺', alcoholD: '🍺',
    tobacco: '🌿', tobaccoD: '🌿', familyCancer: '👨‍👩‍👧', familyCancerD: '👨‍👩‍👧', treatment: '💉',
    g_pallor: '🤍', g_icterus: '💛', g_lymph: '🔵', g_scf: '📌', g_other: '📝', g_remarks: '💬',
    outcome: '🎯', sites: '📍', impression: '🧠', invReq: '🧪', inv: '🧪', refReq: '📨', refDest: '🏥', refPriority: '⏱️', refDetails: '📝', followUp: '📅', plan: '🗒️', informed: '🗣️'
  };
  const OPT_ICO = {
    'Male': '👨', 'Female': '👩', 'Other': '🧑', 'Not done': '⏸️', 'Normal': '✅', 'Abnormal': '⚠️',
    'Routine': '🟢', 'Expedited': '🟡', 'Urgent': '🔴', 'Never': '🚫',
    'No suspicious findings identified': '✅', 'Suspicious finding – Further evaluation required': '⚠️',
    'Urgent clinical assessment / referral required': '🚨', 'Screening incomplete – Further examination required': '⏳'
  };
  const ico = k => FIELD_ICO[k] ? '<span class="ico">' + FIELD_ICO[k] + '</span>' : '';
  const oico = o => OPT_ICO[o] ? OPT_ICO[o] + ' ' : '';

  // ---------- API ----------
  async function api(body) {
    const r = await fetch('/api/sheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-access-code': sessionStorage.getItem('cchCode') || '' },
      body: JSON.stringify(body)
    });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (r.status === 401) { show('viewLock'); throw new Error('Access code required'); }
    if (!r.ok || j.error) throw new Error(j.error || 'Request failed (' + r.status + ')');
    return j;
  }

  // ---------- views / helpers ----------
  function show(view) {
    curView = view;
    ['viewLock', 'viewHome', 'viewForm', 'viewProfile'].forEach(v => $(v).classList.toggle('hidden', v !== view));
    $('homeBtn').classList.toggle('hidden', view !== 'viewForm');
    $('meBtn').classList.toggle('hidden', view === 'viewLock');
    $('meName').textContent = me && me.name ? shortDoc(me.name) : 'Select doctor'; $('meBtn').title = me && me.name ? me.name : 'Choose doctor';
    $('splash').classList.add('hidden'); updateInstallUI();
    window.scrollTo(0, 0);
  }
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2800); }
  function banner(el, kind, html) { el.className = 'banner ' + kind; el.innerHTML = html; el.classList.remove('hidden'); }
  function clearBanner(el) { el.classList.add('hidden'); el.innerHTML = ''; }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // ---------- field rendering ----------
  function seg(f, multi) {
    const v = rec[f.k];
    return '<div class="seg">' + f.opts.map(o => {
      const on = multi ? (Array.isArray(v) && v.indexOf(o) >= 0) : v === o;
      let cls = 'opt' + (multi ? ' chip' : '') + (f.k === 'sex' ? (o === 'Male' ? ' male' : ' female') : '');
      if (on) {
        cls += ' on';
        if (f.t === 'yn') cls += o === 'Yes' ? ' bad' : ' good';
        if (f.t === 'tri') cls += o === 'Present' ? ' bad' : (o === 'Absent' ? ' good' : ' neu');
      }
      const off = f.disabledOpts && f.disabledOpts.indexOf(o) >= 0;
      return '<button type="button" class="' + cls + (off ? ' off' : '') + '" data-k="' + f.k + '" data-v="' + esc(o) + '"' + (multi ? ' data-multi="1"' : '') + (off ? ' disabled title="Not available yet"' : '') + '>' + oico(o) + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  const reqMark = f => (f.req || f.reqIf) ? '<span class="req">*</span>' : '';

  function fieldHTML(f) {
    const lab = ico(f.k) + esc(f.label) + reqMark(f);
    const v = rec[f.k] == null ? '' : rec[f.k];
    switch (f.t) {
      case 'yn': case 'tri':
        return '<div class="yrow' + (v === 'Yes' || v === 'Present' ? ' pos' : '') + '"><div class="lbl">' + lab + '</div>' + seg(f) + '</div>';
      case 'choice': return '<div class="field full"><label>' + lab + '</label>' + seg(f) + '</div>';
      case 'multi': return '<div class="field full"><label>' + lab + '</label>' + seg(f, true) + '</div>';
      case 'para': return '<div class="field full"><label>' + lab + '</label><textarea data-k="' + f.k + '">' + esc(v) + '</textarea></div>';
      default: {
        const num = f.t === 'number' ? ' inputmode="numeric" min="0" max="120"' : '';
        return '<div class="field"><label>' + lab + '</label><input type="' + f.t + '"' + num + ' data-k="' + f.k + '" value="' + esc(v) + '">' + (f.hint ? '<div class="fhint">' + f.hint(rec) + '</div>' : '') + '</div>';
      }
    }
  }
  function fieldsHTML(list) {
    const vis = list.filter(f => isVisible(f, rec));
    let html = '', buf = '', kind = '';
    const flush = () => { if (buf) html += '<div class="' + kind + '">' + buf + '</div>'; buf = ''; };
    vis.forEach(f => {
      const k = (f.t === 'yn' || f.t === 'tri') ? 'rows' : 'grid';
      if (k !== kind) { flush(); kind = k; }
      buf += fieldHTML(f);
    });
    flush();
    return html;
  }

  // ---------- steps ----------
  function stepHTML() {
    if (step === 0) return (!meta.id ? finderHTML() : '') + (!meta.id && me ? '<div class="tipbox" style="background:#ecfdf5;border-color:#a7f3d0;color:#065f46">👨‍⚕️ Screening as <b>' + esc(me.name) + '</b>' + (me.dept ? ' · ' + esc(me.dept) : '') + (me.hospital ? ' · ' + esc(me.hospital) : '') + ' <button class="btn secondary sm" style="margin-left:8px" data-act="profile">🔄 Change</button></div>' : '') + '<div class="card"><h2>Patient details</h2><div class="muted" style="margin-bottom:12px">Fields marked * are needed to submit.</div>' + fieldsHTML(PATIENT) + '</div>';
    if (step === 1) {
      return '<div class="card"><div class="sec-head"><div><h2>Presenting history</h2><div class="muted">Does the patient report any of the following?</div></div>' +
        '<button class="btn secondary sm" data-act="allNo">❌ Mark unanswered as “No”</button></div>' +
        fieldsHTML(SYMPTOMS) + fieldsHTML([SYMPTOM_EXTRA]) + '</div>';
    }
    if (step === 2) return '<div class="card"><h2>Past, personal and family history</h2><div class="muted" style="margin-bottom:12px">Detail boxes appear only when needed.</div>' + fieldsHTML(HISTORY) + '</div>';
    if (step === 3) return '<div class="card"><h2>General examination</h2>' + fieldsHTML(GENERAL) + '</div>';
    if (step === 4) return examsHTML();
    return outcomeHTML();
  }

  function examsHTML() {
    const sug = EXAMS.filter(e => e.triggers.some(k => rec[k] === 'Yes') && !rec[e.statusKey] && e.applies(rec)).map(e => e.title);
    let html = '<div class="card"><h2>Clinical examinations</h2><div class="muted">For each examination choose <b>Not done</b>, <b>Normal</b> or <b>Abnormal</b>. Details open only if Abnormal.</div></div>';
    if (sug.length) html += '<div class="tipbox">💡 Based on the history, consider: <b>' + sug.map(esc).join(', ') + '</b></div>';
    EXAMS.forEach(e => {
      const st = rec[e.statusKey] || '';
      const applies = e.applies(rec);
      if (!applies) {
        html += '<div class="exam locked x-' + e.id + '"><div class="na">🔒 <b>' + esc(e.title) + '</b> — ' + (rec.sex ? esc(e.naNote) : 'Choose the patient’s sex in the Patient step to enable this.') + '</div></div>';
        return;
      }
      const hinted = e.triggers.some(k => rec[k] === 'Yes') && !st;
      const st3 = { k: e.statusKey, t: 'choice', opts: ['Not done', 'Normal', 'Abnormal'] };
      let segHtml = '<div class="seg">' + st3.opts.map(o => {
        const on = st === o; let cls = 'opt' + (on ? ' on' + (o === 'Abnormal' ? ' bad' : (o === 'Normal' ? ' good' : ' neu')) : '');
        return '<button type="button" class="' + cls + '" data-k="' + e.statusKey + '" data-v="' + o + '">' + oico(o) + o + '</button>';
      }).join('') + '</div>';
      html += '<div class="exam x-' + e.id + (st === 'Abnormal' ? ' abn' : '') + '"><div class="exam-top"><h3>' + esc(e.title) + (hinted ? '<span class="hint">Suggested by history</span>' : '') + '</h3>' + segHtml + '</div>';
      if (st === 'Abnormal') html += '<div class="exam-body">' + fieldsHTML(e.fields) + '</div>';
      else if (st === 'Normal' && e.fields.some(f => f.always)) html += '<div class="exam-body">' + fieldsHTML(e.fields.filter(f => f.always)) + '</div>';
      html += '</div>';
    });
    return html;
  }

  function outcomeHTML() {
    const fl = flags(rec);
    let html = '<div class="card"><h2>Summary of positive findings</h2>';
    if (fl.length) {
      html += '<div class="flags">' + fl.map(g => '<b>' + esc(g.h) + '</b><ul>' + g.v.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>').join('') + '</div>';
    } else html += '<div class="muted" style="margin-bottom:10px">🎉 No positive findings recorded so far.</div>';
    html += '</div><div class="card"><h2>Screening outcome and referral</h2>';
    html += suggestHTML() + fieldsHTML(OUTCOME) + '</div>';
    return html;
  }

  // ---------- find existing patient (repeat visits) ----------
  function finderHTML() {
    return '<div class="card finder"><h3>🔎 Find existing patient</h3><div class="muted" style="margin:2px 0 8px">Repeat visit? Search by name, MRN or Temp ID to copy their details.</div>' +
      '<input id="pfind" type="search" placeholder="Name, MRN or Temp ID…" autocomplete="off"><div id="pfres"></div></div>';
  }
  function renderFind(q) {
    q = (q || '').trim().toLowerCase(); const box = $('pfres'); if (!box) return;
    if (q.length < 2) { box.innerHTML = ''; return; }
    const seen = {}, out = [];
    records.forEach(r => {   // newest first; keep one entry per patient
      const key = String(r.regNo || r.tempId || (r.name + '|' + r.village)).toLowerCase();
      if (seen[key] || [r.name, r.regNo, r.tempId, r.village].join(' ').toLowerCase().indexOf(q) < 0) return;
      seen[key] = 1; out.push(r);
    });
    box.innerHTML = out.slice(0, 5).map(r => '<div class="found" data-act="usePatient" data-id="' + esc(r.id) + '"><b>' + esc(r.name) + '</b><small>' +
      esc([r.age ? r.age + ' y' : '', r.sex, r.village, r.regNo ? 'MRN ' + r.regNo : r.tempId].filter(Boolean).join(' · ')) + '</small></div>').join('') ||
      '<div class="muted" style="padding:8px 2px">No match — fill in the details below.</div>';
  }
  function usePatient(id) {
    const r = records.find(x => x.id === id); if (!r) return;
    rec.patientName = r.name; rec.regNo = r.regNo || ''; rec.tempId = r.tempId || undefined; rec.age = r.age || '';
    rec.sex = (r.sex === 'Male' || r.sex === 'Female') ? r.sex : rec.sex; rec.village = r.village || ''; rec.taluka = r.taluka || '';
    dirty = true; renderStep(); toast('📋 Details copied for ' + r.name);
  }

  // ---------- suggested outcome ----------
  const LVL = { urgent: ['🚨', 'Urgent'], suspicious: ['⚠️', 'Suspicious'], incomplete: ['⏳', 'Incomplete'], clear: ['✅', 'No findings'] };
  function suggestHTML() {
    const s = suggestOutcome(rec), cur = levelOf(rec.outcome);
    let cmp = '';
    if (cur === s.level) cmp = '<div class="sg-cmp ok">✔ Matches your selected outcome</div>';
    else if (cur && OUTCOME_LEVELS[cur] < OUTCOME_LEVELS[s.level] && (s.level === 'urgent' || s.level === 'suspicious'))
      cmp = '<div class="sg-cmp warn">⚠️ Your selected outcome is lower than the recorded findings suggest — please review.</div>';
    else if (cur) cmp = '<div class="sg-cmp">You chose a different outcome — clinical judgement prevails.</div>';
    const meta = [];
    if (s.priority) meta.push('⏱️ Priority: <b>' + s.priority + '</b>');
    if (s.sites.length) meta.push('📍 Sites: <b>' + s.sites.map(esc).join(', ') + '</b>');
    if (s.dests.length) meta.push('🏥 Refer to: <b>' + s.dests.map(esc).join(', ') + '</b>');
    return '<div class="suggest lvl-' + s.level + '"><div class="sg-head">🧭 Suggested outcome <span class="sg-tag">Suggestion only</span></div>' +
      '<div class="sg-main">' + LVL[s.level][0] + ' ' + esc(s.outcome) + '</div>' +
      '<ul class="sg-why">' + s.reasons.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      (s.notes.length ? '<div class="sg-notes">' + s.notes.map(n => '<div>ℹ️ ' + esc(n) + '</div>').join('') + '</div>' : '') +
      (meta.length ? '<div class="sg-meta">' + meta.join(' &nbsp;·&nbsp; ') + '</div>' : '') +
      cmp + '<div class="sg-actions"><button class="btn primary sm" data-act="applySuggest">✅ Use this suggestion</button></div>' +
      '<div class="sg-foot">Based only on the answers entered. It supports, and does not replace, clinical judgement.</div></div>';
  }
  function applySuggestion() {
    const s = suggestOutcome(rec);
    rec.outcome = s.outcome;
    if (s.sites.length) rec.sites = Array.from(new Set((rec.sites || []).concat(s.sites)));
    if (s.referral) rec.refReq = s.referral;
    if (s.priority) rec.refPriority = s.priority;
    if (s.dests.length) rec.refDest = Array.from(new Set((rec.refDest || []).concat(s.dests)));
    dirty = true; renderStep(true); toast('✅ Suggestion applied — review and edit if needed');
  }

  // ---------- render ----------
  function renderStep(keepScroll) {
    const y = window.scrollY;
    $('stepBody').innerHTML = stepHTML();
    $('steps').innerHTML = STEPS.map((s, i) => '<button class="step' + (i === step ? ' on' : (i < step ? ' done' : '')) + '" style="--c:' + STEP_COL[i] + '" data-act="goto" data-i="' + i + '"><i>' + (i < step ? '✔' : STEP_ICO[i]) + '</i>' + s + '</button>').join('');
    $('viewForm').dataset.step = step;
    $('stepCount').textContent = 'STEP ' + (step + 1) + ' OF ' + STEPS.length + ' · ' + STEPS[step].toUpperCase();
    const sc = $('steps').querySelector('.step.on'); if (sc && sc.scrollIntoView) sc.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('fhAv').textContent = (rec.patientName || '?').trim().charAt(0).toUpperCase() || '?';
    $('barFill').style.width = ((step + 1) / STEPS.length * 100) + '%';
    const last = step === STEPS.length - 1, submitted = meta.status === 'Submitted';
    $('prevBtn').classList.toggle('hidden', step === 0);
    $('nextBtn').classList.toggle('hidden', last);
    $('submitBtn').classList.toggle('hidden', !last || submitted);
    $('saveBtn').textContent = submitted ? '💾 Save changes' : '💾 Save draft';
    $('saveBtn').className = 'btn ' + (submitted && last ? 'primary' : 'secondary');
    $('formTitle').textContent = rec.patientName ? rec.patientName : 'New screening';
    $('formSub').textContent = (meta.id ? meta.id : 'Not saved yet 💾') + (rec.tempId ? ' · 🏷️ ' + rec.tempId : '');
    const pill = $('statusPill'); pill.textContent = (meta.status || 'NEW').toUpperCase(); pill.className = 'pill' + (meta.status === 'Submitted' ? '' : ' draft');
    window.scrollTo(0, keepScroll ? y : 0);
  }

  // ---------- list ----------
  function outcomeBadge(o) {
    if (!o) return '';
    const c = /^Urgent/.test(o) ? 'red' : (/^Suspicious/.test(o) ? 'amber' : (/^No suspicious/.test(o) ? 'green' : ''));
    const lbl = /^Urgent/.test(o) ? '🚨 Urgent' : (/^Suspicious/.test(o) ? '⚠️ Suspicious' : (/^No suspicious/.test(o) ? '✔ No findings' : 'Incomplete'));
    return '<span class="badge ' + c + '">' + lbl + '</span>';
  }
  function renderStats() {
    const urgent = records.filter(r => /^Urgent/.test(r.outcome || '')).length;
    const d = records.filter(r => r.status !== 'Submitted').length;
    const t = [['s1', records.length, 'Total screenings', '📋'], ['s2', d, 'Drafts', '✏️'], ['s3', records.length - d, 'Submitted', '✅'], ['s4', urgent, 'Urgent referral', '🚨']];
    $('stats').innerHTML = t.map(x => '<div class="stat ' + x[0] + '" data-i="' + x[3] + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></div>').join('');
  }
  function renderList() {
    renderStats();
    const q = $('q').value.trim().toLowerCase(), fs = $('fs').value;
    const rows = records.filter(r => (!fs || r.status === fs) &&
      (!q || [r.id, r.name, r.village, r.doctor, r.regNo, r.tempId].join(' ').toLowerCase().indexOf(q) >= 0));
    if (!rows.length) { $('list').innerHTML = '<div class="empty">' + (records.length ? 'No matching records.' : '<div style="font-size:44px">🩺</div>No screenings yet. Tap “➕ New screening” to start.') + '</div>'; return; }
    $('list').innerHTML = rows.map(r => {
      const oc = /^Urgent/.test(r.outcome || '') ? 'o-red' : (/^Suspicious/.test(r.outcome || '') ? 'o-amber' : (/^No suspicious/.test(r.outcome || '') ? 'o-green' : ''));
      return '<div class="item ' + oc + '" data-act="open" data-id="' + esc(r.id) + '"><div class="av" style="background:' + avColor(r.name) + '">' + esc((r.name || '?').trim().charAt(0).toUpperCase()) + '</div>' +
        '<div class="mid"><span class="nm">' + esc(r.name) + '</span><small>' + esc([r.age ? r.age + ' y' : '', r.sex, r.village].filter(Boolean).join(' · ')) + '</small>' +
        '<small>' + (r.regNo ? '🆔 MRN ' + esc(r.regNo) : (r.tempId ? '🏷️ ' + esc(r.tempId) : '')) + '</small><small>' + esc([r.screenDate, r.doctor].filter(Boolean).join(' · ')) + ' · ' + esc(r.id) + '</small></div>' +
        '<div class="rt">' + outcomeBadge(r.outcome) + '<span class="badge ' + (r.status === 'Submitted' ? 'green' : 'amber') + '">' + esc(r.status) + '</span></div></div>';
    }).join('');
  }
  async function loadList() {
    $('list').innerHTML = '<div class="empty">Loading…</div>';
    try { records = (await api({ action: 'list' })).records || []; renderList(); clearBanner($('banner')); }
    catch (e) { $('list').innerHTML = ''; banner($('banner'), 'err', esc(e.message)); }
  }

  // ---------- actions ----------
  function newRecord() {
    rec = { screenDate: today(), doctor: me ? me.name : '', dept: me ? me.dept || '' : '', hospital: me && me.hospital ? me.hospital : DEFAULT_HOSPITAL };
    meta = { id: '', status: '' }; step = 0; dirty = false; showNA = {};
    clearBanner($('formMsg')); show('viewForm'); renderStep();
    if (!records.length) api({ action: 'list' }).then(r => { records = r.records || []; }).catch(() => {});
  }
  async function openRecord(id) {
    try {
      $('list').innerHTML = '<div class="empty">Opening ' + esc(id) + '…</div>';
      const r = await api({ action: 'get', id: id });
      rec = r.data || {}; meta = { id: r.id, status: r.status }; step = 0; dirty = false; showNA = {};
      clearBanner($('formMsg')); show('viewForm'); renderStep();
    } catch (e) { banner($('banner'), 'err', esc(e.message)); renderList(); }
  }
  async function save(status) {
    if (busy) return false;
    if (meta.status === 'Submitted') status = 'Submitted';
    const errs = validate(rec, status === 'Submitted');
    if (errs.length) {
      banner($('formMsg'), 'err', '<b>⚠️ Please fix:</b><ul>' + errs.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>');
      window.scrollTo(0, 0); return false;
    }
    busy = true; ['saveBtn', 'submitBtn'].forEach(i => $(i).disabled = true);
    try {
      const res = await api({ action: 'save', id: meta.id, status: status, row: toRow(rec), json: rec, by: rec.doctor || '', hospital: rec.hospital || '', tempId: rec.tempId || '' });
      meta = { id: res.id, status: res.status }; dirty = false;
      if (res.tempId) rec.tempId = res.tempId;
            clearBanner($('formMsg')); toast('✅ Saved · ' + res.id + (res.tempId && !String(rec.regNo || '').trim() ? ' · 🏷️ ' + res.tempId : ''));
      return true;
    } catch (e) {
      banner($('formMsg'), 'err', '❌ Could not save: ' + esc(e.message) + '<br>Your entries are still on screen — try again.'); window.scrollTo(0, 0);
      return false;
    } finally { busy = false; ['saveBtn', 'submitBtn'].forEach(i => $(i).disabled = false); renderStep(true); }
  }
  async function goHome() {
    if (dirty && !confirm('You have unsaved changes. Leave without saving?')) return;
    dirty = false; show('viewHome'); loadList();
  }

  function choose(k, v, multi) {
    if (multi) { const a = Array.isArray(rec[k]) ? rec[k].slice() : []; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); rec[k] = a; }
    else rec[k] = rec[k] === v ? undefined : v;
    dirty = true; renderStep(true);
  }

  function printRecord() {
    const rows = (title, pairs) => {
      pairs = pairs.filter(p => p[1] !== '' && p[1] != null && !(Array.isArray(p[1]) && !p[1].length));
      return pairs.length ? '<h2>' + esc(title) + '</h2><table>' + pairs.map(p => '<tr><th>' + esc(p[0]) + '</th><td>' + esc(Array.isArray(p[1]) ? p[1].join(', ') : p[1]).replace(/\n/g, '<br>') + '</td></tr>').join('') + '</table>' : '';
    };
    const lf = list => list.filter(f => isVisible(f, rec)).map(f => [f.label, rec[f.k]]);
    let h = '<h1>' + esc((rec.hospital || 'Chinchpada Christian Hospital').toUpperCase()) + '</h1><div>Cancer Screening &amp; Clinical Assessment — Confidential clinical record</div>';
    h += rows('Patient', [['Screening ID', meta.id || '(not saved)'], ['Temp ID', rec.tempId || '']].concat(lf(PATIENT)));
    h += rows('Presenting history', lf(SYMPTOMS).concat(lf([SYMPTOM_EXTRA])));
    h += rows('Past, personal and family history', lf(HISTORY));
    h += rows('General examination', lf(GENERAL));
    EXAMS.forEach(e => {
      const st = rec[e.statusKey]; if (!st || !e.applies(rec)) return;
      h += rows(e.title, [['Status', st]].concat(st === 'Abnormal' ? lf(e.fields) : (st === 'Normal' ? lf(e.fields.filter(f => f.always)) : [])));
    });
    h += rows('Outcome and referral', lf(OUTCOME));
    h += '<div class="foot">Printed ' + new Date().toLocaleString() + '. Screening record only; not a confirmed cancer diagnosis.</div>';
    $('printArea').innerHTML = h; window.print();
  }


  // ---------- doctor profiles ----------
  let showDocForm = false;
  try { doctors = JSON.parse(localStorage.getItem('cchDocs') || '[]'); } catch (e) { doctors = []; }

  // "Dr. Jbi Thomas" -> "Dr Jbi"; very long first names -> initials ("Dr VI")
  function shortDoc(name) {
    name = String(name || '').trim().replace(/\s+/g, ' ');
    if (!name) return 'Select doctor';
    const m = /^(dr|doctor)\.?\s+/i.exec(name), title = m ? 'Dr ' : '';
    const words = (m ? name.slice(m[0].length) : name).split(' ').filter(Boolean);
    if (!words.length) return 'Dr';
    const label = title + words[0];
    if (label.length <= 11) return label;
    return title + words.map(w => w[0].toUpperCase()).join('').slice(0, 3);
  }

  function renderDocs() {
    const q = ($('docSearch').value || '').trim().toLowerCase();
    $('docSearchWrap').classList.toggle('hidden', doctors.length < 6);
    $('docCurrent').innerHTML = me && me.name ? 'Current: <b>' + esc(me.name) + '</b> ✅' : '';
    const list = doctors.map((d, i) => [d, i]).filter(x => !q || [x[0].name, x[0].dept].join(' ').toLowerCase().indexOf(q) >= 0);
    $('docList').innerHTML = list.length ? list.map(x => {
      const d = x[0], i = x[1], sel = me && me.name.toLowerCase() === d.name.toLowerCase();
      return '<div class="docitem pick' + (sel ? ' sel' : '') + '" data-act="pickDoc" data-i="' + i + '"><div class="av" style="background:' + avColor(d.name) + '">' + esc(d.name.replace(/^dr\.?\s*/i, '').charAt(0).toUpperCase() || '?') + '</div>' +
        '<div class="mid"><span class="nm">' + esc(d.name) + (sel ? ' ✅' : '') + '</span><small>' + esc([d.dept, d.hospital].filter(Boolean).join(' · ') || 'Tap to select') + '</small></div>' +
        '<div class="docbtns"><button class="ibtn" data-act="editDoc" data-i="' + i + '" title="Edit" aria-label="Edit">✏️</button><button class="ibtn" data-act="removeDoc" data-i="' + i + '" title="Remove" aria-label="Remove">🗑</button></div></div>';
    }).join('') : '<div class="empty">' + (doctors.length ? 'No match.' : 'No doctor profiles yet — add the first one below 👇') + '</div>';
    const formOpen = showDocForm || !doctors.length;
    $('docFormCard').classList.toggle('hidden', !formOpen);
    $('addDocToggle').classList.toggle('hidden', formOpen);
  }
  async function loadDoctors(silent) {
    try {
      doctors = (await api({ action: 'doctors' })).doctors || [];
      localStorage.setItem('cchDocs', JSON.stringify(doctors)); $('docErr').textContent = '';
    } catch (e) { if (!silent) $('docErr').textContent = '❌ ' + e.message; }
    renderDocs();
  }
  function openProfile() {
    prevView = curView === 'viewProfile' ? prevView : curView;
    showDocForm = false; $('docSearch').value = ''; clearDocForm(); show('viewProfile'); renderDocs(); loadDoctors();
  }
  function clearDocForm() {
    editKey = ''; ['pfName', 'pfDept', 'pfDesig'].forEach(i => $(i).value = ''); $('pfHosp').value = (me && me.hospital) || DEFAULT_HOSPITAL;
    $('docFormTitle').textContent = '➕ Add new doctor'; $('pfErr').textContent = '';
  }
  function useDoctor(d) {
    me = { name: d.name, dept: d.dept || '', hospital: d.hospital || '', desig: d.desig || '' };
    localStorage.setItem('cchMe', JSON.stringify(me));          // remembered on this device
    if (prevView === 'viewForm' && !meta.id) { rec.doctor = me.name; rec.dept = me.dept; rec.hospital = me.hospital || rec.hospital; dirty = true; }
    toast('👨‍⚕️ Screening as ' + me.name);
    const back = prevView === 'viewProfile' ? 'viewHome' : prevView;
    show(back); if (back === 'viewForm') renderStep(true);
  }
  async function saveDoctorProfile() {
    const d = { name: $('pfName').value.trim(), dept: $('pfDept').value.trim(), hospital: $('pfHosp').value.trim(), desig: $('pfDesig').value.trim() };
    if (!d.name) { $('pfErr').textContent = 'Doctor name is required.'; return; }
    try { await api({ action: 'saveDoctor', key: editKey, doctor: d }); showDocForm = false; await loadDoctors(true); useDoctor(d); }
    catch (e) { $('pfErr').textContent = '❌ ' + e.message; toast('❌ Could not save doctor — see message below'); $('pfErr').scrollIntoView({ block: 'center' }); }
  }

  // ---------- install (PWA) ----------
  let deferredInstall = null;
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function updateInstallUI() {
    const dismissed = Date.now() - Number(localStorage.getItem('cchInstallDismiss') || 0) < 7 * 864e5;
    const can = !isStandalone() && (deferredInstall || isIOS);
    $('installBar').classList.toggle('hidden', !(can && !dismissed && curView === 'viewHome'));
    $('installBtn').classList.toggle('hidden', !deferredInstall);
    $('verInstall').classList.toggle('hidden', !deferredInstall);
    $('installText').innerHTML = deferredInstall ? 'Open it like a normal app, full screen and faster.' : 'Tap <b>Share</b> ⎙ then <b>Add to Home Screen</b>.';
  }
  async function doInstall() {
    if (!deferredInstall) return;
    deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {}
    deferredInstall = null; updateInstallUI();
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; updateInstallUI(); });
  window.addEventListener('appinstalled', () => { deferredInstall = null; updateInstallUI(); toast('✅ App installed'); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  // ---------- events ----------
  document.addEventListener('click', async e => {
    const opt = e.target.closest('.opt');
    if (opt && opt.dataset.k) return choose(opt.dataset.k, opt.dataset.v, !!opt.dataset.multi);
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'new') newRecord();
    else if (act === 'open') openRecord(a.dataset.id);
    else if (act === 'home') goHome();
    else if (act === 'refresh') loadList();
    else if (act === 'goto') { step = +a.dataset.i; renderStep(); }
    else if (act === 'next') { step = Math.min(step + 1, STEPS.length - 1); renderStep(); }
    else if (act === 'prev') { step = Math.max(step - 1, 0); renderStep(); }
    else if (act === 'save') save('Draft');
    else if (act === 'submit') { if (await save('Submitted')) { dirty = false; show('viewHome'); loadList(); toast('🎉 Screening submitted'); } }
    else if (act === 'print') printRecord();
    else if (act === 'allNo') { SYMPTOMS.forEach(f => { if (isVisible(f, rec) && !rec[f.k]) rec[f.k] = 'No'; }); dirty = true; renderStep(true); }
    else if (act === 'showna') { showNA[a.dataset.id] = true; renderStep(true); }
    else if (act === 'applySuggest') applySuggestion();
    else if (act === 'usePatient') usePatient(a.dataset.id);
    else if (act === 'applySites') { rec.sites = Array.from(new Set((rec.sites || []).concat(suggestedSites(rec)))); dirty = true; renderStep(true); }
    else if (act === 'profile') openProfile();
    else if (act === 'profileBack') show(prevView === 'viewProfile' ? 'viewHome' : prevView);
    else if (act === 'pickDoc') useDoctor(doctors[+a.dataset.i]);
    else if (act === 'editDoc') { const d = doctors[+a.dataset.i]; showDocForm = true; clearDocForm(); editKey = d.name; $('pfName').value = d.name; $('pfDept').value = d.dept || ''; $('pfHosp').value = d.hospital || ''; $('pfDesig').value = d.desig || ''; $('docFormTitle').textContent = '✏️ Edit ' + d.name; renderDocs(); $('docFormCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (act === 'removeDoc') { const d = doctors[+a.dataset.i]; if (confirm('Remove ' + d.name + ' from the list? (Past screenings are not affected.)')) { try { await api({ action: 'saveDoctor', key: d.name, doctor: Object.assign({}, d, { active: false }) }); if (me && me.name === d.name) { me = null; localStorage.removeItem('cchMe'); } await loadDoctors(true); } catch (err) { $('docErr').textContent = err.message; } } }
    else if (act === 'saveDoctor') saveDoctorProfile();
    else if (act === 'cancelDoc') { showDocForm = false; clearDocForm(); renderDocs(); }
    else if (act === 'showAddDoc') { showDocForm = true; clearDocForm(); renderDocs(); $('docFormCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => $('pfName').focus(), 300); }
    else if (act === 'install') { e.preventDefault(); doInstall(); }
    else if (act === 'dismissInstall') { localStorage.setItem('cchInstallDismiss', String(Date.now())); updateInstallUI(); }
    else if (act === 'unlock') {
      sessionStorage.setItem('cchCode', $('codeInput').value);
      try { await api({ action: 'ping' }); $('lockErr').textContent = ''; show('viewHome'); loadList(); loadDoctors(true); if (!me) openProfile(); }
      catch (err) { $('lockErr').textContent = 'Incorrect access code.'; show('viewLock'); }
    }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'q' || e.target.id === 'fs') return renderList();
    if (e.target.id === 'pfind') return renderFind(e.target.value);
    if (e.target.id === 'docSearch') return renderDocs();
    const k = e.target.dataset && e.target.dataset.k;
    if (k && !e.target.classList.contains('opt')) { rec[k] = e.target.value; dirty = true; if (k === 'patientName') { $('formTitle').textContent = e.target.value || 'New screening'; $('fhAv').textContent = (e.target.value.trim().charAt(0) || '?').toUpperCase(); } }
  });
  document.addEventListener('change', e => { if (e.target.id === 'fs') renderList(); });
  $('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') document.querySelector('[data-act="unlock"]').click(); });
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- start ----------
  // Fire the list + doctor requests together (no separate "ping"), show a splash until the first answer.
  (async function init() {
    const first = api({ action: 'list' });
    loadDoctors(true);
    try { records = (await first).records || []; show('viewHome'); renderList(); }
    catch (e) { if (e.message !== 'Access code required') { show('viewHome'); banner($('banner'), 'err', esc(e.message)); } return; }
    if (!me) openProfile();
    else if (/[?&]new=1/.test(location.search)) newRecord();
  })();
})();
