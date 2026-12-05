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

const META_HEADERS = ['Screening ID', 'Record Status', 'Created At', 'Updated At', 'Last Edited By', 'Record JSON', 'Hospital'];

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

const notMale = r => r.sex !== 'Male';
const notFemale = r => r.sex !== 'Female';

// ---------- Patient ----------
const PATIENT = [
  F('patientName', 'text', 'Patient Name', 'Patient name', { req: 1 }),
  F('regNo', 'text', 'MRN No. (OP / IP)', 'MRN no. (OP / IP)'),
  F('age', 'number', 'Age (in completed years)', 'Age (years)', { req: 1 }),
  F('sex', 'choice', 'Sex', 'Sex', { opts: ['Male', 'Female', 'Other'], req: 1 }),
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
    applies: notMale, naNote: 'Not usually applicable for a male patient.',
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
    applies: notFemale, naNote: 'Not applicable for a female patient.',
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
    const st = r[e.statusKey] || '';
    row[e.performedCol] = st === 'Normal' || st === 'Abnormal' ? 'Yes' : (st === 'Not done' ? 'No' : '');
    e.fields.forEach(f => {
      if (st === 'Normal') { if (f.t === 'tri') row[f.c] = 'Absent'; }
      else if (st === 'Abnormal' && isVisible(f, r)) put(f, r[f.k]);
    });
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
    if (r[e.statusKey] !== 'Abnormal') return;
    const pos = examFieldsVisible(e, r).filter(f => f.t === 'tri' && r[f.k] === 'Present').map(f => f.label);
    out.push({ h: e.title + ' – abnormal', v: pos.length ? pos : ['(no specific item marked Present)'] });
  });
  return out;
}

function suggestedSites(r) {
  return EXAMS.filter(e => r[e.statusKey] === 'Abnormal' && e.site).map(e => e.site);
}

function validate(r, submit) {
  const errs = [];
  if (!String(r.patientName || '').trim()) errs.push('Patient name is required.');
  if (r.age !== undefined && r.age !== '' && (Number(r.age) < 0 || Number(r.age) > 120)) errs.push('Enter a valid age (0–120).');
  if (submit) {
    PATIENT.concat(OUTCOME).forEach(f => {
      if ((f.req || (f.reqIf && f.reqIf(r))) && isVisible(f, r)) {
        const v = r[f.k];
        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) errs.push(f.label + ' is required.');
      }
    });
  }
  return errs;
}

if (typeof module !== 'undefined') module.exports = { HEADERS, toRow, flags, validate, EXAMS, PATIENT, SYMPTOMS, HISTORY, GENERAL, OUTCOME };
