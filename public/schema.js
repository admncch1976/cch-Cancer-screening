// Shared schema: every field maps to a column in "Form Responses 1".
const HEADERS = [
 "Timestamp",
 "Patient Name",
 "MRN No. (OP / IP)",
 "Age (in completed years)",
 "Sex",
 "Village / Residence",
 "Taluka",
 "Date of Screening",
 "Name of Screening Doctor",
 "Department / Unit",
 "Ulcer in the oral cavity",
 "Breathing difficulty",
 "Yellowish discolouration of eyes",
 "Yellowish discolouration of urine",
 "Bone pain",
 "Difficulty in swallowing (Dysphagia)",
 "Loss of appetite",
 "Unexplained loss of weight",
 "Lump in breast",
 "Swelling or lump anywhere else",
 "Change in bowel habits",
 "Change in bladder habits",
 "Blood in urine",
 "Blood in stools",
 "Haematemesis (vomiting blood)",
 "Melena (black stools)",
 "Whitish vaginal discharge",
 "Additional presenting complaints, duration and relevant details",
 "Known comorbidities",
 "Previous surgeries and dates",
 "Previous history of malignancy?",
 "If yes, mention cancer type, site and year of diagnosis",
 "Smoking history",
 "Smoking duration and quantity (if applicable)",
 "Alcohol history",
 "Alcohol consumption details",
 "Tobacco history",
 "Type, duration and quantity of tobacco use",
 "Family history of malignancy?",
 "If yes, specify type of cancer and relationship to patient",
 "Previous treatment history, including surgery, chemotherapy, radiotherapy or other treatment",
 "Pallor",
 "Icterus",
 "Generalised lymphadenopathy",
 "Left supraclavicular lymphadenopathy",
 "Other general examination findings",
 "Clinical remarks",
 "Was an oral cavity examination performed?",
 "Leucoplakia",
 "Erythroplakia",
 "Oral submucous fibrosis",
 "Non-healing ulcer for more than 2 weeks",
 "Indurated ulcer",
 "Dysphagia",
 "Difficulty in opening mouth (Trismus)",
 "Loose tooth",
 "Recent dental procedures",
 "Site and location of abnormality",
 "Duration of lesion",
 "Size, appearance, induration and other clinical findings",
 "Oral cavity examination remarks",
 "Was a breast examination performed?",
 "Breast lump",
 "Breast ulceration",
 "Nipple discharge",
 "Nipple retraction",
 "Axillary / regional lymph nodes",
 "Side involved",
 "Site of lump",
 "Size of lump",
 "Consistency, mobility, tenderness and other findings",
 "Breast examination remarks",
 "Was a thyroid and neck examination performed?",
 "Thyroid mass",
 "Cervical lymphadenopathy",
 "Site and side of mass",
 "Size of mass",
 "Consistency, mobility and other findings",
 "Thyroid and neck examination remarks",
 "Was a per rectal examination performed?",
 "Palpable rectal mass",
 "Blood on glove",
 "Abnormal mucosal findings",
 "Abnormal prostate findings (where applicable)",
 "Location, size and characteristics of any abnormality",
 "Per rectal examination remarks",
 "Was a per vaginal examination performed?",
 "Abnormal vaginal lesion",
 "Abnormal cervical lesion",
 "Cervical mass",
 "Abnormal pelvic mass",
 "Abnormal bleeding / discharge",
 "Location and characteristics of abnormality",
 "Per vaginal examination remarks",
 "Was a testicular examination performed?",
 "Testicular lump",
 "Testicular swelling",
 "Testicular tenderness",
 "Abnormal consistency",
 "Side involved",
 "Size of lump / swelling",
 "Other examination findings",
 "Was any other focused clinical examination performed?",
 "Organ / anatomical site examined",
 "Findings and abnormalities",
 "Clinical remarks",
 "Overall screening outcome",
 "Suspected site / organ (select all applicable)",
 "Clinical impression and summary of findings",
 "Further investigation advised?",
 "Investigations advised",
 "Referral required?",
 "Referral destination",
 "Priority of referral",
 "Referral details and reason",
 "Follow-up date",
 "Additional remarks / management plan",
 "Patient informed about findings and next steps?"
];

const META_HEADERS = ['Screening ID', 'Record Status', 'Created At', 'Updated At', 'Last Edited By', 'Record JSON', 'Hospital', 'Temp ID'];

// Find the column index of a header (n = which occurrence, for repeated headings)
function col(h, n) {
  n = n || 1; let seen = 0;
  for (let i = 0; i < HEADERS.length; i++) if (HEADERS[i] === h && ++seen === n) return i;
  throw new Error('Header not found in sheet: ' + h);
}

const YN = ['Yes', 'No'];
const TRI = ['Present', 'Absent', 'Not examined'];
const SIDES = ['Right', 'Left', 'Bilateral', 'Not applicable'];

// F(key, type, sheetHeader, label, extras)  types: text number date para choice multi tri yn
function F(k, t, h, label, x) {
  x = x || {};
  return Object.assign({ k: k, t: t, label: label, c: col(h, x.n) }, x);
}

// Sex-specific items are enabled only once a sex is chosen ('Other' kept only for old records)
const notMale = r => r.sex === 'Female' || r.sex === 'Other';
const notFemale = r => r.sex === 'Male' || r.sex === 'Other';

// ---------- Patient ----------
const PATIENT = [
  F('patientName', 'text', 'Patient Name', 'Patient name', { req: 1 }),
  F('regNo', 'text', 'MRN No. (OP / IP)', 'MRN no. (OP / IP)', { hint: r => r.tempId ? '🏷️ Temp ID: <b>' + String(r.tempId).replace(/[<>&]/g, '') + '</b> — the patient is not registered yet' : 'Optional. If left blank, a Temp ID (TEMP-001, TEMP-002…) is assigned when you save.' }),
  F('age', 'number', 'Age (in completed years)', 'Age (years)', { req: 1 }),
  F('sex', 'choice', 'Sex', 'Sex', { opts: ['Male', 'Female', 'Other'], disabledOpts: ['Other'], req: 1 }),
  F('village', 'text', 'Village / Residence', 'Village / residence', { req: 1 }),
  F('taluka', 'text', 'Taluka', 'Taluka'),
  F('screenDate', 'date', 'Date of Screening', 'Date of screening', { req: 1 }),
  F('doctor', 'text', 'Name of Screening Doctor', 'Screening doctor', { req: 1 }),
  F('dept', 'text', 'Department / Unit', 'Department / unit'),
  { k: 'hospital', t: 'text', label: 'Hospital name', c: -1 }   // saved in the Hospital column (col 125) + record JSON
];

// ---------- Presenting history ----------
const SYMPTOM_DEFS = [
  ['s_oralUlcer', 'Ulcer in the oral cavity'],
  ['s_breathing', 'Breathing difficulty'],
  ['s_eyes', 'Yellowish discolouration of eyes'],
  ['s_urineYellow', 'Yellowish discolouration of urine'],
  ['s_bone', 'Bone pain'],
  ['s_dysphagia', 'Difficulty in swallowing (Dysphagia)'],
  ['s_appetite', 'Loss of appetite'],
  ['s_weight', 'Unexplained loss of weight'],
  ['s_breastLump', 'Lump in breast'],
  ['s_swelling', 'Swelling or lump anywhere else'],
  ['s_bowel', 'Change in bowel habits'],
  ['s_bladder', 'Change in bladder habits'],
  ['s_hematuria', 'Blood in urine'],
  ['s_bloodStool', 'Blood in stools'],
  ['s_haematemesis', 'Haematemesis (vomiting blood)'],
  ['s_melena', 'Melena (black stools)'],
  ['s_discharge', 'Whitish vaginal discharge', notMale]
];
const SYMPTOMS = SYMPTOM_DEFS.map(d => F(d[0], 'yn', d[1], d[1], { show: d[2], opts: YN }));
const SYMPTOM_EXTRA = F('addComplaints', 'para', 'Additional presenting complaints, duration and relevant details', 'Additional complaints, duration and details');

// ---------- Past / personal / family ----------
const HISTORY = [
  F('comorbid', 'para', 'Known comorbidities', 'Comorbidities (past history)'),
  F('surgeries', 'para', 'Previous surgeries and dates', 'Previous surgeries and dates'),
  F('prevCancer', 'yn', 'Previous history of malignancy?', 'Previous history of malignancy?', { opts: YN }),
  F('prevCancerD', 'text', 'If yes, mention cancer type, site and year of diagnosis', 'Cancer type, site and year of diagnosis', { show: r => r.prevCancer === 'Yes' }),
  F('smoking', 'choice', 'Smoking history', 'Smoking', { opts: ['Never', 'Current smoker', 'Former smoker'] }),
  F('smokingD', 'text', 'Smoking duration and quantity (if applicable)', 'Smoking – duration and quantity', { show: r => r.smoking && r.smoking !== 'Never' }),
  F('alcohol', 'choice', 'Alcohol history', 'Alcohol', { opts: ['Never', 'Currently consumes alcohol', 'Former alcohol consumer'] }),
  F('alcoholD', 'text', 'Alcohol consumption details', 'Alcohol – details', { show: r => r.alcohol && r.alcohol !== 'Never' }),
  F('tobacco', 'choice', 'Tobacco history', 'Tobacco', { opts: ['Never', 'Currently uses tobacco', 'Former tobacco user'] }),
  F('tobaccoD', 'text', 'Type, duration and quantity of tobacco use', 'Tobacco – type, duration and quantity', { show: r => r.tobacco && r.tobacco !== 'Never' }),
  F('familyCancer', 'yn', 'Family history of malignancy?', 'Family history of malignancy?', { opts: YN }),
  F('familyCancerD', 'text', 'If yes, specify type of cancer and relationship to patient', 'Type of cancer and relationship to patient', { show: r => r.familyCancer === 'Yes' }),
  F('treatment', 'para', 'Previous treatment history, including surgery, chemotherapy, radiotherapy or other treatment', 'Treatment history (surgery, chemotherapy, radiotherapy, other)')
];

// ---------- General examination ----------
const GENERAL = [
  F('g_pallor', 'tri', 'Pallor', 'Pallor', { opts: TRI }),
  F('g_icterus', 'tri', 'Icterus', 'Icterus', { opts: TRI }),
  F('g_lymph', 'tri', 'Generalised lymphadenopathy', 'Generalised lymphadenopathy', { opts: TRI }),
  F('g_scf', 'tri', 'Left supraclavicular lymphadenopathy', 'Left supraclavicular lymphadenopathy', { opts: TRI }),
  F('g_other', 'para', 'Other general examination findings', 'Other general examination findings'),
  F('g_remarks', 'para', 'Clinical remarks', 'Clinical remarks', { n: 1 })
];

// ---------- Systemic examinations ----------
// Each exam: status = Not done / Normal / Abnormal. "Abnormal" opens the detailed findings.
function exam(id, title, performedHeader, opts) {
  const fields = opts.fields.map((d, i) => {
    const key = id + '_' + i;
    const x = { show: d[4], n: d[3], opts: d[0] === 'tri' ? TRI : (d[0] === 'side' ? SIDES : undefined) };
    return F(key, d[0] === 'side' ? 'choice' : d[0], d[1], d[2], x);
  });
  return {
    id: id, title: title, statusKey: 'x_' + id, performedCol: col(performedHeader),
    applies: opts.applies || (() => true), naNote: opts.naNote || '',
    triggers: opts.triggers || [], triggerNote: opts.triggerNote || '', site: opts.site || '',
    fields: fields
  };
}

const EXAMS = [
  exam('oral', 'Oral cavity examination', 'Was an oral cavity examination performed?', {
    triggers: ['s_oralUlcer', 's_dysphagia'], site: 'Oral cavity',
    fields: [
      ['tri', 'Leucoplakia', 'Leucoplakia'], ['tri', 'Erythroplakia', 'Erythroplakia'],
      ['tri', 'Oral submucous fibrosis', 'Submucous fibrosis'],
      ['tri', 'Non-healing ulcer for more than 2 weeks', 'Non-healing ulcer for more than 2 weeks'],
      ['tri', 'Indurated ulcer', 'Indurated ulcer'], ['tri', 'Dysphagia', 'Dysphagia'],
      ['tri', 'Difficulty in opening mouth (Trismus)', 'Difficulty in opening mouth (trismus)'],
      ['tri', 'Loose tooth', 'Loose tooth'], ['tri', 'Recent dental procedures', 'Recent dental procedures'],
      ['text', 'Site and location of abnormality', 'Site / location of abnormality'],
      ['text', 'Duration of lesion', 'Duration of lesion'],
      ['para', 'Size, appearance, induration and other clinical findings', 'Size, appearance, induration, other findings'],
      ['para', 'Oral cavity examination remarks', 'Remarks']
    ]
  }),
  exam('breast', 'Breast examination', 'Was a breast examination performed?', {
    triggers: ['s_breastLump'], site: 'Breast',
    fields: [
      ['tri', 'Breast lump', 'Lump'], ['tri', 'Breast ulceration', 'Ulcer'],
      ['tri', 'Nipple discharge', 'Nipple discharge'], ['tri', 'Nipple retraction', 'Nipple retraction'],
      ['tri', 'Axillary / regional lymph nodes', 'Lymph nodes (axillary / regional)'],
      ['side', 'Side involved', 'Side involved', 1],
      ['text', 'Site of lump', 'Site of lump'], ['text', 'Size of lump', 'Size of lump'],
      ['para', 'Consistency, mobility, tenderness and other findings', 'Consistency, mobility, tenderness, other findings'],
      ['para', 'Breast examination remarks', 'Remarks']
    ]
  }),
  exam('thyroid', 'Thyroid and neck examination', 'Was a thyroid and neck examination performed?', {
    triggers: ['s_swelling'], site: 'Thyroid',
    fields: [
      ['tri', 'Thyroid mass', 'Mass'], ['tri', 'Cervical lymphadenopathy', 'Cervical lymph node'],
      ['text', 'Site and side of mass', 'Site and side of mass'], ['text', 'Size of mass', 'Size of mass'],
      ['para', 'Consistency, mobility and other findings', 'Consistency, mobility, other findings'],
      ['para', 'Thyroid and neck examination remarks', 'Remarks']
    ]
  }),
  exam('pr', 'Per rectal examination', 'Was a per rectal examination performed?', {
    triggers: ['s_bowel', 's_bloodStool', 's_melena'], site: 'Gastrointestinal tract',
    fields: [
      ['tri', 'Palpable rectal mass', 'Palpable rectal mass'], ['tri', 'Blood on glove', 'Blood on glove'],
      ['tri', 'Abnormal mucosal findings', 'Abnormal mucosal findings'],
      ['tri', 'Abnormal prostate findings (where applicable)', 'Abnormal prostate findings', undefined, notFemale],
      ['para', 'Location, size and characteristics of any abnormality', 'Location, size, characteristics of abnormality'],
      ['para', 'Per rectal examination remarks', 'Remarks']
    ]
  }),
  exam('pv', 'Per vaginal examination', 'Was a per vaginal examination performed?', {
    applies: notMale, naNote: 'Enabled for female patients.',
    triggers: ['s_discharge'], site: 'Gynaecological',
    fields: [
      ['tri', 'Abnormal vaginal lesion', 'Abnormal vaginal lesion'], ['tri', 'Abnormal cervical lesion', 'Abnormal cervical lesion'],
      ['tri', 'Cervical mass', 'Cervical mass'], ['tri', 'Abnormal pelvic mass', 'Abnormal pelvic mass'],
      ['tri', 'Abnormal bleeding / discharge', 'Abnormal bleeding / discharge'],
      ['para', 'Location and characteristics of abnormality', 'Location and characteristics of abnormality'],
      ['para', 'Per vaginal examination remarks', 'Remarks']
    ]
  }),
  exam('testis', 'Testicular examination', 'Was a testicular examination performed?', {
    applies: notFemale, naNote: 'Enabled for male patients.',
    triggers: [], site: 'Testicular',
    fields: [
      ['tri', 'Testicular lump', 'Lump'], ['tri', 'Testicular swelling', 'Swelling'],
      ['tri', 'Testicular tenderness', 'Tenderness'], ['tri', 'Abnormal consistency', 'Abnormal consistency'],
      ['side', 'Side involved', 'Side involved', 2],
      ['text', 'Size of lump / swelling', 'Size of lump / swelling'],
      ['para', 'Other examination findings', 'Other findings / remarks']
    ]
  }),
  exam('other', 'Other focused examination', 'Was any other focused clinical examination performed?', {
    triggers: [], site: '',
    fields: [
      ['text', 'Organ / anatomical site examined', 'Organ / site examined'],
      ['para', 'Findings and abnormalities', 'Findings and abnormalities'],
      ['para', 'Clinical remarks', 'Remarks', 2]
    ]
  })
];
EXAMS.forEach(e => e.fields.forEach(f => { if (f.opts === undefined) delete f.opts; }));

// "Other focused examination": choose the site(s) examined + free-text detail (shown for Normal or Abnormal)
const SITE_OPTS = ['Skin', 'Lymph nodes', 'Abdomen', 'Chest / Lungs', 'Liver / Spleen', 'Bone / Spine', 'Soft tissue / Limb', 'Neurological', 'ENT / Throat', 'Eye', 'Other'];
(function () {
  const e = EXAMS.find(x => x.id === 'other'), f0 = e.fields[0];
  f0.t = 'multi'; f0.opts = SITE_OPTS; f0.label = 'Site / organ examined'; f0.always = true;
  e.fields.splice(1, 0, { k: 'other_site', t: 'text', label: 'Specify site / details', c: -1, always: true });
})();

// ---------- Outcome & referral ----------
const OUTCOMES = [
  'No suspicious findings identified',
  'Suspicious finding – Further evaluation required',
  'Urgent clinical assessment / referral required',
  'Screening incomplete – Further examination required'
];
const SITES = ['Oral cavity', 'Breast', 'Thyroid', 'Head and neck', 'Gastrointestinal tract', 'Lung / Respiratory system',
  'Genitourinary system', 'Gynaecological', 'Testicular', 'Bone / Soft tissue', 'Other'];
const DESTS = ['General Surgery', 'ENT', 'Gynaecology', 'Urology', 'Medicine', 'Oncology', 'Dental / Oral Surgery', 'Other'];
const refYes = r => r.refReq === 'Yes';

const OUTCOME = [
  F('outcome', 'choice', 'Overall screening outcome', 'Overall screening outcome', { opts: OUTCOMES, req: 1, stack: 1 }),
  F('sites', 'multi', 'Suspected site / organ (select all applicable)', 'Suspected site / organ', { opts: SITES, show: r => r.outcome && r.outcome !== OUTCOMES[0] }),
  F('impression', 'para', 'Clinical impression and summary of findings', 'Clinical impression and summary of findings', { req: 1 }),
  F('invReq', 'yn', 'Further investigation advised?', 'Further investigation advised?', { opts: YN }),
  F('inv', 'para', 'Investigations advised', 'Investigations advised', { show: r => r.invReq === 'Yes' }),
  F('refReq', 'yn', 'Referral required?', 'Referral required?', { opts: YN }),
  F('refDest', 'multi', 'Referral destination', 'Referral destination', { opts: DESTS, show: refYes }),
  F('refPriority', 'choice', 'Priority of referral', 'Priority of referral', { opts: ['Routine', 'Expedited', 'Urgent'], show: refYes, reqIf: refYes }),
  F('refDetails', 'para', 'Referral details and reason', 'Referral details and reason', { show: refYes }),
  F('followUp', 'date', 'Follow-up date', 'Follow-up date'),
  F('plan', 'para', 'Additional remarks / management plan', 'Additional remarks / management plan'),
  F('informed', 'yn', 'Patient informed about findings and next steps?', 'Patient informed about findings and next steps?', { opts: YN })
];

// ---------- helpers ----------
const isVisible = (f, r) => !f.show || !!f.show(r);
function examFieldsVisible(e, r) { return e.fields.filter(f => isVisible(f, r)); }

// Build the 118-column sheet row from the record
function toRow(r) {
  const row = new Array(HEADERS.length).fill('');
  const put = (f, v) => { if (f.c < 0) return; row[f.c] = Array.isArray(v) ? v.join(', ') : (v === undefined || v === null ? '' : v); };
  PATIENT.concat(SYMPTOMS, [SYMPTOM_EXTRA], HISTORY, GENERAL, OUTCOME).forEach(f => { if (isVisible(f, r)) put(f, r[f.k]); });
  EXAMS.forEach(e => {
    if (!e.applies(r)) return;
    const st = r[e.statusKey] || '';
    row[e.performedCol] = st === 'Normal' || st === 'Abnormal' ? 'Yes' : (st === 'Not done' ? 'No' : '');
    e.fields.forEach(f => {
      if (st === 'Normal') { if (f.t === 'tri') row[f.c] = 'Absent'; else if (f.always) put(f, r[f.k]); }
      else if (st === 'Abnormal' && isVisible(f, r)) put(f, r[f.k]);
    });
    if (e.id === 'other' && (st === 'Normal' || st === 'Abnormal')) {
      row[e.fields[0].c] = (r.other_0 || []).concat(String(r.other_site || '').trim() ? [String(r.other_site).trim()] : []).join(', ');
    }
  });
  return row;
}

// Positive findings for the summary panel / print view
function flags(r) {
  const out = [];
  const sy = SYMPTOMS.filter(f => isVisible(f, r) && r[f.k] === 'Yes').map(f => f.label);
  if (sy.length) out.push({ h: 'Symptoms reported', v: sy });
  const gn = GENERAL.filter(f => f.t === 'tri' && r[f.k] === 'Present').map(f => f.label);
  if (gn.length) out.push({ h: 'General examination', v: gn });
  EXAMS.forEach(e => {
    if (!e.applies(r) || r[e.statusKey] !== 'Abnormal') return;
    const pos = examFieldsVisible(e, r).filter(f => f.t === 'tri' && r[f.k] === 'Present').map(f => f.label);
    out.push({ h: e.title + ' – abnormal', v: pos.length ? pos : ['(no specific item marked Present)'] });
  });
  return out;
}

function suggestedSites(r) {
  return EXAMS.filter(e => e.applies(r) && r[e.statusKey] === 'Abnormal' && e.site).map(e => e.site);
}


// ---------- Suggested outcome (decision support only – the doctor decides) ----------
const OUTCOME_LEVELS = { clear: 0, incomplete: 1, suspicious: 2, urgent: 3 };
const LEVEL_OUTCOME = { clear: OUTCOMES[0], suspicious: OUTCOMES[1], urgent: OUTCOMES[2], incomplete: OUTCOMES[3] };
const levelOf = o => { for (const k in LEVEL_OUTCOME) if (LEVEL_OUTCOME[k] === o) return k; return null; };

const SYMPTOM_SITE = {
  s_oralUlcer: 'Oral cavity', s_breathing: 'Lung / Respiratory system', s_eyes: 'Gastrointestinal tract', s_urineYellow: 'Gastrointestinal tract',
  s_bone: 'Bone / Soft tissue', s_dysphagia: 'Gastrointestinal tract', s_breastLump: 'Breast', s_bowel: 'Gastrointestinal tract',
  s_bloodStool: 'Gastrointestinal tract', s_haematemesis: 'Gastrointestinal tract', s_melena: 'Gastrointestinal tract',
  s_bladder: 'Genitourinary system', s_hematuria: 'Genitourinary system', s_discharge: 'Gynaecological'
};
const SITE_DEST = {
  'Oral cavity': ['Dental / Oral Surgery', 'ENT'], 'Breast': ['General Surgery'], 'Thyroid': ['ENT', 'General Surgery'],
  'Gastrointestinal tract': ['General Surgery', 'Medicine'], 'Gynaecological': ['Gynaecology'], 'Testicular': ['Urology'],
  'Genitourinary system': ['Urology'], 'Lung / Respiratory system': ['Medicine'], 'Bone / Soft tissue': ['Oncology']
};

function suggestOutcome(r) {
  const urgent = [], susp = [], notes = [], sites = [];
  const yes = k => r[k] === 'Yes';
  const pres = k => r[k] === 'Present';
  const lab = k => { const f = [].concat(SYMPTOMS, GENERAL, ...EXAMS.map(e => e.fields)).find(x => x.k === k); return f ? f.label : k; };
  const addSite = s => { if (s && sites.indexOf(s) < 0) sites.push(s); };

  // --- symptoms ---
  const symYes = SYMPTOMS.filter(f => isVisible(f, r) && yes(f.k)).map(f => f.k);
  const symAnswered = SYMPTOMS.filter(f => isVisible(f, r) && r[f.k]).length;
  const symTotal = SYMPTOMS.filter(f => isVisible(f, r)).length;
  if (yes('s_haematemesis') || yes('s_melena')) urgent.push('Upper GI bleeding symptoms (haematemesis / melena)');
  if (yes('s_weight') && ['s_dysphagia', 's_bloodStool', 's_bowel', 's_hematuria', 's_bone', 's_breathing', 's_eyes'].some(yes))
    urgent.push('Unexplained weight loss together with another alarm symptom');
  if (symYes.length >= 4) urgent.push(symYes.length + ' alarm symptoms reported together');
  if (symYes.length) susp.push('Symptoms reported: ' + symYes.map(lab).join(', '));
  symYes.forEach(k => addSite(SYMPTOM_SITE[k]));

  // --- general examination ---
  if (pres('g_scf')) urgent.push('Left supraclavicular lymph node present (Virchow’s node)');
  ['g_lymph', 'g_pallor', 'g_icterus'].filter(pres).forEach(k => susp.push('General examination: ' + lab(k).toLowerCase()));

  // --- systemic examinations ---
  const P = (id, i) => pres(id + '_' + i);
  let examsDone = 0;
  EXAMS.forEach(e => {
    if (!e.applies(r)) return;
    const st = r[e.statusKey];
    if (st === 'Normal' || st === 'Abnormal') examsDone++;
    if (st === 'Abnormal') {
      const pos = examFieldsVisible(e, r).filter(f => f.t === 'tri' && r[f.k] === 'Present').map(f => f.label);
      let u = false;
      if (e.id === 'oral') u = P('oral', 1) || P('oral', 3) || P('oral', 4);
      if (e.id === 'breast') u = P('breast', 1) || (P('breast', 0) && (P('breast', 3) || P('breast', 4)));
      if (e.id === 'thyroid') u = P('thyroid', 0) && P('thyroid', 1);
      if (e.id === 'pr') u = P('pr', 0);
      if (e.id === 'pv') u = P('pv', 2) || P('pv', 1) || P('pv', 3);
      if (e.id === 'testis') u = P('testis', 0);
      const txt = e.title + ' abnormal' + (e.id === 'other' && (r.other_0 || []).length ? ' (' + r.other_0.join(', ') + ')' : '') + (pos.length ? ': ' + pos.join(', ') : '');
      (u ? urgent : susp).push(txt);
      addSite(e.site);
    }
  });

  // --- history modifiers ---
  const findings = urgent.length || susp.length;
  if (yes('prevCancer') && findings) urgent.push('Previous malignancy with new findings (possible recurrence)');
  const risks = [];
  if (r.smoking && r.smoking !== 'Never') risks.push('smoking');
  if (r.tobacco && r.tobacco !== 'Never') risks.push('tobacco use');
  if (r.alcohol && r.alcohol !== 'Never') risks.push('alcohol');
  if (yes('familyCancer')) risks.push('family history of cancer');
  if (risks.length) notes.push('Risk factors noted: ' + risks.join(', '));

  // --- completeness ---
  const incomplete = [];
  EXAMS.forEach(e => {
    if (!e.applies(r) || !e.triggers.some(yes)) return;
    const st = r[e.statusKey];
    if (st !== 'Normal' && st !== 'Abnormal') incomplete.push(e.title + ' not recorded although the history suggests it');
  });
  if (symAnswered < symTotal) incomplete.push((symTotal - symAnswered) + ' symptom question(s) unanswered');
  if (!examsDone) incomplete.push('No clinical examination recorded');

  let level;
  if (urgent.length) level = 'urgent';
  else if (susp.length) level = 'suspicious';
  else if (incomplete.length) level = 'incomplete';
  else level = 'clear';

  const reasons = level === 'urgent' ? urgent.concat(susp) : (level === 'suspicious' ? susp : (level === 'incomplete' ? incomplete : ['No symptoms, abnormal findings or red flags recorded']));
  if ((level === 'urgent' || level === 'suspicious') && incomplete.length) notes.push('Also pending: ' + incomplete.join('; '));
  const sug = (level === 'urgent' || level === 'suspicious') ? sites : [];
  let dests = [];
  sug.forEach(s => (SITE_DEST[s] || []).forEach(d => { if (dests.indexOf(d) < 0) dests.push(d); }));
  if (level === 'urgent' && dests.indexOf('Oncology') < 0) dests.push('Oncology');
  return {
    level: level, outcome: LEVEL_OUTCOME[level], reasons: reasons, notes: notes, sites: sug, dests: level === 'clear' || level === 'incomplete' ? [] : dests,
    priority: level === 'urgent' ? 'Urgent' : (level === 'suspicious' ? 'Expedited' : ''),
    referral: level === 'urgent' || level === 'suspicious' ? 'Yes' : (level === 'clear' ? 'No' : '')
  };
}

function validate(r, submit) {
  const errs = [];
  if (!String(r.patientName || '').trim()) errs.push('Patient name is required.');
  if (r.age !== undefined && r.age !== '' && (Number(r.age) < 0 || Number(r.age) > 120)) errs.push('Enter a valid age (0–120).');
  if (submit) {
    const oe = EXAMS.find(e => e.id === 'other'), ost = r[oe.statusKey];
    if ((ost === 'Normal' || ost === 'Abnormal') && !((r.other_0 || []).length || String(r.other_site || '').trim())) errs.push('Other focused examination: please specify the site examined.');
    PATIENT.concat(OUTCOME).forEach(f => {
      if ((f.req || (f.reqIf && f.reqIf(r))) && isVisible(f, r)) {
        const v = r[f.k];
        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) errs.push(f.label + ' is required.');
      }
    });
  }
  return errs;
}

if (typeof module !== 'undefined') module.exports = { suggestOutcome, HEADERS, toRow, flags, validate, EXAMS, PATIENT, SYMPTOMS, HISTORY, GENERAL, OUTCOME };
