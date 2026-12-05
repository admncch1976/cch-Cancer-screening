/**
 * CCH Cancer Screening – Google Sheets backend (Apps Script)
 * The Vercel app talks to this script; this script reads/writes the Google Sheet.
 *
 * ONE-TIME SETUP
 * 1. Set SECRET below to a long random string (same value goes into Vercel as SCRIPT_SECRET).
 * 2. Check SPREADSHEET_ID (the ID between /d/ and /edit in your Google Sheet URL).
 * 3. Run setup() once from the editor and approve the permissions.
 * 4. Deploy > New deployment > type "Web app"
 *      Execute as: Me      Who has access: Anyone
 *    Copy the Web app URL (ends in /exec) -> Vercel env var APPS_SCRIPT_URL.
 * After editing this file later: Deploy > Manage deployments > Edit > New version.
 */
const CONFIG = {
  SPREADSHEET_ID: '1qL1fRiI4K6lqAYuBKBbvZiD_jTjrvQS0wQz2aTyki14',
  SHEET: 'Form Responses 1',
  SECRET: 'CHANGE_ME_TO_A_LONG_RANDOM_STRING'
};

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
const DOCTOR_SHEET = 'Doctors';
const DOCTOR_HEADERS = ['Doctor Name', 'Department', 'Hospital', 'Designation / Reg. No.', 'Active'];
const N = HEADERS.length;            // 118 questionnaire columns
const ID_COL = N + 1;                // 1-based column of Screening ID (119)
const TEMP_COL = N + META_HEADERS.indexOf('Temp ID') + 1;   // 1-based column of Temp ID (126)

function setup() { ensureSheet_(); ensureDoctors_(); Logger.log('Ready: ' + SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getUrl()); }

function ensureSheet_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName(CONFIG.SHEET) || ss.insertSheet(CONFIG.SHEET);
  const all = HEADERS.concat(META_HEADERS);
  if (sh.getMaxColumns() < all.length) sh.insertColumnsAfter(sh.getMaxColumns(), all.length - sh.getMaxColumns());
  const cur = sh.getRange(1, 1, 1, all.length).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
  if (!all.every(function (h, i) { return cur[i] === h; })) {
    // Allow upgrading: older sheets used "Hospital / OPD Registration Number" and had 6 meta columns.
    const legacy = HEADERS.slice(); legacy[2] = 'Hospital / OPD Registration Number';
    const questionnaireOk = legacy.every(function (h, i) { return cur[i] === h; }) || HEADERS.every(function (h, i) { return cur[i] === h; });
    if (sh.getLastRow() <= 1 || questionnaireOk) {
      sh.getRange(1, 1, 1, all.length).setValues([all]);
      sh.setFrozenRows(1);
    } else {
      throw new Error('Row 1 of "' + CONFIG.SHEET + '" does not match the CCH template headings.');
    }
  }
  return sh;
}

function ensureDoctors_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sh = ss.getSheetByName(DOCTOR_SHEET);
  if (!sh) {
    sh = ss.insertSheet(DOCTOR_SHEET);
    sh.getRange(1, 1, 1, DOCTOR_HEADERS.length).setValues([DOCTOR_HEADERS]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function doctors_(all) {
  const sh = ensureDoctors_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { doctors: [] };
  const rows = sh.getRange(2, 1, n, DOCTOR_HEADERS.length).getDisplayValues();
  const list = rows.filter(function (r) { return String(r[0]).trim() && (all || String(r[4]).trim().toLowerCase() !== 'no'); })
    .map(function (r) { return { name: r[0], dept: r[1], hospital: r[2], desig: r[3], active: String(r[4]).trim().toLowerCase() !== 'no' }; });
  list.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  return { doctors: list };
}

function saveDoctor_(b) {
  const d = b.doctor || {};
  const name = String(d.name || '').trim();
  if (!name) return { error: 'Doctor name is required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureDoctors_();
    const n = sh.getLastRow() - 1;
    const key = String(b.key || name).trim().toLowerCase();
    let row = -1;
    if (n > 0) {
      const names = sh.getRange(2, 1, n, 1).getDisplayValues();
      for (let i = 0; i < n; i++) if (String(names[i][0]).trim().toLowerCase() === key) { row = i + 2; break; }
    }
    if (row < 0) row = sh.getLastRow() + 1;
    const active = d.active === false || d.active === 'No' ? 'No' : 'Yes';
    sh.getRange(row, 1, 1, DOCTOR_HEADERS.length).setValues([[safe_(name), safe_(d.dept || ''), safe_(d.hospital || ''), safe_(d.desig || ''), active]]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/** OPTIONAL speed-up: add a time-driven trigger (Triggers > Add trigger > keepWarm > Time-driven > Every 5 minutes)
 *  so Google keeps the script awake and the app answers faster. */
function keepWarm() { ensureSheet_(); }

function doGet() { return out_({ ok: true, service: 'CCH Cancer Screening API' }); }

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.secret !== CONFIG.SECRET) return out_({ error: 'Unauthorised' });
    if (b.action === 'list') return out_(list_());
    if (b.action === 'get') return out_(get_(b.id));
    if (b.action === 'save') return out_(save_(b));
    if (b.action === 'doctors') return out_(doctors_(false));
    if (b.action === 'saveDoctor') return out_(saveDoctor_(b));
    return out_({ error: 'Unknown action' });
  } catch (err) {
    return out_({ error: String(err && err.message || err) });
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function iso_(v) { return v instanceof Date ? v.toISOString() : String(v || ''); }

function findRow_(sh, id) {
  if (!id || sh.getLastRow() < 2) return -1;
  const f = sh.getRange(2, ID_COL, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : -1;
}

function list_() {
  const sh = ensureSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { records: [] };
  const basic = sh.getRange(2, 1, n, 10).getDisplayValues();                       // name..dept
  const outcome = sh.getRange(2, HEADERS.indexOf('Overall screening outcome') + 1, n, 1).getDisplayValues();
  const meta = sh.getRange(2, ID_COL, n, 5).getValues();                           // id,status,created,updated,by
  const temp = sh.getRange(2, TEMP_COL, n, 1).getDisplayValues();
  const rec = [];
  for (let i = 0; i < n; i++) {
    if (!meta[i][0]) continue;   // rows not created by the app (e.g. old Google Form rows) have no ID
    rec.push({
      id: String(meta[i][0]), status: String(meta[i][1]),
      created: iso_(meta[i][2]), updated: iso_(meta[i][3]), by: String(meta[i][4] || ''),
      name: basic[i][1], regNo: basic[i][2], tempId: temp[i][0], age: basic[i][3], sex: basic[i][4],
      village: basic[i][5], taluka: basic[i][6], screenDate: basic[i][7], doctor: basic[i][8], outcome: outcome[i][0]
    });
  }
  rec.sort(function (a, b) { return a.updated < b.updated ? 1 : -1; });
  return { records: rec };
}

function get_(id) {
  const sh = ensureSheet_();
  const r = findRow_(sh, String(id || '').trim());
  if (r < 0) return { error: 'Record not found.' };
  const meta = sh.getRange(r, ID_COL, 1, 6).getValues()[0];
  return { id: meta[0], status: meta[1], data: JSON.parse(meta[5] || '{}') };
}

function nextId_() {
  const year = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy');
  const p = PropertiesService.getScriptProperties();
  const key = 'CCH_COUNTER_' + year;
  const next = Number(p.getProperty(key) || 0) + 1;
  p.setProperty(key, String(next));
  return 'CCH-CS-' + year + '-' + ('00000' + next).slice(-5);
}

function nextTemp_(sh) {
  const p = PropertiesService.getScriptProperties();
  let max = Number(p.getProperty('CCH_TEMP_COUNTER') || 0);
  const n = sh.getLastRow() - 1;
  if (n > 0) sh.getRange(2, TEMP_COL, n, 1).getDisplayValues().forEach(function (v) {
    const m = /(\d+)$/.exec(String(v[0])); if (m) max = Math.max(max, Number(m[1]));
  });
  max++; p.setProperty('CCH_TEMP_COUNTER', String(max));
  return 'TEMP-' + String(max).padStart(3, '0');
}

// Stop text such as "=SUM(...)" from being run as a formula in the sheet.
function safe_(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && isNaN(Number(v))) return "'" + v;
  return v;
}

function save_(b) {
  if (!b.row || b.row.length !== N) return { error: 'Invalid record format.' };
  const status = b.status === 'Submitted' ? 'Submitted' : 'Draft';
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = ensureSheet_();
    const now = new Date();
    let id = String(b.id || '').trim();
    let r = id ? findRow_(sh, id) : -1;
    let created = now, stamp = now, temp = '';
    if (r < 0) id = nextId_();
    else { created = sh.getRange(r, ID_COL + 2).getValue() || now; stamp = sh.getRange(r, 1).getValue() || now; temp = String(sh.getRange(r, TEMP_COL).getDisplayValue() || ''); }
    // Temp ID (TEMP-001, TEMP-002 …) for patients without an MRN
    if (!temp) {
      const given = String(b.tempId || '').trim();
      if (/^TEMP-\d+$/.test(given)) temp = given;
      else if (!String(b.row[2] || '').trim()) temp = nextTemp_(sh);
    }

    const data = b.json || {};
    data.screeningId = id; data.tempId = temp; data.status = status; data.updatedAt = now.toISOString();
    const row = b.row.map(safe_);
    row[0] = stamp;
    const full = row.concat([id, status, created, now, String(b.by || ''), JSON.stringify(data), String(b.hospital || ''), temp]);

    if (r < 0) { r = sh.getLastRow() + 1; }
    sh.getRange(r, 1, 1, full.length).setValues([full]);
    return { ok: true, id: id, status: status, updated: now.toISOString(), tempId: temp };
  } finally {
    lock.releaseLock();
  }
}
