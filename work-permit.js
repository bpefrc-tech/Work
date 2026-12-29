function removeLegacySourceDataControl() {
  const target = 'ดูข้อมูลworkorderทั้งหมดจากไฟล์ต้นทาง';
  document.querySelectorAll('button,a,label,[role="button"]').forEach(element => {
    const label = String(element.textContent || '').replace(/\\s+/g, '').toLowerCase();
    if (label.includes(target)) element.remove();
  });
}
removeLegacySourceDataControl();
const legacyControlObserver = new MutationObserver(removeLegacySourceDataControl);
legacyControlObserver.observe(document.documentElement, { childList: true, subtree: true });

const BPE_WORK_API_URL = 'https://sztagqafqplarggxhvny.supabase.co/functions/v1/bpe-work-api';
// Canonical internal groups and the exact BL / Location shown to users.
const LOCATION_BY_GROUP = Object.freeze({ IBL: 'BL1', BLE: 'BL2' });
// Site-level Location options are separated by IBL/BL1 and BLE/BL2.
const WORK_LOCATIONS_BY_GROUP = Object.freeze({"IBL":[["BL10","Tao Poon Station"],["BL11","Bang Sue Station"],["BL12","Kamphaeng Phet Station"],["BL13","Chatuchak Station"],["IS131","Blue L IVS_N05 (BNV06)"],["BL14","Phahon Yothin Station"],["IS141","Blue L IVS_N04 (BNV05)"],["BL15","Lat Phrao Station"],["PR15","Park & Ride Building"],["BL16","Ratchadaphisek Station"],["BL17","Sutthisan Station"],["IS171","Blue L IVS_N03 (BNV02)"],["BL18","Huai Khwang Station"],["IS181","Blue L IVS_N02 (BNV01)"],["BL19","Thailand Cultural C. Station"],["IS191","Blue L IVS_N01 (BNV00)"],["BL20","Rama 9 Station"],["BL21","Petchaburi Station"],["IS211","East Building"],["IS212","West Building"],["BL22","Sukhumvit Station"],["BL23","Queen Sirikit N.C.C. Station"],["IS231","Blue L IVS_S02 (BSV03)"],["BL24","Khlong Toei Station"],["BL25","Lumphini Station"],["BL26","Si Lom Station"],["BL27","Sam Yan Station"],["BL28","Hua Lamphong Station"],["IS282","Hua Lamphong End 2"],["BSS01","Bulk Substation 1"],["BSS02","Bulk Substation 2"],["DBR01","Rama 9 Depot"],["DBR03","Depot Main workshop"],["DBR04","Operation Control Center"],["DBR05","Rama 9 Depot Stabling Yard"],["DBR06","Train Washing Plant"],["DBR07","Rama 9 Depot, Hazardous Storage"],["DBR08","Rama 9 Depot, Waste Storage"],["DBR09","Test Track Building"],["DBR10","Permanent Way Building"],["DBR11","Guard House 1"],["DBR12","Guard House 2"],["DBR13","Cleaner building"]],"BLE":[["BL01","Tha Phra Station"],["BL02","Charan Sanitwong 13 Station"],["BL03","Fai Chai Station"],["BL04","Bang Khun Non Station"],["BL05","Bang Yi Khan Station"],["BL06","Sirindhorn Station"],["BL07","Bang Phlat Station"],["BL08","Bang O Station"],["BL09","Bang Pho Station"],["IS281","Hua Lamphong 2"],["BL29","Wat Mangkon Station"],["IS291","Intervention Shaft, IVS-29"],["BL30","Sam Yot Station"],["IS301","Intervention Shaft, IVS-30"],["BL31","Sanam Chai Station"],["IS321","Intervention Shaft, IVS-32-E1"],["BL32","Itsaraphap Station"],["IS322","Intervention Shaft, IVS-32-E2"],["BL33","Bang Phai Station"],["BL34","Bang Wa Station"],["BL35","Phet Kasem 48 Station"],["BL36","Phasi Charoen Station"],["BL37","Bang Khae Station"],["BL38","Lak Song Station"],["BSS03","Bulk Sub Station 3"],["BSS04","Bulk Sub Station 4"],["CUT01","Cut and Cover, Bang Sue Area"],["CUT02","Cut and Cover, Itsaraphap Area"],["DBL01","Lak Song Depot"],["DBL02","Administration Offices"],["DBL03","Operation Control Centre"],["DBL04","Park and Ride"],["DBL05","Main Workshop"],["DBL06","Permanent Way Workshop"],["DBL07","Dormitory Building"],["DBL08","Driver Office Building"],["DBL09","Garbage Store"],["DBL10","Dangerous Goods Building"],["DBL11","Train Washing Plant"],["DBL12","Stabling Area"],["DBL13","Test Track Area"],["DBL14","Wheel Diagnostic Building"],["DBL15","Guard House"],["DBL16","Train Cleaner 1"],["DBL17","Train Cleaner 2"]]});
function populateWorkLocationOptions(form, group, selected = '') {
 const field = form?.elements?.workLocation; if (!field) return;
 const options = WORK_LOCATIONS_BY_GROUP[normalizeGroup(group)] || [];
 field.replaceChildren();
 const placeholder = document.createElement('option'); placeholder.value=''; placeholder.textContent='เลือก Location'; field.appendChild(placeholder);
 options.forEach(([code, description]) => { const option=document.createElement('option'); option.value=code; option.textContent=code+' — '+description; field.appendChild(option); });
 field.value=options.some(([code])=>code===selected)?selected:'';
}

function normalizeGroup(value, fallback = '') {
  const key = String(value ?? '').trim().toUpperCase();
  if (key === 'IBL' || key === 'BL1') return 'IBL';
  if (key === 'BLE' || key === 'BL2') return 'BLE';
  return fallback;
}
// BL / Location is the canonical area. Prefer it over legacy group metadata
// when the two disagree (for example group=BLE but location=BL1).
function groupFromRecord(record, data = record?.data || record || {}) {
  // The central database group is authoritative for saved records.
  // It is validated against the source Work Order on write; legacy area fields
  // may be stale and must never override that canonical assignment.
  const canonical = normalizeGroup(record?.group_key) ||
    normalizeGroup(record?.group) ||
    normalizeGroup(data?.group);
  if (canonical) return canonical;
  // For unverified legacy/import rows, use explicit source evidence only.
  return explicitConcessionGroup({ data }) || '';
}
// Excel may label the same two areas as IBL/BLE or BL1/BL2, sometimes
// embedded in a longer Location / Working Area description.
function inferGroupFromValue(value) {
  const text = String(value ?? '').trim().toUpperCase();
  if (!text) return '';
  const exact = normalizeGroup(text);
  if (exact) return exact;
  if (/(^|[^A-Z0-9])(?:IBL|BL1)(?=$|[^A-Z0-9])/.test(text)) return 'IBL';
  if (/(^|[^A-Z0-9])(?:BLE|BL2)(?=$|[^A-Z0-9])/.test(text)) return 'BLE';
  return '';
}
// Prefer explicit Concession evidence over a stale or assumed group assignment.
function explicitConcessionGroup(row) {
  const data = row?.data || row || {};
  return inferGroupFromValue(data?.concession) ||
    inferGroupFromValue(data?.Concession) ||
    inferGroupFromValue(data?.sourceData?.concession) ||
    inferGroupFromValue(data?.sourceData?.Concession) ||
    inferGroupFromValue(data?.sourceData?.bl) ||
    inferGroupFromValue(data?.sourceData?.BL) ||
    inferGroupFromValue(data?.legacySource?.Concession) ||
    inferGroupFromValue(data?.legacySource?.concession) ||
    inferGroupFromValue(data?.legacySource?.bl) ||
    inferGroupFromValue(data?.legacySource?.BL) ||
    inferGroupFromValue(data?.bl) ||
    inferGroupFromValue(data?.BL) ||
    inferGroupFromValue(data?.legacyBL);
}
function showUnverifiedWorkOrderWarning(records) {
  const count = (records || []).filter(record => !groupFromRecord(record)).length;
  const feedback = $('import-feedback');
  if (!feedback) return;
  if (count) {
    feedback.textContent = `ซ่อน Work Order ${count.toLocaleString('en-US')} รายการชั่วคราว เนื่องจากไม่มี Concession / BL1 / BL2 ยืนยันพื้นที่ กรุณานำเข้า Excel ที่มีคอลัมน์ Concession เพื่อจัดกลุ่มให้ถูกต้อง`;
    feedback.style.color = '#a15c00';
  } else {
    feedback.textContent = '';
  }
}
let ambiguousWorkOrderKeys = new Set();
function canonicalizeWorkOrders(rows) {
  const chosen = new Map();
  const ambiguous = new Set();
  for (const row of rows || []) {
    const key = normalizeWorkOrder(row?.workOrder);
    if (!key || !row?.group || ambiguous.has(key)) continue;
    const previous = chosen.get(key);
    if (!previous) { chosen.set(key, row); continue; }
    const previousEvidence = explicitConcessionGroup(previous);
    const nextEvidence = explicitConcessionGroup(row);
    if (previousEvidence && nextEvidence && previousEvidence !== nextEvidence) {
      chosen.delete(key); ambiguous.add(key);
    } else if (nextEvidence && !previousEvidence) {
      chosen.set(key, row);
    } else if (!nextEvidence && !previousEvidence && previous.group !== row.group) {
      chosen.delete(key); ambiguous.add(key);
    }
  }
  ambiguousWorkOrderKeys = ambiguous;
  return [...chosen.values()];
}
const locationForGroup = group => LOCATION_BY_GROUP[normalizeGroup(group)] || '';
const groupDisplayLabel = group => {
  const normalized = normalizeGroup(group);
  return normalized ? locationForGroup(normalized) : '';
};
let cloudReady = false;
let cloudInitializationPromise = null;
async function ensureCloudReady() {
  if (cloudReady) return true;
  if (cloudInitializationPromise) await cloudInitializationPromise;
  // The user may open the form while the first startup request is still
  // completing, or after a temporary network failure. Retry initialization
  // before refusing an edit; initializeCloudAccess reloads authoritative rows.
  if (!cloudReady) {
    cloudInitializationPromise = initializeCloudAccess();
if (new URLSearchParams(location.search).get('portalImport') === '1') {
  cloudInitializationPromise.then(async () => {
    try {
      const db = await openImportedDocumentsDB();
      const item = await new Promise((resolve, reject) => {
        const tx = db.transaction(IMPORTED_DOCUMENTS_STORE, 'readonly');
        const req = tx.objectStore(IMPORTED_DOCUMENTS_STORE).get('portal-pending-import');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (!item || !item.blob) throw new Error('ไม่พบไฟล์แนบ กรุณาเลือกไฟล์อีกครั้ง');
      const input = document.getElementById('excel-import');
      if (!input) throw new Error('ไม่พบช่องรับไฟล์ในหน้า Work Permit');
      const transfer = new DataTransfer();
      transfer.items.add(new File([item.blob], item.name, { type: item.type, lastModified: item.lastModified || Date.now() }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (error) {
      const feedback = document.getElementById('import-feedback');
      if (feedback) { feedback.textContent = 'แนบไฟล์ไม่สำเร็จ: ' + (error && error.message || 'กรุณาลองใหม่'); feedback.style.color = '#a33333'; }
      else alert('แนบไฟล์ไม่สำเร็จ: ' + (error && error.message || 'กรุณาลองใหม่'));
    }
  });
}

    await cloudInitializationPromise;
  }
  return cloudReady;
}
let cloudSyncTimers = {};
let cloudSyncInFlight = {};
async function cloudApi(action, payload = {}) {
  const response = await fetch(BPE_WORK_API_URL, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      // Supabase Edge Functions require the project's publishable API key
      // even when JWT verification is disabled for this server-side gateway.
      'apikey': BPE_SUPABASE_PUBLIC_KEY
    },
    body: JSON.stringify({ action, payload })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result.message || result.error || response.statusText || 'ไม่ทราบสาเหตุ';
    throw new Error('Supabase API (' + response.status + '): ' + detail);
  }
  return result;
}

async function refreshPermitsFromCentral() {
  // Do not flush the whole device cache before reading: it may be stale and
  // can attempt to insert a Work Order that already exists centrally.
  clearTimeout(cloudSyncTimers.upsert_permits);
  if (cloudSyncInFlight.upsert_permits) {
    try { await cloudSyncInFlight.upsert_permits; } catch (error) {
      console.warn('A pending Permit sync failed; refreshing from central data:', error);
    }
  }
  const latest = await cloudApi('load', {});
  updateCentralDatabaseTimestamp(latest);
  permits = (latest.permits || []).map(record => {
    const data = normalizePermitData(record.data || {});
    const group = groupFromRecord(record, data);
    return { ...data, id: record.id, group, location: locationForGroup(group) };
  }).filter(record => record.group);
  localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
  return permits;
}
let centralDatabaseLastUpdatedAt = null;
function renderCentralDatabaseStatus(connected, updatedAt = centralDatabaseLastUpdatedAt) {
  const connection = document.getElementById('central-db-connection');
  const timestamp = document.getElementById('central-db-updated');
  if (connection) {
    connection.textContent = connected ? 'เชื่อมต่อฐานข้อมูล: ปกติ' : 'เชื่อมต่อฐานข้อมูล: ขัดข้อง';
    connection.dataset.state = connected ? 'ok' : 'error';
  }
  if (timestamp) {
    timestamp.textContent = updatedAt
      ? 'อัปเดตล่าสุดจากฐานข้อมูลกลาง: ' + new Date(updatedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Bangkok' })
      : 'อัปเดตล่าสุดจากฐานข้อมูลกลาง: ยังไม่มีข้อมูลเวลา';
  }
}
function updateCentralDatabaseTimestamp(cloud) {
  const rows = [...(cloud?.workOrders || []), ...(cloud?.permits || [])];
  const times = rows.map(row => Date.parse(row.updated_at || row.updatedAt || ''))
    .filter(value => Number.isFinite(value));
  if (times.length) centralDatabaseLastUpdatedAt = new Date(Math.max(...times)).toISOString();
  renderCentralDatabaseStatus(cloudReady);
}
function cloudSyncStatus(message, isError = false) {
  const badge = document.querySelector('.env-label');
  if (badge) {
    badge.textContent = message;
    badge.style.borderColor = isError ? '#e2a4a4' : '#8bbce8';
    badge.style.color = isError ? '#ffd7d7' : '#d5e8fa';
  }
  renderCentralDatabaseStatus(!isError && cloudReady);
}
function queueCloudSave(action, records) {
  if (!cloudReady) return;
  clearTimeout(cloudSyncTimers[action]);
  cloudSyncTimers[action] = setTimeout(async () => {
    try {
      const pending = cloudApi(action, records);
      cloudSyncInFlight[action] = pending;
      await pending;
      cloudSyncStatus('เชื่อมต่อฐานข้อมูลกลางแล้ว');
    } catch (error) {
      console.error('Cloud save failed:', error);
      cloudSyncStatus('บันทึกฐานข้อมูลไม่สำเร็จ', true);
    } finally {
      if (cloudSyncInFlight[action]) delete cloudSyncInFlight[action];
    }
  }, 450);
}
async function flushCloudSave(action) {
  clearTimeout(cloudSyncTimers[action]);
  if (cloudSyncInFlight[action]) {
    try { await cloudSyncInFlight[action]; } catch (error) { console.warn('รอการบันทึกที่ค้างอยู่ไม่สำเร็จ', error); }
  }
}
const PERMITS_STORAGE_KEY = 'bpe-work-permit-permits-v1';
// Normalize legacy database / Excel / Thai column labels before rendering.
function normalizePermitData(source = {}) {
  const pick = (...keys) => { for (const key of keys) { const value = source?.[key]; if (value !== undefined && value !== null && value !== '') return value; } return ''; };
  const list = value => Array.isArray(value) ? value : String(value || '').split(/[,;|]/).map(v => v.trim()).filter(Boolean);
  const approval = String(pick('approval', 'WP Approval', 'WP_Approval', 'เลขอนุมัติ')).trim();
  const requestNo = String(pick('requestNo', 'Permit Req. No.', 'Permit Req No', 'Permit Request No.', 'req')).trim();
  return {
    ...source,
    workOrder: String(pick('workOrder', 'Work Order', 'WORK ORDER', 'wo')).trim(),
    description: String(pick('description', 'Description', 'DESCRIPTION', 'desc')).trim(),
    approval,
    approvalLocked: approval.length >= 13,
    requestNo,
    requestNoLocked: source?.requestNoLocked === true || requestNo.length >= 12,
    workTypes: list(pick('workTypes', 'workType', 'ประเภทงาน', 'ประเภท', 'special')).map(String),
    equipment: list(pick('equipment', 'Equipment', 'อุปกรณ์ที่ใช้')).map(String),
    startDate: String(pick('startDate', 'Start Date', 'วันที่เริ่ม', 'วันที่เริ่มปฏิบัติงาน', 'start')).trim(),
    endDate: String(pick('endDate', 'End Date', 'วันที่สิ้นสุด', 'วันที่สิ้นสุดการปฏิบัติงาน', 'Target Finish', 'target_finish', 'dateEnd', 'end_date', 'end')).trim(),
    startTime: String(pick('startTime', 'Start Time', 'เวลาเริ่ม', 'เวลาเข้าทำงาน', 'timeStart')).trim(),
    endTime: String(pick('endTime', 'End Time', 'เวลาสิ้นสุด', 'เวลาสิ้นสุดการปฏิบัติงาน', 'timeEnd', 'time_end')).trim(),
    status: String(pick('status', 'Status', 'สถานะ')).trim()
  };
}
function loadPermits() {
  try {
    const saved = localStorage.getItem(PERMITS_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(p =>
      p && typeof p.id === 'string' &&
      typeof p.workOrder === 'string' &&
      (normalizeGroup(p.group) || normalizeGroup(p.location)) &&
      typeof p.startDate === 'string' &&
      typeof p.endDate === 'string'
    ).map(p => {
      const normalized = normalizePermitData(p);
      const group = normalizeGroup(p.location) || normalizeGroup(p.group);
      return {
        ...normalized,
        group,
        location: locationForGroup(group),
        workTypes: Array.isArray(p.workTypes) ? p.workTypes : [],
        equipment: Array.isArray(p.equipment) ? p.equipment : []
      };
    });
  } catch (error) {
    console.warn('ไม่สามารถอ่านข้อมูล Permit จาก Browser Storage ได้', error);
    return [];
  }
}
let permits = loadPermits();
function savePermits() {
  try {
    localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
    // A selected / dedicated BL page only writes its own Permit records.
    const saveGroup = fixedGroup || currentGroup;
    queueCloudSave('upsert_permits', permits.filter(p => p.group === saveGroup).map(p => ({ id: p.id, group: p.group, data: p })));
    return true;
  } catch (error) {
    console.error('ไม่สามารถบันทึกข้อมูล Permit ลง Browser Storage ได้', error);
    return false;
  }
}
const IMPORTED_DOCUMENTS_DB = 'bpe-work-permit-imported-documents';
const IMPORTED_DOCUMENTS_STORE = 'documents';
function openImportedDocumentsDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Browser นี้ไม่รองรับการจัดเก็บไฟล์เอกสาร'));
      return;
    }
    const request = indexedDB.open(IMPORTED_DOCUMENTS_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IMPORTED_DOCUMENTS_STORE)) {
        db.createObjectStore(IMPORTED_DOCUMENTS_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('เปิดพื้นที่จัดเก็บไฟล์เอกสารไม่สำเร็จ'));
    request.onblocked = () => reject(new Error('พื้นที่จัดเก็บไฟล์เอกสารถูกใช้งานค้างอยู่ กรุณาปิดแท็บเว็บไซต์อื่นแล้วลองใหม่'));
  });
}
async function saveImportedDocument(file, group) {
  const db = await openImportedDocumentsDB();
  const id = 'latest-import'; // เก็บเฉพาะไฟล์ Excel ล่าสุด โดยเขียนทับไฟล์นำเข้าก่อนหน้า
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(IMPORTED_DOCUMENTS_STORE, 'readwrite');
      transaction.objectStore(IMPORTED_DOCUMENTS_STORE).put({
        id,
        name: file.name,
        type: file.type || '',
        size: file.size,
        lastModified: file.lastModified || 0,
        importedAt: new Date().toISOString(),
        group,
        blob: file
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error('บันทึกไฟล์ Excel ไม่สำเร็จ'));
      transaction.onabort = () => reject(transaction.error || new Error('การบันทึกไฟล์ Excel ถูกยกเลิก'));
    });
    return id;
  } finally {
    db.close();
  }
}
const WORK_ORDERS_STORAGE_KEY = 'bpe-work-permit-work-orders-v1';
const pageParams = new URLSearchParams(location.search);
const viewMode = ['orders','permits','all'].includes(pageParams.get('view')) ? pageParams.get('view') : 'all';
// Permit view uses the same page frame as the Work Order view.
function fixedGroupForShell() { return document.body.dataset.workGroup === 'IBL'; }
if (pageParams.get('embed') === '1') {
  const embedStyle = document.createElement('style');
  embedStyle.textContent = `
    .app-header,.welcome-strip,.work-page-nav,.group-switch,
    .panel--orders,.admin-queue-panel { display:none !important; }
    .dashboard { grid-template-columns:minmax(0,1fr) !important; max-width:none !important; width:100%; }
    .panel--permits { grid-column:1 / -1; width:100%; margin-top:0 !important; }
    body { padding-top:0 !important; }
  `;
  document.head.appendChild(embedStyle);
}
const fixedGroup = document.body.dataset.workGroup;
// Keep BL1 / BL2 strictly separate; dedicated pages are additionally hard-scoped.
const allGroupsView = false;
let currentGroup = fixedGroup ? normalizeGroup(fixedGroup) : normalizeGroup(pageParams.get('group'), 'IBL');
if (fixedGroup) {
  // Dedicated IBL/BLE pages must never show a group selector. Remove it from
  // the DOM (CSS display rules can otherwise override the browser [hidden] style).
  document.querySelectorAll('.group-switch').forEach(el => el.remove());
  const heading = document.querySelector('.app-header h1');
  if (heading) heading.textContent = `Work Permit – ${groupDisplayLabel(fixedGroup)}`;
  const intro = document.querySelector('.welcome-strip h2');
  if (intro) intro.textContent = `จัดการงานและใบอนุญาต ${groupDisplayLabel(fixedGroup)}`;
  document.title = `Work Permit ${groupDisplayLabel(fixedGroup)} | BPE`;
}
document.querySelectorAll('.group-tab').forEach(tab => tab.classList.toggle('is-active', tab.dataset.group === currentGroup));
if (pageParams.has('view') && (viewMode === 'orders' || viewMode === 'permits')) {
  const ordersPanel = document.querySelector('.panel--orders');
  const permitsPanel = document.querySelector('.panel--permits');
  const adminQueue = document.querySelector('.admin-queue-panel');
  if (ordersPanel) ordersPanel.hidden = viewMode !== 'orders';
  if (permitsPanel) permitsPanel.hidden = viewMode !== 'permits';
  if (adminQueue) adminQueue.hidden = true;
  const heading = document.querySelector('.app-header h1');
  if (heading) heading.textContent = viewMode === 'orders' ? 'รายการ Work Order' : 'Permit ที่ขอแล้ว';
  document.querySelectorAll('.work-page-nav a').forEach(link => link.classList.toggle('is-active', link.dataset.page === viewMode));
  const welcome = document.querySelector('.welcome-strip');
  if (welcome) welcome.hidden = true;
  const notice = document.querySelector('.notice');
  if (notice) notice.hidden = true;
  if (viewMode === 'permits') {
    document.body.classList.add('permit-page-view');
    const layoutStyle = document.createElement('style');
    layoutStyle.id = 'permit-page-view-layout';
    layoutStyle.textContent = `
      body.permit-page-view .dashboard { display:grid !important; grid-template-columns:minmax(0,1fr) !important; max-width:1480px; width:calc(100% - 32px); margin:18px auto 28px; }
      body.permit-page-view .panel--permits { grid-column:1 / -1; width:100%; min-width:0; margin:0; }
      body.permit-page-view .panel--permits .table-wrap { max-width:100%; }
      body.permit-page-view .permit-area-switch{display:flex;gap:10px;margin:0 0 18px;flex-wrap:wrap}
      body.permit-page-view .permit-area-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:112px;padding:10px 22px;border:1px solid #c9ddf4;border-radius:13px;background:#fff;color:#174c82;font-weight:800;text-decoration:none;box-shadow:0 5px 15px #174c8010;transition:transform .18s,box-shadow .18s}
      body.permit-page-view .permit-area-switch a:hover{transform:translateY(-2px);box-shadow:0 8px 20px #1477c52b}
      body.permit-page-view .permit-area-switch a.is-active{color:#fff;border-color:#0876d1;background:linear-gradient(120deg,#0752a0,#168de0);box-shadow:0 0 0 3px #168de026,0 8px 22px #0876d13d}
      body.permit-page-view .permit-filter-toolbar{display:grid;grid-template-columns:minmax(220px,1.5fr) repeat(3,minmax(140px,1fr)) auto;gap:10px;margin:0 0 16px;align-items:center}
      body.permit-page-view .permit-filter-toolbar input,body.permit-page-view .permit-filter-toolbar select{width:100%;min-width:0;min-height:44px;padding:9px 12px;border:1px solid #d5e4f5;border-radius:12px;background:#fff;color:#183b60;box-shadow:0 4px 12px #164b800c}
      body.permit-page-view .permit-refresh{min-height:44px;padding:9px 16px;border:0;border-radius:12px;background:linear-gradient(120deg,#087b59,#18a879);color:#fff;font-weight:800;cursor:pointer;white-space:nowrap;box-shadow:0 6px 16px #0b98602b}
      body.permit-page-view .permit-refresh:hover{filter:brightness(1.06);transform:translateY(-1px)}
      body.permit-page-view .permit-single-table{width:100%;border:1px solid #dce8f7;border-radius:16px;box-shadow:0 8px 22px #164b8010}
      body.permit-page-view .permit-table{width:100%;min-width:1120px}
      @media(max-width:980px){body.permit-page-view .permit-filter-toolbar{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:700px){body.permit-page-view .permit-filter-toolbar{grid-template-columns:1fr}body.permit-page-view .permit-area-switch a{flex:1}}
      @media(max-width:700px) { body.permit-page-view .dashboard { width:calc(100% - 16px); margin:10px auto 24px; } }
    `;
    document.head.appendChild(layoutStyle);
  }
} else if (viewMode === 'all') {
  // Keep the BL1 / BL2 selector visible on the main Work Permit page.
  const heading = document.querySelector('.app-header h1');
  if (heading) heading.textContent = `Work Permit – ${groupDisplayLabel(currentGroup)}`;
}
// Compact embed mode is used by WP Approval to display only the saved Permit list.
if (pageParams.get('embed') === '1' && viewMode === 'permits' && fixedGroup) {
  document.body.classList.add('wp-approval-embed');
  const style = document.createElement('style');
  style.id = 'wp-approval-embed-style';
  style.textContent = `
    body.wp-approval-embed { min-width: 320px; background: #f4f6f9; }
    body.wp-approval-embed .app-header,
    body.wp-approval-embed .work-page-nav,
    body.wp-approval-embed .mobile-bottom-nav,
    body.wp-approval-embed .welcome-strip,
    body.wp-approval-embed .notice,
    body.wp-approval-embed .work-footer,
    body.wp-approval-embed .panel--orders,
    body.wp-approval-embed .mobile-my-requests,
    body.wp-approval-embed .mobile-utility-panel { display: none !important; }
    body.wp-approval-embed .dashboard { display: block !important; width: 100%; max-width: none; margin: 0; padding: 0; gap: 0; }
    body.wp-approval-embed .panel--permits { display: block !important; min-height: 100vh; margin: 0; padding: 14px; border: 0; border-radius: 0; box-shadow: none; }
    body.wp-approval-embed .panel--permits .mobile-section-intro { display: none !important; }
    body.wp-approval-embed .panel--permits .panel-heading { margin-bottom: 12px; }
    body.wp-approval-embed .panel--permits .table-wrap { max-width: 100%; }
    @media (max-width: 700px) { body.wp-approval-embed .panel--permits { padding: 10px 8px; } }

    body.wp-approval-embed{min-width:320px;background:linear-gradient(180deg,#edf5ff 0%,#f8fbff 240px,#fff 100%)}
    body.wp-approval-embed .panel--permits{padding:22px clamp(12px,2vw,28px);background:transparent}
    body.wp-approval-embed .permit-premium-hero{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:23px 28px;margin:0 0 18px;border-radius:20px;color:#fff;background:linear-gradient(110deg,#063578,#086cc9 65%,#36a4ef);box-shadow:0 12px 28px rgba(8,76,153,.2);position:relative;overflow:hidden}
    body.wp-approval-embed .permit-premium-hero:after{content:"";position:absolute;width:260px;height:260px;border:1px solid #ffffff30;border-radius:50%;right:25px;top:-160px;box-shadow:0 0 0 25px #ffffff0c,0 0 0 50px #ffffff0a}
    body.wp-approval-embed .permit-premium-kicker{font-size:10px;letter-spacing:1.8px;color:#c6e4ff;font-weight:700}
    body.wp-approval-embed .permit-premium-hero h2{color:#fff;font-size:clamp(22px,2.5vw,30px);margin:4px 0}
    body.wp-approval-embed .permit-premium-hero p{margin:0;color:#d7ebff;font-size:13px}
    body.wp-approval-embed .permit-premium-shield{display:grid;place-items:center;width:58px;height:58px;border-radius:18px;background:#ffffff20;border:1px solid #ffffff55;font-size:32px;font-weight:900;box-shadow:0 0 24px #8ed5ff55;z-index:1}
    body.wp-approval-embed .permit-premium-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:20px}
    body.wp-approval-embed .permit-stat{display:flex;align-items:center;gap:13px;padding:15px;border:1px solid #e0eaf7;border-radius:18px;background:#fff;box-shadow:0 6px 18px #164b8010;min-width:0}
    body.wp-approval-embed .permit-stat-icon{display:grid;place-items:center;flex:0 0 43px;height:43px;border-radius:50%;font-size:22px;font-weight:900;background:#eaf3ff;color:#0871d4}
    body.wp-approval-embed .permit-stat small{display:block;color:#667d98;font-size:12px}
    body.wp-approval-embed .permit-stat strong{display:block;color:#102f58;font-size:27px;line-height:1.2;font-weight:800}
    body.wp-approval-embed .permit-stat--approved .permit-stat-icon{background:#e2f8ec;color:#08a45a}
    body.wp-approval-embed .permit-stat--pending .permit-stat-icon{background:#fff2df;color:#ef941e}
    body.wp-approval-embed .permit-stat--other .permit-stat-icon{background:#ffe8ed;color:#e43c61}
    body.wp-approval-embed .panel-heading{margin-bottom:12px}
    body.wp-approval-embed .panel-heading h2{font-size:19px}
    body.wp-approval-embed .panel--permits .toolbar{display:grid;grid-template-columns:minmax(180px,1fr) 180px;gap:10px;margin-bottom:16px}
    body.wp-approval-embed .panel--permits .toolbar input,body.wp-approval-embed .panel--permits .toolbar select{min-height:46px;border:1px solid #d7e5f6;border-radius:14px;padding:10px 14px;background:#fff;box-shadow:0 4px 12px #1b4d7c0c}
    body.wp-approval-embed .permit-single-table{border:1px solid #dce8f7;border-radius:16px;box-shadow:0 8px 22px #164b8010}
    body.wp-approval-embed .permit-table{font-size:12px;min-width:1120px}
    body.wp-approval-embed .permit-table th{background:#eaf2ff;color:#153d70;font-weight:800;border-bottom:1px solid #d7e5f6}
    body.wp-approval-embed .permit-table td{padding:12px 11px;border-bottom:1px solid #edf2f9}
    body.wp-approval-embed .permit-table tbody tr:hover td{background:#f5f9ff}
    body.wp-approval-embed .permit-table .status-select{border-radius:99px;padding:6px 11px;font-weight:700}
    body.wp-approval-embed .permit-table .button{border-radius:10px}
    body.wp-approval-embed .permit-table .button--quiet{background:#eaf3ff;color:#12539a}
    @media(max-width:760px){body.wp-approval-embed .panel--permits{padding:12px 8px}body.wp-approval-embed .permit-premium-hero{padding:17px;border-radius:15px}body.wp-approval-embed .permit-premium-shield{width:44px;height:44px;font-size:24px}body.wp-approval-embed .permit-premium-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}body.wp-approval-embed .permit-stat{padding:11px;gap:9px;border-radius:14px}body.wp-approval-embed .permit-stat-icon{flex-basis:36px;height:36px;font-size:18px}body.wp-approval-embed .permit-stat strong{font-size:22px}body.wp-approval-embed .panel--permits .toolbar{grid-template-columns:1fr}body.wp-approval-embed .panel-heading{align-items:flex-start}}

  `;
  document.head.appendChild(style);
}
function setDesktopPage(page) {
  const targets = {
    orders: document.querySelector('.panel--orders'),
    permits: document.querySelector('.panel--permits'),
    calendar: $('mobile-calendar-panel'),
    more: $('mobile-more-panel')
  };
  Object.entries(targets).forEach(([key, panel]) => {
    if (!panel) return;
    panel.hidden = key !== page;
    if (key === 'calendar' || key === 'more') panel.style.display = key === page ? 'block' : '';
  });
  document.querySelectorAll('.work-page-nav a').forEach(link => link.classList.toggle('is-active', link.dataset.page === page));
  const heading = document.querySelector('.app-header h1');
  if (heading) heading.textContent = ({orders:'รายการ Work Order', permits:'Permit ที่ขอแล้ว', calendar:'ปฏิทินการทำงาน', more:'เพิ่มเติม'})[page] || 'Work Permit';
  const url = new URL(location.href);
  if (page === 'orders' || page === 'permits') url.searchParams.set('view', page);
  else { url.searchParams.delete('view'); url.hash = page; }
  history.replaceState({}, '', url);
}
document.querySelectorAll('.work-page-nav a[data-page]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  setDesktopPage(link.dataset.page);
}));

function loadWorkOrders() {
  try {
    const saved = localStorage.getItem(WORK_ORDERS_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(row => {
      const group = normalizeGroup(row?.location) || normalizeGroup(row?.group);
      return group ? { ...row, group } : null;
    }).filter(row =>
      row && typeof row.workOrder === 'string' &&
      typeof row.description === 'string'
    );
  } catch (error) {
    console.warn('ไม่สามารถอ่านข้อมูล Work Order จาก Browser Storage ได้', error);
    return [];
  }
}
let workOrders = loadWorkOrders();
function saveWorkOrders() {
  try {
    localStorage.setItem(WORK_ORDERS_STORAGE_KEY, JSON.stringify(workOrders));
    const records = workOrders.map(row => ({
      id: `${row.group}:${String(row.workOrder || '').trim().replace(/\s+/g, ' ').toUpperCase()}`,
      group: row.group,
      data: row
    }));
    queueCloudSave('upsert_work_orders', records);
    return true;
  } catch (error) {
    console.error('ไม่สามารถบันทึกข้อมูล Work Order ลง Browser Storage ได้', error);
    return false;
  }
}
const $ = id => document.getElementById(id);
const dialog = $('permit-dialog');
// Technician directory is separated by work group. Add BLE names when supplied.
const TECHNICIAN_NAMES = {
  IBL: [
    'นายเชษฐา สุวรรณวงค์',
    'นางสาวอันธิกา เครือวัลย์',
    'นางสาวกฤษณา จิรนาถโภคิน',
    'นายประเสริฐ ธรรมนาม',
    'นายสุขสันต์ บรรจงแก้ว',
    'นายภาคิณ ผึ้งแสวงผล',
    'นายชัยสิทธิ์ เสมอเหมือน',
    'นายณัฐพล ทำทอง',
    'นายอลงกรณ์ วงค์ขุนทอง',
    'นายอำนาจ แสงสว่าง',
    'นายจักรินทร์ แก้วอุดม',
    'นายดิศรณ์ เพชรพร้อมนาค',
    'ว่าที่ ร.ต. อภิทธิ์ ไก่แก้ว',
    'นายนันทปรีชา ทองมั่นวิบูลศรี',
    'นายมุคลิส เด็งมาตู',
    'นายอานนท์ ไทยเจริญ',
    'นายภาธร รอดนาโพธิ์',
    'นายฉันทัต เอี่ยมสวรรค์',
    'นายณภัทร พันธ์ยิ้ม',
    'นายพัฒนพงษ์ แป้นจันทร์',
    'นายพนมกร รีอินทร์',
    'นายจุฑาพัฒณ์ รักณรงค์'
  ],
  BLE: [
    'นายศิวดล บุญโย',
    'นางสาวมัทวัน ประมูลวงค์',
    'นายชนานันท์ อุตมัง',
    'นายชาญณรงค์ ตันติกิตติชัยกุล',
    'นายพีระพัฒน์ พิมพ์มานะกิจ',
    'นายธีระพงษ์ บัวผัน',
    'นางสาวฐิติวรรณ เจียมสุวรรณ',
    'นางสาวปภัสสร พวงศรี',
    'นายชนกภัทร์ วรรณพราหม',
    'นางสาวศิริวรรณ คงสำรวย',
    'นางสาวธนาภรณ์ แบบอย่าง',
    'นายศตยา ไตรรัตน์',
    'นายธรรมนูญ แววศรีทิม',
    'นางสาวอรพิมล เวชทวีการ',
    'นางสาวอรุชา วังยายฉิม',
    'นายศรัญยู ถิ่นทัพไทย',
    'นายณรงค์ศักดิ์ จำศิล',
    'นายจักรพรรดิ ต๊ะศรี',
    'นายรติพงศ์ วงค์ประสูตร์',
    'นายณัฐสิทธิ์ เขาพลอยแหวน',
    'นายสุวิทยา ชัยปัญญา'
  ]
};
function technicianNameStorageKey(group) {
  return `bpe-work-technician-name-${group}-v1`;
}
function populateTechnicianNames(group) {
  const field = $('permit-form')?.elements?.requesterName;
  if (!field) return;
  let profile = {};
  try { profile = JSON.parse(localStorage.getItem('bpe-work-technician-profile-v1') || '{}') || {}; } catch (error) {}
  const storageKey = technicianNameStorageKey(group);
  // Requester selection is strictly scoped to the active work group.
  // Never fall back to the legacy shared requesterName profile, which could leak
  // an IBL selection into BLE (or vice versa).
  const savedName = localStorage.getItem(storageKey) || '';
  const historicalNames = permits.filter(permit => permit.group === group && String(permit.requesterName || '').trim()).map(permit => String(permit.requesterName).trim());
  const names = [...new Set([...(TECHNICIAN_NAMES[group] || []), ...historicalNames, savedName].filter(Boolean))];
  field.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'เลือก';
  field.appendChild(placeholder);
  names.forEach(name => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    field.appendChild(option);
  });
  if (savedName) {
    field.value = savedName;
    if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey, savedName);
  } else field.value = '';
}
// Remember the selected technician separately on this device for IBL and BLE;
// keep the PIC value in its existing device-local profile.
try {
  const profile = JSON.parse(localStorage.getItem('bpe-work-technician-profile-v1') || 'null');
  const picField = $('permit-form')?.elements?.pic;
  if (picField && profile) picField.value = profile.pic || '';
  populateTechnicianNames(currentGroup);
} catch (error) { console.warn('ไม่สามารถอ่านข้อมูลผู้ขอที่บันทึกไว้ในอุปกรณ์นี้ได้', error); }
$('permit-form')?.elements?.requesterName?.addEventListener('change', event => {
  const group = fixedGroup || $('permit-form')?.dataset.group || currentGroup;
  localStorage.setItem(technicianNameStorageKey(group), event.target.value);
});
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buddhistYear = year => year >= 2400 ? year : year + 543;
const thaiDate = value => { if (!value) return ''; const [y,m,d] = value.split('-').map(Number); return `${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${buddhistYear(y)}`; };
const thaiTime = value => {
  // Keep the exact 24-hour wall-clock time entered when the Permit was created.
  if (!value) return '';
  const match = String(value).match(/^(\d{2}):(\d{2})$/);
  return match ? `${match[1]}:${match[2]}` : '';
};
const dateRange = (start, end) => {
  if (!start || !end) return '';
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const startText = `${String(sd).padStart(2,'0')}`;
  const endText = `${String(ed).padStart(2,'0')}`;
  if (sy === ey && sm === em) return `${startText}-${endText}/${String(sm).padStart(2,'0')}/${buddhistYear(sy)}`;
  return `${thaiDate(start)}-${thaiDate(end)}`;
};
const monthInfo = date => { const [year,month] = date.split('-').map(Number); return {key:`${year}-${String(month).padStart(2,'0')}`, year, month}; };
const monthHeading = (items, info) => new Intl.DateTimeFormat('th-TH', { month: 'long' }).format(new Date(info.year, info.month - 1, 1));
// A Permit remains active through its end date (inclusive). Use local calendar
// dates so the lock changes at midnight in the user's timezone.
function localTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
function normalizeWorkOrder(value) {
  // Treat case and accidental spaces as the same Work Order identifier.
  return String(value ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
}
function sameWorkOrder(a, b) {
  return a.group === b.group &&
    normalizeWorkOrder(a.workOrder) !== '' &&
    normalizeWorkOrder(a.workOrder) === normalizeWorkOrder(b.workOrder);
}
// A Permit may only match a Work Order inside the same canonical BL group.
// Never let a record in BL1 block, appear in, or be edited from BL2 (or vice versa).
function sameWorkOrderAnywhere(a, b) {
  return sameWorkOrder(a, b);
}
function workOrderStatus(row) {
  // The imported source columns are authoritative. Check them before the
  // normalized compatibility field so a newly named status column is not
  // masked by an older cached row.status value.
  const sources = [row?.sourceData || {}, row?.legacySource || {}, row || {}];
  const preferredKeys = ['Work Status', 'WorkStatus', 'Job Status', 'JobStatus',
    'Assignment Status', 'Assign Status', 'System Status', 'User Status', 'Status',
    'สถานะงาน', 'สถานะ', 'สถานะใบสั่งงาน', 'สถานะ Work Order'];
  for (const source of sources) {
    for (const key of preferredKeys) {
      const value = source?.[key];
      if (value !== null && value !== undefined && String(value).trim()) return String(value).trim();
    }
  }
  // Automatically accept every present and future source header containing
  // "status" or "สถานะ", without maintaining a fixed list of status values.
  for (const source of sources) {
    const entry = Object.entries(source).find(([key, value]) =>
      /status|สถานะ/i.test(String(key)) && value !== null && value !== undefined && String(value).trim()
    );
    if (entry) return String(entry[1]).trim();
  }
  return String(row?.status ?? row?.Status ?? '').trim();
}
function workOrderConcession(row) {
  const source = row?.sourceData || row?.legacySource || {};
  return String(row?.concession ?? row?.Concession ?? row?.bl ?? row?.BL ??
    source?.Concession ?? source?.concession ?? '').trim().toUpperCase();
}
function isFinishedWorkOrder(row) {
  // Source records can arrive in several shapes: flattened rows, nested data,
  // sourceData, or legacySource. Walk every nested object so no source status
  // column can be hidden by a normalized or compatibility field.
  const excluded = new Set(['FINISH', 'COMPLETE', 'WDVMMNGAPPR']);
  const visited = new Set();
  const scan = value => {
    if (!value || typeof value !== 'object' || visited.has(value)) return false;
    visited.add(value);
    for (const [key, child] of Object.entries(value)) {
      if (/status|สถานะ/i.test(String(key))) {
        const normalized = String(child ?? '').normalize('NFKC').trim().toUpperCase().replace(/[\s\u200B-\u200D\uFEFF]+/g, '');
        if (excluded.has(normalized)) return true;
      }
      if (child && typeof child === 'object' && scan(child)) return true;
    }
    return false;
  };
  return scan(row) || excluded.has(String(workOrderStatus(row) ?? '').normalize('NFKC').trim().toUpperCase().replace(/[\s\u200B-\u200D\uFEFF]+/g, ''));
}
function bangkokDateTimeKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + '-' + values.month + '-' + values.day + 'T' +
    values.hour + ':' + values.minute + ':' + values.second;
}
function permitExpiryKey(permit) {
  const rawDate = String(permit?.endDate || '').trim();
  if (!rawDate) return '';
  let year, month, day;
  let match = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    year = Number(match[1]); month = Number(match[2]); day = Number(match[3]);
  } else {
    // Support legacy Thai date values (DD/MM/YYYY or DD-MM-YYYY), including
    // Buddhist Era years, without changing the stored Permit record.
    match = rawDate.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (!match) return '';
    day = Number(match[1]); month = Number(match[2]); year = Number(match[3]);
  }
  if (year >= 2400) year -= 543;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return '';
  const rawTime = String(permit?.endTime || '').trim();
  let hour = 23, minute = 59, second = 59;
  if (rawTime) {
    const time = rawTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(AM|PM)?$/i);
    if (time) {
      hour = Number(time[1]); minute = Number(time[2]); second = Number(time[3] || 0);
      const meridiem = String(time[4] || '').toUpperCase();
      if (meridiem === 'PM' && hour < 12) hour += 12;
      if (meridiem === 'AM' && hour === 12) hour = 0;
      if (hour > 23 || minute > 59 || second > 59) return '';
    } else {
      // An unrecognized legacy time must not lock a Work Order forever.
      // Keep the date as the safe fallback and expire it at end-of-day.
      hour = 23; minute = 59; second = 59;
    }
  }
  return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-') +
    'T' + [String(hour).padStart(2, '0'), String(minute).padStart(2, '0'), String(second).padStart(2, '0')].join(':');
}
function isPermitExpired(permit, nowKey = bangkokDateTimeKey()) {
  const expiryKey = permitExpiryKey(permit);
  return Boolean(expiryKey && nowKey >= expiryKey);
}
// Refresh the Work Order actions while the page remains open so a Permit
// becomes requestable immediately after its Bangkok end date/time has passed.
let permitExpiryRefreshTimer = null;
function startPermitExpiryRefresh() {
  if (permitExpiryRefreshTimer) return;
  permitExpiryRefreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !dialog?.open) renderOrders();
  }, 15000);
}
// Apply the same expiry-based re-request rule only on the dedicated BL1 and BL2 pages.
function isExpiryReRequestRule() {
  // Every Work Order entry point uses the same expiry-only re-request rule.
  // Permit Req. No. and WP Approval never keep an expired Permit active.
  return true;
}
function activePermitForOrder(row) {
  if (isExpiryReRequestRule()) {
    // Any existing BL1/BL2 Permit blocks a new request until its exact end date/time
    // has passed, regardless of request / approval number or displayed status.
    return permits.find(p => sameWorkOrderAnywhere(p, row) && !isPermitExpired(p));
  }
  return permits.find(p =>
    sameWorkOrder(p, row) &&
    !['ยกเลิก', 'ปิดงาน'].includes(p.status)
  );
}
function overlappingPermits(row, startDate, endDate) {
  return permits.filter(p =>
    sameWorkOrder(p, row) &&
    (isExpiryReRequestRule()
      ? !isPermitExpired(p)
      : !['ยกเลิก', 'ปิดงาน'].includes(p.status)) &&
    p.startDate && p.endDate &&
    p.startDate <= endDate &&
    p.endDate >= startDate
  );
}
function sameSelection(a, b) {
  const normalize = values => [...(values || [])].map(String).sort().join('|');
  return normalize(a) === normalize(b);
}
function selectionChanged(existing, workTypes, equipment) {
  // The exception applies when either the work type OR the equipment differs.
  return !sameSelection(existing.workTypes, workTypes) || !sameSelection(existing.equipment, equipment);
}
function workOrderMissingRequiredFields(row) {
  const missing = [];
  if (!String(row?.workOrder || '').trim()) missing.push('Work Order');
  if (!String(row?.description || '').trim()) missing.push('Description');
  if (!String(row?.type || '').trim()) missing.push('Work Type');
  if (!String(row?.status || '').trim()) missing.push('Work Status');
  if (!explicitConcessionGroup(row)) missing.push('Concession (BL1/BL2)');
  return missing;
}
function workOrderSourceDetails(row) {
  const source = row?.sourceData && typeof row.sourceData === 'object'
    ? row.sourceData
    : row || {};
  const hiddenKeys = new Set(['sourceData','group','group_key','legacySource']);
  const entries = Object.entries(source).filter(([key,value]) =>
    !hiddenKeys.has(key) && value !== null && value !== undefined && String(value).trim() !== ''
  );
  if (!entries.length) return '<p class="empty-note">ไม่มีรายละเอียดเพิ่มเติมจากไฟล์ต้นทาง</p>';
  return '<div class="work-order-source-grid">' + entries.map(([key,value]) =>
    '<div class="work-order-source-field"><span>' + escapeHtml(key) + '</span><strong>' +
    escapeHtml(Array.isArray(value) ? value.join(', ') : String(value)) + '</strong></div>'
  ).join('') + '</div>';
}
function renderOrders() {
  const query = $('order-search').value.trim().toLowerCase(), type = $('type-filter').value;
  // The database group_key has already been validated and normalized by groupFromRecord.
  // Use that canonical group as the single area filter; a second text-based BL filter
  // can hide valid current records when legacy column aliases differ.
  const rows = workOrders.filter(row =>
    // Fail closed on incomplete imported records: a row without Work Type or
    // Work Status cannot be validated safely for Permit creation. This also
    // prevents legacy rows whose source status was dropped during import from
    // appearing as if they were eligible.
    !isFinishedWorkOrder(row) &&
    String(row.type ?? '').trim() !== '' &&
    String(workOrderStatus(row) ?? '').trim() !== '' &&
    (allGroupsView || row.group === currentGroup) &&
    (type === 'ALL' || row.type === type) &&
    `${row.workOrder} ${row.description} ${row.type}`.toLowerCase().includes(query)
  );
  $('order-count').textContent = `${rows.length} รายการ`;
  $('orders-empty').hidden = rows.length > 0;
  $('orders-body').innerHTML = rows.map((row,i) => {
    const activePermit = activePermitForOrder(row);
    const workStatus = workOrderStatus(row);
    const statusLabel = workStatus || 'ไม่ระบุสถานะงาน';
    const statusClassName = /assign/i.test(workStatus) ? 'work-order-status--assigned' : /complete|closed|เสร็จ|ปิดงาน/i.test(workStatus) ? 'work-order-status--complete' : /cancel|ยกเลิก/i.test(workStatus) ? 'work-order-status--cancelled' : 'work-order-status--default';
    const missingRequired = workOrderMissingRequiredFields(row);
    const canEditPermit = activePermit && !String(activePermit.requestNo || '').trim() && !String(activePermit.approval || '').trim();
    const action = activePermit
      ? '<span class="permit-requested-badge">มี Permit แล้ว</span>' + (canEditPermit
          ? '<button type="button" class="button button--quiet edit-from-order" data-index="'+i+'">แก้ไขคำขอ</button>'
          : '<span class="permit-requested-badge">กรอกเลข Permit แล้ว · แก้ไขไม่ได้</span>')
      : missingRequired.length
        ? '<button type="button" class="button button--quiet" disabled>ข้อมูล Work Order ไม่ครบ</button>'
        : `<button type="button" class="button button--primary create-from-order" data-index="${i}">สร้าง Permit</button>`;
    return `<article class="work-order-card">
      <div class="work-order-card-head"><div class="work-order-identity"><strong>${escapeHtml(row.workOrder)}</strong></div><div class="work-order-card-badges"><span class="work-order-type">Concession: ${escapeHtml(locationForGroup(row.group))}</span><span class="work-order-type">ประเภท: ${escapeHtml(row.type || 'ไม่ระบุประเภท')}</span><span class="work-order-status ${statusClassName}">สถานะงาน: ${escapeHtml(statusLabel)}</span></div></div>
      <div class="work-order-description"><span>DESCRIPTION</span><p>${escapeHtml(row.description || 'ไม่มีรายละเอียด')}</p></div>
      ${missingRequired.length ? '<p class="import-feedback" style="color:#a33333">ยังสร้าง Permit ไม่ได้ — ข้อมูลจำเป็นขาด: ' + escapeHtml(missingRequired.join(', ')) + '</p>' : ''}
      <div class="work-order-card-actions">${action}</div>
    </article>`;
  }).join('');
  const openPermitForm = (button, existingPermit = null) => {
    const row = rows[Number(button.dataset.index)];
    if (!row) return;
    if (isFinishedWorkOrder(row)) {
      alert('Work Order นี้มีสถานะ COMPLETE, FINISH หรือ WDVMMNGAPPR จึงไม่สามารถสร้าง Permit ได้');
      renderOrders();
      return;
    }
    const missingRequired = workOrderMissingRequiredFields(row);
    if (missingRequired.length) {
      alert('ไม่สามารถสร้าง Permit ได้ เนื่องจากข้อมูล Work Order ไม่ครบ: ' + missingRequired.join(', ') + ' กรุณาแก้ไขข้อมูลต้นทางและนำเข้าใหม่');
      return;
    }
    const form = $('permit-form');
    form.reset();
    // Dedicated IBL/BLE routes are authoritative; never inherit another group's form state.
    form.dataset.group = fixedGroup || row.group || currentGroup;
    delete form.dataset.editPermitId;
    // Bind the form to the Work Order's group before loading its name list.
    form.dataset.group = fixedGroup || existingPermit?.group || row.group || currentGroup;
    try {
      const profile = JSON.parse(localStorage.getItem('bpe-work-technician-profile-v1') || 'null');
      populateTechnicianNames(form.dataset.group);
      if (profile) form.elements.pic.value = profile.pic || '';
    } catch (error) { console.warn('อ่านข้อมูลผู้ขอไม่สำเร็จ', error); }
    form.elements.workOrder.value = row.workOrder;
    form.elements.description.value = row.description;
    form.dataset.changeReview = '0';
    const heading = form.querySelector('.dialog-heading h2');
    const submit = form.querySelector('button[type="submit"]');
    if (existingPermit) {
      form.dataset.editPermitId = existingPermit.id;
      const requesterField = form.elements.requesterName;
      // Only names belonging to this Permit's group are selectable during edit.
      // Historical names from the same group are already included by populateTechnicianNames().
      requesterField.value = Array.from(requesterField.options).some(option => option.value === existingPermit.requesterName)
        ? existingPermit.requesterName
        : '';
      form.elements.pic.value = existingPermit.pic || '';
      form.elements.startDate.value = existingPermit.startDate || '';
      form.elements.endDate.value = existingPermit.endDate || '';
      form.elements.startTime.value = existingPermit.startTime || '';
      form.elements.endTime.value = existingPermit.endTime || '';
      form.elements.notes.value = existingPermit.notes || '';
      form.querySelectorAll('input[name="workType"]').forEach(field => field.checked = (existingPermit.workTypes || []).includes(field.value));
      form.querySelectorAll('input[name="equipment"]').forEach(field => field.checked = (existingPermit.equipment || []).includes(field.value));
      if (heading) heading.textContent = `อัปเดต Permit – ${groupDisplayLabel(form.dataset.group)}`;
      if (submit) submit.textContent = 'บันทึกการอัปเดต';
    } else {
      if (heading) heading.textContent = `สร้าง Permit – ${groupDisplayLabel(form.dataset.group)}`;
      if (submit) submit.textContent = 'บันทึก Permit';
    }
    dialog.showModal();
  };
  document.querySelectorAll('.create-from-order').forEach(button => button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (!(await ensureCloudReady())) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่ได้ กรุณาลองใหม่');
      await flushCloudSave('upsert_permits');
      // Refresh all BL groups on every create attempt so a Permit created on
      // another device immediately changes this Work Order to "มี Permit แล้ว".
      const latest = await cloudApi('load', {});
      permits = (latest.permits || []).map(record => {
        const data = normalizePermitData(record.data || {});
        const group = groupFromRecord(record, data);
        return { ...data, id: record.id, group, location: locationForGroup(group) };
      }).filter(record => record.group);
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      const row = rows[Number(button.dataset.index)];
      const active = row && permits.find(p => sameWorkOrderAnywhere(p, row) && !isPermitExpired(p));
      if (active) {
        renderAll();
        alert('Work Order นี้มี Permit ที่ยังไม่หมดอายุแล้ว จึงไม่สามารถสร้าง Permit ซ้ำได้');
        return;
      }
      openPermitForm(button);
    } catch (error) {
      alert('ตรวจสอบ Permit ล่าสุดจากฐานข้อมูลกลางไม่สำเร็จ จึงยังไม่อนุญาตให้สร้างคำขอ: ' + error.message);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  }));
  document.querySelectorAll('.edit-from-order').forEach(button => button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      // Re-read the central record before allowing edits, so identifiers entered
      // from another device immediately lock this Work Order's request.
      if (!(await ensureCloudReady())) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่ได้ กรุณาลองใหม่');
      await flushCloudSave('upsert_permits');
      const latest = await cloudApi('load', {});
      permits = (latest.permits || []).map(record => {
        const data = normalizePermitData(record.data || {});
        const group = groupFromRecord(record, data);
        return { ...data, id: record.id, group, location: locationForGroup(group) };
      }).filter(record => record.group);
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      const row = rows[Number(button.dataset.index)];
      const existing = row && activePermitForOrder(row);
      if (!existing) {
        renderAll();
        alert('ไม่พบ Permit ที่ยังใช้งานอยู่ กรุณาตรวจสอบรายการล่าสุด');
        return;
      }
      if (String(existing.requestNo || '').trim() || String(existing.approval || '').trim()) {
        renderAll();
        alert('Permit Req. No. และ WP Approval ต้องว่างทั้งคู่ จึงจะแก้ไขคำขอได้');
        return;
      }
      openPermitForm(button, existing);
    } catch (error) {
      alert('ตรวจสอบ Permit ล่าสุดจากฐานข้อมูลกลางไม่สำเร็จ จึงยังไม่อนุญาตให้แก้ไข: ' + error.message);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  }));
  document.querySelectorAll('[data-order-detail]').forEach(button => button.addEventListener('click', () => {
    const panel = $('order-detail-' + button.dataset.orderDetail);
    if (!panel) return;
    const opening = panel.hidden;
    panel.hidden = !opening;
    button.setAttribute('aria-expanded', String(opening));
    button.innerHTML = opening ? 'ซ่อนรายละเอียด <span>−</span>' : 'ดูรายละเอียดเพิ่มเติม <span>＋</span>';
  }));
}
function renderPermits() {
  const query = $('permit-search').value.trim().toLowerCase();
  const monthSelect = $('permit-month-filter');
  const selectedMonth = monthSelect.value;
  const availableMonths = [...new Set(permits.filter(p => (allGroupsView || p.group === currentGroup) && p.startDate).map(p => monthInfo(p.startDate).key))].sort().reverse();
  monthSelect.innerHTML = '<option value="ALL">ทุกเดือน</option>' + availableMonths.map(key => { const [year,month] = key.split('-').map(Number); return `<option value="${key}">${new Intl.DateTimeFormat('th-TH',{month:'long'}).format(new Date(year,month-1,1))} ${year+543}</option>`; }).join('');
  monthSelect.value = availableMonths.includes(selectedMonth) ? selectedMonth : 'ALL';
  const dateFrom = $('permit-date-from')?.value || '';
  const dateTo = $('permit-date-to')?.value || '';
  const statusFilter = $('permit-status-filter')?.value || 'ALL';
  const visible = permits.filter(p => {
    if (p.group !== (fixedGroup || currentGroup)) return false;
    if (monthSelect.value !== 'ALL' && monthInfo(p.startDate).key !== monthSelect.value) return false;
    if (dateFrom && String(p.endDate || p.startDate || '') < dateFrom) return false;
    if (dateTo && String(p.startDate || '') > dateTo) return false;
    const status = permitDisplayStatus(p);
    if (statusFilter === 'APPROVED' && status !== 'อนุมัติ') return false;
    if (statusFilter === 'PENDING' && status !== 'รออนุมัติ') return false;
    if (statusFilter === 'OTHER' && ['อนุมัติ','รออนุมัติ','รอกรอกเลข Permit Req. No.'].includes(status)) return false;
    const searchable = [p.workOrder, p.description, p.approval, p.requestNo, p.pic]
      .map(value => String(value ?? '').normalize('NFKC').trim())
      .join(' ')
      .toLocaleLowerCase();
    // Search against the saved WP Approval value itself, not the editable input;
    // this keeps filtering available after the 13-character field is locked.
    return searchable.includes(query);
  }).sort((a,b) => (b.startDate || '').localeCompare(a.startDate || ''));
  const approvedCount = visible.filter(p => permitDisplayStatus(p) === 'อนุมัติ').length;
  const pendingCount = visible.filter(p => permitDisplayStatus(p) === 'รออนุมัติ').length;
  const otherCount = Math.max(0, visible.length - approvedCount - pendingCount);
  const statValues = {'permit-stat-total':visible.length,'permit-stat-approved':approvedCount,'permit-stat-pending':pendingCount,'permit-stat-other':otherCount};
  Object.entries(statValues).forEach(([id,value]) => { const node=$(id); if(node) node.textContent=Number(value).toLocaleString('th-TH'); });
  $('permit-count').textContent = `${visible.length} รายการ`;
  $('permits-empty').hidden = visible.length > 0;
  const alwaysShowPermitDetails = Boolean(fixedGroup) || window.matchMedia('(max-width: 760px)').matches;
  const rows = visible.map(p => `<tr>
    <td>${escapeHtml(p.workOrder || '-')}</td>
    <td class="permit-description-cell">${escapeHtml(p.description || '-')}</td>
    <td>${escapeHtml(p.workLocation || '-')}</td>
    <td>${p.approvalLocked ? `<span class="approval-locked">${escapeHtml(p.approval)}</span>` : `<input class="approval-input" data-approval-id="${escapeHtml(p.id)}" type="text" minlength="13" maxlength="13" autocomplete="off" value="${escapeHtml(p.approval)}" placeholder="13 ตัวอักษร" aria-label="WP Approval กรอก 13 ตัวอักษร">`}</td>
    <td>${p.requestNoLocked ? `<span class="request-no-locked">${escapeHtml(p.requestNo)}</span>` : `<input class="request-no-input" data-request-id="${escapeHtml(p.id)}" type="text" minlength="12" maxlength="12" autocomplete="off" value="${escapeHtml(p.requestNo)}" placeholder="12 ตัวอักษร" aria-label="Permit Req. No. กรอก 12 ตัวอักษร">`}</td>
    <td>${dateRange(p.startDate,p.endDate)}</td>
    <td>${escapeHtml(thaiTime(p.startTime))}-${escapeHtml(thaiTime(p.endTime))}</td>
    <td><span class="status-select ${permitDisplayStatus(p)==='อนุมัติ'?'status--approved':permitDisplayStatus(p)==='รออนุมัติ'?'status--pending':permitDisplayStatus(p)==='ขอไม่ได้'?'status--rejected':permitDisplayStatus(p)==='รอแก้ไข'?'status--revision':'status--empty'}">${escapeHtml(permitDisplayStatus(p))}</span></td>
    <td class="permit-row-actions">${alwaysShowPermitDetails ? "" : `<button type="button" class="button button--quiet" data-permit-more="${escapeHtml(p.id)}" aria-expanded="false">เพิ่มเติม ＋</button>`}<button type="button" class="button button--delete" data-delete-permit="${escapeHtml(p.id)}">ลบ</button></td>
  </tr>
  <tr class="permit-request-detail-row" id="permit-request-detail-${escapeHtml(p.id)}"${alwaysShowPermitDetails ? "" : " hidden"}><td colspan="9"><div class="permit-request-detail-wrap"><div class="permit-request-detail-heading"><strong>รายละเอียด Permit</strong><span>เฉพาะ Work Order ${escapeHtml(p.workOrder)}</span></div>${renderRequestCard(p,true)}</div></td></tr>`).join('');
  if (alwaysShowPermitDetails && !document.getElementById('mobile-permit-detail-only-style')) {
    const style = document.createElement('style');
    style.id = 'mobile-permit-detail-only-style';
    style.textContent = '.permit-mobile-detail-only .permit-table thead,.permit-mobile-detail-only .permit-table tbody>tr:not(.permit-request-detail-row){display:none!important}.permit-mobile-detail-only .permit-table,.permit-mobile-detail-only .permit-table tbody{display:block;width:100%}.permit-mobile-detail-only .permit-table .permit-request-detail-row{display:block!important}.permit-mobile-detail-only .permit-table .permit-request-detail-row>td{display:block;width:100%;padding:0;border:0}.permit-mobile-detail-only .permit-request-detail-wrap{padding:10px;border:0}.permit-mobile-detail-only .request-card{margin:0}.mobile-permit-numbers input{width:100%;min-width:0;padding:10px;border:1px solid #d7e0e8;border-radius:9px;font:inherit}.mobile-permit-numbers .admin-actions{margin-top:12px}.mobile-permit-reference{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}.mobile-permit-reference>div{min-width:0;padding:10px 11px;border:1px solid #e2eaf2;border-radius:11px;background:#f7f9fc}.mobile-permit-reference small{display:block;margin-bottom:4px;color:#6b7d90;font-size:11px;font-weight:600}.mobile-permit-reference strong{display:block;overflow-wrap:anywhere;color:#173b68;font-size:13px;line-height:1.45}.mobile-permit-reference .is-wide{grid-column:1/-1}.mobile-permit-detail-card{border-radius:16px;overflow:hidden}.mobile-permit-detail-card .review-section{padding:13px 14px}.mobile-permit-detail-card .review-section h4{margin-bottom:9px}.mobile-permit-detail-card .review-facts{gap:9px}.mobile-permit-detail-card .request-description{overflow-wrap:anywhere} .mobile-permit-detail-card .mobile-permit-reference{grid-template-columns:repeat(2,minmax(0,1fr))}.mobile-permit-detail-card .mobile-permit-reference>div{min-width:0}.mobile-permit-detail-card .review-note{width:100%;box-sizing:border-box}.mobile-permit-detail-card .review-note p{white-space:pre-wrap;overflow-wrap:anywhere}.mobile-permit-detail-card .mobile-permit-primary-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.mobile-permit-detail-card .mobile-permit-primary-actions button{width:100%;min-width:0;margin:0}
@media(max-width:760px){
.permit-mobile-detail-only .request-card{width:100%;min-width:0;box-sizing:border-box}
.permit-mobile-detail-only .request-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.permit-mobile-detail-only .request-card-top>.request-status{display:none}
.permit-mobile-detail-only .mobile-permit-reference{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.permit-mobile-detail-only .mobile-permit-reference .is-wide{grid-column:1/-1}
.permit-mobile-detail-only .mobile-permit-reference>div{padding:8px;min-width:0}
.permit-mobile-detail-only .mobile-permit-numbers .review-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.permit-mobile-detail-only .mobile-permit-numbers .review-facts>div{min-width:0}
.permit-mobile-detail-only .mobile-permit-numbers small{font-size:10px;line-height:1.25;display:block;min-height:26px}
.permit-mobile-detail-only .mobile-permit-numbers input{box-sizing:border-box;width:100%;min-width:0;padding:8px 5px;font-size:11px}
.permit-mobile-detail-only .mobile-permit-numbers strong{display:block;overflow-wrap:anywhere;font-size:11px}
.permit-mobile-detail-only .mobile-permit-status{display:block;min-width:0;padding:7px 5px;border-radius:8px;background:#eef4fb;color:#173b68;font-size:11px;font-weight:800;text-align:center;overflow-wrap:anywhere}
.permit-mobile-detail-only .review-section--work .request-description{display:none}
.permit-mobile-detail-only .review-section--work .review-facts,.permit-mobile-detail-only .request-people,.permit-mobile-detail-only .review-facts--schedule{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.permit-mobile-detail-only .request-person{min-width:0;gap:6px;padding:8px}
.permit-mobile-detail-only .request-person strong,.permit-mobile-detail-only .review-facts strong{overflow-wrap:anywhere}
.permit-mobile-detail-only .review-facts--schedule>div{min-width:0}
.permit-mobile-detail-only .review-facts--schedule strong{font-size:12px}
.permit-mobile-detail-only .review-note p{overflow-wrap:anywhere;white-space:pre-wrap}
.permit-mobile-detail-only .admin-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.permit-mobile-detail-only .mobile-permit-primary-actions{margin-top:10px}
.permit-mobile-detail-only .admin-actions button{width:100%;min-width:0;margin:0}
.permit-mobile-detail-only .admin-actions [data-delete-permit]{order:1}
.permit-mobile-detail-only .admin-actions [data-request-action="close"]{order:2}
.permit-mobile-detail-only .admin-actions [data-request-action="approve"],.permit-mobile-detail-only .admin-actions [data-request-action="reject"],.permit-mobile-detail-only .admin-actions [data-request-action="revise"]{order:3}
}';
    document.head.appendChild(style);
  }
  $('permits-month-groups').innerHTML = `<div class="table-wrap permit-single-table ${alwaysShowPermitDetails ? 'permit-mobile-detail-only' : ''}"><table class="permit-table"><thead><tr><th>Work Order</th><th>Description</th><th>Location</th><th>WP Approval</th><th>Permit Req. No.</th><th>วันที่เริ่ม – สิ้นสุด</th><th>เวลา</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  document.querySelectorAll('[data-permit-more]').forEach(button => button.addEventListener('click', () => {
    const panel = $('permit-request-detail-' + button.dataset.permitMore);
    if (!panel) return;
    const opening = panel.hidden;
    panel.hidden = !opening;
    button.setAttribute('aria-expanded', String(opening));
    button.textContent = opening ? 'ซ่อน −' : 'เพิ่มเติม ＋';
  }));
  document.querySelectorAll('.button--delete[data-delete-permit]').forEach(button => button.addEventListener('click', async () => {
    const permitId = button.dataset.deletePermit;
    const target = permits.find(p => p.id === permitId);
    if (!target) return;
    const approvalValue = String(target.approval || '').trim();
    const hasWpPrefix = /^WP/i.test(approvalValue);
    if (hasWpPrefix && (target.approvalLocked === true || Array.from(approvalValue).length >= 13)) {
      alert('WP ถูกอนุมัติไปแล้ว ไม่สามารถลบ Permit รายการนี้ได้');
      return;
    }
    const confirmed = window.confirm('ยืนยันลบ Permit รายการนี้หรือไม่?\\nWork Order: ' + target.workOrder + '\\nช่วงวันที่: ' + dateRange(target.startDate, target.endDate) + '\\n\\nการลบจะไม่สามารถย้อนกลับได้');
    if (!confirmed) return;
    const previousPermits = permits;
    const deletedGroup = target.group;
    try {
      if (!cloudReady) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่สำเร็จ กรุณารอให้ระบบเชื่อมต่อก่อนลบ Permit');
      // Wait for any earlier permit upsert to finish before deleting, otherwise
      // a delayed upsert could recreate the record after the delete succeeds.
      await flushCloudSave('upsert_permits');
      if (cloudReady) await cloudApi('delete_permit', { id: permitId });
      permits = permits.filter(p => p.id !== permitId);
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      clearTimeout(cloudSyncTimers.upsert_permits);
      const remainingInGroup = permits.filter(p => p.group === deletedGroup);
      if (cloudReady && remainingInGroup.length) queueCloudSave('upsert_permits', remainingInGroup.map(p => ({ id: p.id, group: p.group, data: p })));
      renderAll();
    } catch (error) {
      permits = previousPermits;
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      alert('ลบข้อมูลไม่สำเร็จ: ' + error.message);
      renderAll();
    }
  }));
  async function savePermitNumberAndLock(input, permit, field, lockedField, value, status) {
    const previousValue = String(permit[field] || '');
    const previousStatus = permit.status || '';
    input.disabled = true;
    input.dataset.saving = '1';
    try {
      if (!cloudReady) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่สำเร็จ กรุณาลองใหม่');
      // Finish any earlier partial-value save before writing the completed number.
      await flushCloudSave('upsert_permits');
      permit[field] = value;
      permit[lockedField] = true;
      permit.status = status;
      await cloudApi('upsert_permits', [{ id: permit.id, group: permit.group, data: permit }]);
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      cloudSyncStatus('บันทึก Permit ลงฐานข้อมูลแล้ว');
      renderPermits();
    } catch (error) {
      permit[field] = previousValue;
      permit[lockedField] = false;
      permit.status = previousStatus;
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      cloudSyncStatus('บันทึกฐานข้อมูลไม่สำเร็จ', true);
      renderPermits();
      alert('บันทึกข้อมูลไม่สำเร็จ จึงยังไม่ล็อกช่อง: ' + error.message);
    }
  }
  document.querySelectorAll('.request-no-input').forEach(input => input.addEventListener('input', () => {
    const p = permits.find(x => x.id === input.dataset.requestId); if (!p || input.dataset.saving === '1') return;
    const value = Array.from(input.value).slice(0, 12).join('');
    input.value = value;
    p.requestNo = value;
    if (value.length === 12) {
      void savePermitNumberAndLock(input, p, 'requestNo', 'requestNoLocked', value, 'รออนุมัติ');
    } else {
      p.requestNoLocked = false;
      p.status = '';
      savePermits();
      const status = input.closest('tr')?.querySelector('.status-select, .request-status');
      if (status) { status.textContent = 'รอกรอกเลข Permit Req. No.'; status.className = 'status-select status--empty'; }
    }
  }));
  document.querySelectorAll('.approval-input').forEach(input => input.addEventListener('input', () => {
    const p = permits.find(x => x.id === input.dataset.approvalId); if (!p || input.dataset.saving === '1') return;
    const value = Array.from(input.value).slice(0, 13).join('');
    input.value = value;
    p.approval = value;
    if (value.length === 13) {
      void savePermitNumberAndLock(input, p, 'approval', 'approvalLocked', value, 'อนุมัติ');
    } else {
      p.approvalLocked = false;
      savePermits();
    }
  }));
}
function renderAll(){ renderOrders(); renderPermits(); renderRequestViews(); }
document.querySelectorAll('.group-tab').forEach(tab => tab.addEventListener('click', () => { if (fixedGroup) return; currentGroup = normalizeGroup(tab.dataset.group, 'IBL'); const url = new URL(location.href); url.searchParams.set('group',currentGroup); history.replaceState({},'',url); document.querySelectorAll('.group-tab').forEach(x=>x.classList.toggle('is-active',x===tab)); const heading=document.querySelector('.app-header h1'); if(heading) heading.textContent=`Work Permit – ${groupDisplayLabel(currentGroup)}`; populateTechnicianNames(currentGroup); renderAll(); }));
$('order-search').addEventListener('input',renderOrders); $('type-filter').addEventListener('change',renderOrders); $('permit-search').addEventListener('input',renderPermits); $('permit-month-filter').addEventListener('change',renderPermits); ['permit-status-filter','permit-date-from','permit-date-to'].forEach(id => $(id)?.addEventListener('change',renderPermits)); $('permit-refresh')?.addEventListener('click',()=>location.reload());
$('close-dialog').addEventListener('click',()=>dialog.close()); $('cancel-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{
  const form=$('permit-form');
  form.querySelectorAll('input,select,textarea').forEach(field=>field.disabled=false);
  delete form.dataset.editPermitId;
  const heading=form.querySelector('.dialog-heading h2'); if(heading) heading.textContent=fixedGroup ? `สร้าง Permit – ${groupDisplayLabel(fixedGroup)}` : 'สร้าง Permit';
  const submit=form.querySelector('button[type="submit"]'); if(submit) submit.textContent='บันทึก Permit';
});
document.addEventListener('change', async event => {
  // Delegate from document so the import still works if a page script replaces
  // the input node after initialization. Show visible feedback immediately.
  if (event.target?.id !== 'excel-import') return;
  const file = event.target.files?.[0];
  if (!file) return;
  const feedback = $('import-feedback');
  if (feedback) {
    feedback.textContent = `เลือกไฟล์แล้ว: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB) — กำลังเริ่มตรวจสอบ...`;
    feedback.style.color = '#315b7d';
  }
  try {
    feedback.textContent = 'กำลังตรวจสอบการเชื่อมต่อฐานข้อมูลกลาง...';
    feedback.style.color = '#315b7d';
    if (!(await ensureCloudReady())) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่สำเร็จ จึงยังไม่นำเข้าไฟล์ กรุณาลองใหม่');
    if (!window.XLSX) throw new Error('ไม่สามารถโหลดตัวอ่าน Excel ได้ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่');

    // Refresh BOTH BL groups before validating an import. Dedicated BL pages
    // normally load only their own group, which is insufficient for an early
    // cross-group duplicate warning. The server RPC remains the final guard.
    const latestCloud = await cloudApi('load', {});
    const baseOrders = (latestCloud.workOrders || []).map(record => ({
      ...(record.data || {}),
      group: groupFromRecord(record),
      workOrder: String(record.data?.workOrder ?? record.data?.['Work Order'] ?? record.data?.['WORK ORDER'] ?? record.data?.wo ?? record.work_order ?? '').trim(),
      description: String(record.data?.description ?? record.data?.Description ?? record.data?.DESCRIPTION ?? '').trim(),
      type: String(record.data?.type ?? record.data?.Type ?? record.data?.['Work Type'] ?? record.data?.['WORK TYPE'] ?? record.data?.ประเภท ?? record.type ?? record.Type ?? '').trim(),
      status: String(record.data?.status ?? record.data?.Status ?? record.data?.['Work Status'] ?? record.data?.['Job Status'] ?? record.data?.['สถานะงาน'] ?? record.status ?? record.Status ?? '').trim()
    })).filter(row => row.group && normalizeWorkOrder(row.workOrder));

    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const importedById = new Map();
    const importedWorkOrderKeys = new Map();
    const groupsToReplace = new Set();
    const previousById = new Map(baseOrders.map(row => [
      row.group + ':' + normalizeWorkOrder(row.workOrder), row
    ]));
    let skipped = 0, duplicateRows = 0;

    const normalizeColumn = value => String(value ?? '').trim().toLowerCase().replace(/[\s_.-]+/g, '').replace(/\//g, '');
    const findKey = (keys, names) => {
      const normalizedKeys = keys.map(key => [key, normalizeColumn(key)]);
      const aliases = names.map(normalizeColumn);
      const exact = normalizedKeys.find(([, normalized]) => aliases.includes(normalized));
      if (exact) return exact[0];
      // Accept common Excel variants such as "Order Type Description", "WO Status",
      // and localized headers that include the field name.
      const fuzzyAliases = aliases.filter(alias => alias.length >= 4);
      const fuzzy = normalizedKeys.find(([, normalized]) =>
        fuzzyAliases.some(alias => normalized.includes(alias) || alias.includes(normalized))
      );
      return fuzzy?.[0] || '';
    };
    const optionalFields = [
      ['location', ['Location', 'สถานที่', 'สถานที่ปฏิบัติงาน', 'พื้นที่']],
      ['workingArea', ['Working Area', 'WorkingArea', 'Work Area', 'พื้นที่ทำงาน']],
      ['picNo', ['PIC No', 'PIC No.', 'PIC', 'ผู้รับผิดชอบ']],
      ['targetStart', ['Target Start', 'TargetStart', 'วันที่เริ่มตามแผน']],
      ['targetFinish', ['Target Finish', 'TargetFinish', 'วันที่สิ้นสุดตามแผน']],
      ['concession', ['Concession', 'เลข Concession']]
    ];

    for (const sheetName of workbook.SheetNames) {
      const raw = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
      if (!raw.length) continue;
      const keys = Object.keys(raw[0]);
      const woKey = findKey(keys, ['Work Order', 'WorkOrder', 'WO', 'เลขที่ Work Order', 'เลข WO', 'หมายเลข Work Order']);
      const descKey = findKey(keys, ['Description', 'รายละเอียด', 'รายละเอียดงาน', 'คำอธิบาย']);
      const typeKey = findKey(keys, ['Type', 'ประเภท', 'ประเภทงาน', 'Order Type', 'OrderType', 'Work Type', 'WorkType', 'WO Type', 'ประเภทใบสั่งงาน']);
      const statusAliases = ['Work Status', 'WorkStatus', 'Job Status', 'JobStatus', 'Assignment Status', 'Assign Status', 'Status', 'System Status', 'User Status', 'สถานะงาน', 'สถานะ', 'สถานะใบสั่งงาน', 'สถานะ Work Order'];
      // Prefer recognized status headers, then automatically detect any other
      // current/future source column whose header contains status / สถานะ.
      const statusKey = findKey(keys, statusAliases) || keys.find(key => /status|สถานะ/i.test(String(key))) || '';
      // Read the explicit BL/group field only. Location and Working Area
      // often contain building codes such as BL18 or DBL07, not BL1/BL2.
      const groupKey = findKey(keys, ['Group', 'กลุ่ม', 'กลุ่มงาน', 'BL', 'BL Location', 'BL / Location']);
      const fieldKeys = Object.fromEntries(optionalFields.map(([field, aliases]) => [field, findKey(keys, aliases)]));
      if (!woKey || !descKey) { skipped += raw.length; continue; }

      raw.forEach(row => {
        const workOrder = String(row[woKey] ?? '').trim();
        if (!workOrder) { skipped++; return; }
        const groupValue = groupKey ? row[groupKey] : '';
        const concessionValue = fieldKeys.concession ? row[fieldKeys.concession] : '';
        const locationValue = fieldKeys.location ? row[fieldKeys.location] : '';
        const workingAreaValue = fieldKeys.workingArea ? row[fieldKeys.workingArea] : '';
        // Concession is the primary source of truth. If a row explicitly has a
        // Concession value but it is not BL1 / BL2, reject it rather than silently
        // assigning it to the currently selected tab.
        const normalizeImportGroup = value => {
          const normalized = String(value ?? '').trim().toUpperCase();
          if (normalized === 'BL1' || normalized === 'IBL') return 'IBL';
          if (normalized === 'BL2' || normalized === 'BLE') return 'BLE';
          return '';
        };
        const normalizedConcession = String(concessionValue ?? '').trim().toUpperCase();
        const concessionGroup = normalizeImportGroup(normalizedConcession);
        // A single workbook may identify its area in Concession, BL/Group,
        // or in an explicitly named BL1/BL2/IBL/BLE worksheet. Never infer
        // from building Location, Working Area, Work Order number, or active tab.
        const explicitGroup = normalizeImportGroup(groupValue);
        const sheetGroup = normalizeImportGroup(sheetName);
        const group = normalizedConcession
          ? concessionGroup
          : (explicitGroup || sheetGroup);
        if (!group) { skipped++; return; }
        const normalized = normalizeWorkOrder(workOrder);
        if (importedWorkOrderKeys.has(normalized)) {
          duplicateRows++;
          const firstGroup = importedWorkOrderKeys.get(normalized);
          throw new Error(`ไฟล์นี้มี Work Order ซ้ำ: ${workOrder} (พบซ้ำใน ${groupDisplayLabel(firstGroup)} / ${groupDisplayLabel(group)}) กรุณาแก้ไขไฟล์ก่อนนำเข้า`);
        }
        const existingOrder = baseOrders.find(item => normalizeWorkOrder(item.workOrder) === normalized);
        if (existingOrder && existingOrder.group !== group) {
          throw new Error(`ไม่สามารถนำเข้า Work Order ${workOrder} ได้ เนื่องจากมีอยู่แล้วใน ${groupDisplayLabel(existingOrder.group)} ห้ามซ้ำข้ามกลุ่ม IBL / BLE`);
        }
        importedWorkOrderKeys.set(normalized, group);
        const id = group + ':' + normalized;
        const previous = previousById.get(id) || {};
        const sourceData = Object.fromEntries(keys.map(key => [
          String(key).trim(),
          row[key] instanceof Date ? row[key].toISOString() : String(row[key] ?? '').trim()
        ]));
        const record = {
          ...previous,
          sourceData,
          workOrder,
          description: String(row[descKey] ?? '').trim(),
          type: typeKey ? String(row[typeKey] ?? '').trim() : '',
          group,
          bl: locationForGroup(group)
        };
        record.status = statusKey ? String(row[statusKey] ?? '').trim() : '';
        for (const [field, key] of Object.entries(fieldKeys)) {
          if (key) record[field] = String(row[key] ?? '').trim();
        }
        if (fieldKeys.concession) {
          record.concession = concessionGroup
            ? locationForGroup(concessionGroup)
            : String(concessionValue ?? '').trim();
        }
        groupsToReplace.add(group);
        if (importedById.has(id)) duplicateRows++;
        importedById.set(id, { id, group, data: record });
      });
    }

    const incomingRecords = [...importedById.values()];
    if (!incomingRecords.length) {
      throw new Error('ไม่พบรายการ Work Order ที่นำเข้าได้ กรุณาตรวจสอบหัวคอลัมน์ Work Order และ Description');
    }
    let added = 0, updated = 0;
    incomingRecords.forEach(record => {
      if (previousById.has(record.id)) updated++;
      else added++;
    });

    // Replace only the group(s) represented in this file. Permit history is separate.
    const nextOrders = baseOrders
      .filter(row => !groupsToReplace.has(row.group))
      .concat(incomingRecords.map(record => record.data));

    // Stage the full workbook in small requests, then atomically replace both BL groups.
    // The final step runs only after every batch has been acknowledged by the server.
    feedback.textContent = 'กำลังเตรียมข้อมูลนำเข้า...';
    feedback.style.color = '#315b7d';
    await flushCloudSave('upsert_work_orders');
    const importId = crypto.randomUUID();
    const batchSize = 100;
    const totalBatches = Math.ceil(incomingRecords.length / batchSize);
    let stagedRows = 0;
    for (let batchNo = 0; batchNo < totalBatches; batchNo++) {
      const records = incomingRecords.slice(batchNo * batchSize, (batchNo + 1) * batchSize);
      const staged = await cloudApi('upsert_work_orders', {
        __batchImport: true, importId, batchNo, totalBatches, records
      });
      if (!staged || Number(staged.staged) !== records.length) {
        throw new Error(`รับข้อมูลชุดที่ ${batchNo + 1}/${totalBatches} ไม่ครบ ระบบยังไม่แทนที่ข้อมูลเดิม`);
      }
      stagedRows += Number(staged.staged);
      feedback.textContent = `กำลังส่งข้อมูล Work Order เข้า Database: ${stagedRows.toLocaleString('en-US')} / ${incomingRecords.length.toLocaleString('en-US')} รายการ`;
    }
    if (stagedRows !== incomingRecords.length) {
      throw new Error('จำนวนข้อมูลที่พักไว้ไม่ตรงกับไฟล์ ระบบยังไม่แทนที่ข้อมูลเดิม');
    }
    feedback.textContent = 'ตรวจสอบข้อมูลครบแล้ว กำลังบันทึกแทนที่ข้อมูลเดิม...';
    const cloudWrite = await cloudApi('upsert_work_orders', { __finalizeImport: true, importId });
    if (!cloudWrite || Number(cloudWrite.saved) !== incomingRecords.length) {
      throw new Error('ฐานข้อมูลกลางยืนยันจำนวนรายการไม่ครบ ระบบยังไม่รายงานว่าสำเร็จ');
    }
    // Read back from the central database after finalize so the displayed
    // timestamp is sourced from persisted rows, not the browser clock.
    const confirmedCloud = await cloudApi('load', {});
    updateCentralDatabaseTimestamp(confirmedCloud);

    workOrders = canonicalizeWorkOrders(nextOrders);
    try {
      localStorage.setItem(WORK_ORDERS_STORAGE_KEY, JSON.stringify(workOrders));
    } catch (cacheError) {
      console.warn('ข้อมูลถูกบันทึกในฐานข้อมูลกลางแล้ว แต่บันทึกสำเนาในอุปกรณ์ไม่สำเร็จ:', cacheError);
    }

    // Store the imported column values in the database record itself.
    // Do not retain a separate copy of the uploaded source workbook on the device.
    const sourceFileMessage = '';

    renderAll();
    const groupCounts = [...groupsToReplace].map(group => {
      const count = incomingRecords.filter(record => record.group === group).length;
      return `${groupDisplayLabel(group)} ${count.toLocaleString('en-US')} รายการ`;
    }).join(' / ');
    if (feedback) {
      feedback.textContent = `สำเร็จ: อัปเดตเข้าสู่ฐานข้อมูลกลางแล้ว ยืนยันจากระบบแล้ว ${incomingRecords.length.toLocaleString('en-US')} รายการ (${groupCounts}) เพิ่มใหม่ ${added.toLocaleString('en-US')} / ปรับปรุง ${updated.toLocaleString('en-US')} / ข้าม ${skipped.toLocaleString('en-US')} รายการ${sourceFileMessage}`;
      feedback.style.color = '#247447';
    }
    cloudSyncStatus('อัปเดตฐานข้อมูลกลางสำเร็จ');
    alert(`นำเข้า Excel สำเร็จ\nสถานะ: อัปเดตเข้าสู่ฐานข้อมูลกลางเรียบร้อยแล้ว\nจำนวนที่ฐานข้อมูลยืนยัน: ${incomingRecords.length.toLocaleString('en-US')} รายการ\nแยกกลุ่ม: ${groupCounts}\nเพิ่มใหม่: ${added.toLocaleString('en-US')} | ปรับปรุง: ${updated.toLocaleString('en-US')} | ข้าม: ${skipped.toLocaleString('en-US')} รายการ`);
  } catch (error) {
    const failureMessage = `ไม่สำเร็จ: ยังยืนยันการอัปเดตฐานข้อมูลกลางไม่ได้ — ${error?.message || 'เกิดข้อผิดพลาด'}`;
    if (feedback) {
      feedback.textContent = failureMessage;
      feedback.style.color = '#a33333';
    }
    cloudSyncStatus('นำเข้าไม่สำเร็จ — ยังไม่ยืนยันการอัปเดตฐานข้อมูลกลาง');
    alert(`นำเข้า Excel ไม่สำเร็จ\n${failureMessage}\nโปรดตรวจสอบสถานะก่อนนำเข้าอีกครั้ง และอย่านำเข้าไฟล์ซ้ำทันที`);
  } finally {
    event.target.value = '';
  }
});
$('permit-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form);
  const lockedGroup=fixedGroup || '';
  if (lockedGroup && form.dataset.group !== lockedGroup) {
    alert(`หน้านี้เป็นพื้นที่ ${lockedGroup} เท่านั้น กรุณาสร้าง Permit จาก Work Order ฝั่ง ${lockedGroup}`);
    form.dataset.group=lockedGroup;
    return;
  }
  let editPermitId=form.dataset.editPermitId;
  const workTypes=data.getAll('workType'), equipment=data.getAll('equipment');
  if(!workTypes.length){alert('กรุณาเลือกประเภทงานอย่างน้อย 1 รายการ');return;}
  if(!equipment.length){alert('กรุณาเลือกอุปกรณ์ที่ใช้อย่างน้อย 1 รายการ');return;}
  // If another device created this Work Order's Permit after this page loaded,
  // convert this submission into an update of that same record, never an insert.
  if(!editPermitId){
    if (!(await ensureCloudReady())) {
      alert('ยังเชื่อมต่อฐานข้อมูลกลางไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง');
      return;
    }
    try {
      await refreshPermitsFromCentral();
    } catch (error) {
      alert('ตรวจสอบ Permit ล่าสุดจากฐานข้อมูลกลางไม่สำเร็จ: ' + error.message + ' กรุณาลองอีกครั้ง');
      return;
    }
    const formGroup=fixedGroup||form.dataset.group||currentGroup;
    const formWorkOrder=String(data.get('workOrder')||'');
    const sourceOrder=workOrders.find(row=>sameWorkOrder(row,{group:formGroup,workOrder:formWorkOrder}));
    if(sourceOrder && isFinishedWorkOrder(sourceOrder)){
      alert('Work Order นี้มีสถานะ COMPLETE, FINISH หรือ WDVMMNGAPPR จึงไม่สามารถสร้าง Permit ได้');
      dialog.close();
      renderOrders();
      return;
    }
    const formOrderRef={group:formGroup,workOrder:formWorkOrder};
    const existing=permits.find(p=>(isExpiryReRequestRule()
      ? sameWorkOrderAnywhere(p,formOrderRef) && !isPermitExpired(p)
      : sameWorkOrder(p,formOrderRef) && !['ยกเลิก','ปิดงาน'].includes(p.status)
    ));
    if(existing){
      if(String(existing.requestNo || '').trim() || String(existing.approval || '').trim()){
        alert('Work Order นี้มี Permit เดิมที่กรอก Permit Req. No. หรือ WP Approval แล้ว ไม่สามารถแก้ไขหรือสร้าง Permit ซ้ำได้');
        return;
      }
      editPermitId=existing.id;
      form.dataset.editPermitId=existing.id;
    }
  }
  if(editPermitId){
    if (!(await ensureCloudReady())) {
      alert('ยังเชื่อมต่อฐานข้อมูลกลางไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง ข้อมูลเดิมยังคงอยู่');
      return;
    }
    // Read the latest central Permit records immediately before applying an edit.
    // Never flush a possibly stale device cache over the central database here.
    try {
      await refreshPermitsFromCentral();
    } catch (error) {
      alert('ตรวจสอบ Permit ล่าสุดจากฐานข้อมูลกลางไม่สำเร็จ: ' + error.message + ' ข้อมูลเดิมยังคงอยู่ กรุณาลองอีกครั้ง');
      return;
    }
    // Always update the exact existing record; never fall back to an insert.
    const target=permits.find(p=>p.id===editPermitId);
    if(!target){alert('ไม่พบ Permit ที่ต้องการอัปเดต');return;}
    const linkedOrder = workOrders.find(item => normalizeWorkOrder(item.workOrder) === normalizeWorkOrder(target.workOrder));
    if (linkedOrder && linkedOrder.group !== target.group) {
      alert('ไม่สามารถแก้ไข Permit ได้ เนื่องจาก Concession ของ Permit ไม่ตรงกับ Work Order ต้นทาง');
      return;
    }
    if(lockedGroup && target.group !== lockedGroup){alert(`ไม่สามารถแก้ไข Permit ข้ามกลุ่มได้ หน้านี้รองรับเฉพาะ ${lockedGroup}`);return;}
    if(String(target.requestNo || '').trim() || String(target.approval || '').trim()){
      alert('Permit Req. No. และ WP Approval ต้องว่างทั้งคู่ จึงจะแก้ไขคำขอได้');
      return;
    }
    const startDate=String(data.get('startDate')||''),endDate=String(data.get('endDate')||'');
    const requesterName=String(data.get('requesterName')||'').trim();
    const pic=String(data.get('pic')||'').trim();
    if(!startDate || !endDate){alert('กรุณาระบุวันที่เริ่มและวันที่สิ้นสุด');return;}
    if(endDate<startDate){alert('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มปฏิบัติงาน');return;}
    if(!requesterName || !pic){alert('กรุณากรอกชื่อผู้ขอและ PIC');return;}
    const conflicts=overlappingPermits({group:target.group,workOrder:target.workOrder},startDate,endDate)
      .filter(existing=>existing.id!==target.id);
    if(conflicts.length && !conflicts.every(existing=>selectionChanged(existing,workTypes,equipment))){
      alert('ไม่สามารถแก้ไขช่วงวันที่ได้ เนื่องจากทับซ้อนกับ Permit อื่นที่มีประเภทงานหรืออุปกรณ์เหมือนกัน');
      return;
    }
    const previous={...target,workTypes:[...(target.workTypes||[])],equipment:[...(target.equipment||[])]};
    Object.assign(target,{
      workTypes,equipment,requesterName,pic,location:locationForGroup(target.group),workLocation:target.workLocation || locationForGroup(target.group),startDate,endDate,
      startTime:String(data.get('startTime')||''),
      endTime:String(data.get('endTime')||''),
      notes:String(data.get('notes')||''),
      updatedAt:new Date().toISOString()
    });
    try {
      // Persist the edited row locally, then update only this Permit in the
      // central database. Sending every Permit in the group can make an
      // unrelated stale row fail the server-side cross-area validation.
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      clearTimeout(cloudSyncTimers.upsert_permits);
      if (!cloudReady) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่สำเร็จ กรุณารอให้ระบบเชื่อมต่อแล้วลองบันทึกอีกครั้ง');
      await cloudApi('upsert_permits', [{ id: target.id, group: target.group, data: target }]);
      cloudSyncStatus('บันทึกข้อมูล Permit ล่าสุดแล้ว');
    } catch (error) {
      Object.assign(target,previous);
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      alert('อัปเดต Permit ในฐานข้อมูลกลางไม่สำเร็จ: ' + error.message + '\\nข้อมูลเดิมยังคงอยู่ กรุณาลองบันทึกอีกครั้ง');
      renderAll();
      return;
    }
    localStorage.setItem(technicianNameStorageKey(target.group),requesterName);
    localStorage.setItem('bpe-work-technician-profile-v1',JSON.stringify({pic}));
    form.reset(); form.dataset.changeReview='0';
    dialog.close(); renderAll(); return;
  }
  const startDate=String(data.get('startDate')||''),endDate=String(data.get('endDate')||''),group=fixedGroup||form.dataset.group||currentGroup,workOrder=String(data.get('workOrder')||'');
  const sourceOrder = workOrders.find(item => normalizeWorkOrder(item.workOrder) === normalizeWorkOrder(workOrder));
  if (!sourceOrder || sourceOrder.group !== group || ambiguousWorkOrderKeys.has(normalizeWorkOrder(workOrder))) {
    alert('ไม่สามารถสร้าง Permit ได้ เนื่องจากไม่พบ Work Order ใน Concession ที่ตรงกัน หรือพบเลข WO ซ้ำข้าม BL กรุณาตรวจสอบ Concession BL1 / BL2 ก่อน');
    return;
  }
  const missingSourceFields = workOrderMissingRequiredFields(sourceOrder);
  if (missingSourceFields.length) {
    alert('ไม่สามารถบันทึก Permit ได้ เนื่องจากข้อมูล Work Order ต้นทางไม่ครบ: ' + missingSourceFields.join(', ') + ' กรุณาอัปเดต Work Order ก่อน');
    return;
  }
  if(!startDate || !endDate){alert('กรุณาระบุวันที่เริ่มและวันที่สิ้นสุด');return;}
  if(endDate<startDate){alert('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มปฏิบัติงาน');return;}
  const row={group,workOrder};
  const changeReview=form.dataset.changeReview==='1';
  const conflicts=overlappingPermits(row,startDate,endDate);
  if(conflicts.length > 0){
    // Inclusive boundaries are conflicts. In the explicit review path, EACH
    // overlapping Permit must differ in work type OR equipment. One matching
    // Permit is enough to reject the new request.
    const allowedByChange = changeReview &&
      conflicts.every(existing => selectionChanged(existing, workTypes, equipment));
    if(!allowedByChange){
      alert(changeReview
        ? 'ไม่สามารถสร้าง Permit ได้ เนื่องจากประเภทงานหรืออุปกรณ์ที่ใช้ยังไม่แตกต่างจาก Permit เดิมที่ทับซ้อนครบทุก Permit'
        : 'ช่วงวันที่ที่เลือกทับซ้อนกับ Permit ที่บันทึกไว้ กรุณาตรวจสอบวันที่อีกครั้ง หรือเลือกพิจารณาเปลี่ยนประเภทงาน/อุปกรณ์');
      return;
    }
  }
  const requesterName=String(data.get('requesterName')||'').trim();
  const pic=String(data.get('pic')||'').trim();
  if(!requesterName || !pic){alert('กรุณากรอกชื่อผู้ขอและ PIC');return;}
  const deviceKey='bpe-work-device-id-v1';
  let deviceId=localStorage.getItem(deviceKey);
  if(!deviceId){deviceId=(crypto.randomUUID?crypto.randomUUID():`device-${Date.now()}-${Math.random().toString(36).slice(2)}`);localStorage.setItem(deviceKey,deviceId);}
  const newPermit = {id:`permit-${Date.now()}-${permits.length}`,group,location:locationForGroup(group),workLocation:locationForGroup(group),workOrder,description:String(data.get('description')||''),requestNo:'',requestNoLocked:false,approval:'',approvalLocked:false,workTypes,equipment,requesterName,pic,ownerDeviceId:deviceId,startDate,endDate,startTime:String(data.get('startTime')||''),endTime:String(data.get('endTime')||''),notes:String(data.get('notes')||''),status:'',createdAt:new Date().toISOString()};
  try {
    if (!(await ensureCloudReady())) throw new Error('ยังเชื่อมต่อฐานข้อมูลกลางไม่ได้ จึงไม่สามารถสร้าง Permit ได้');
    // The server resolves an existing active Work Order to its existing Permit ID.
    // Do not flush a whole-device cache here; submit only this requested Permit.
    clearTimeout(cloudSyncTimers.upsert_permits);
    await cloudApi('upsert_permits', [{ id: newPermit.id, group: newPermit.group, data: newPermit }]);
  } catch (error) {
    alert('ไม่สามารถสร้าง Permit ได้: ' + error.message + '\\nระบบยังไม่บันทึกคำขอใหม่ กรุณาตรวจสอบ Permit เดิมหรือรอสักครู่แล้วลองอีกครั้ง');
    return;
  }
  localStorage.setItem(technicianNameStorageKey(group), requesterName);
  localStorage.setItem('bpe-work-technician-profile-v1',JSON.stringify({pic}));
  permits.push(newPermit);
  try {
    localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
  } catch (error) {
    // The central database already confirmed the Permit; keep the in-memory
    // record visible and let the next cloud refresh restore the device cache.
    console.warn('Permit saved centrally but browser cache could not be updated:', error);
  }
  cloudSyncStatus('บันทึก Permit ในฐานข้อมูลกลางสำเร็จ');
  form.reset();form.dataset.changeReview='0';dialog.close();renderAll();
});


function currentDeviceId(){return localStorage.getItem('bpe-work-device-id-v1')||'';}
function permitDisplayStatus(p){
 const raw=String(p?.status||'').trim();
 const approval=Array.from(String(p?.approval||'').trim()).length;
 const requestNo=Array.from(String(p?.requestNo||'').trim()).length;
 // Explicit negative/closed decisions must never be relabelled by number length.
 if(['ขอไม่ได้','รอแก้ไข','ปิดงาน','ยกเลิก'].includes(raw))return raw;
 // A completed 13-character WP Approval is authoritative; otherwise retain
 // an explicit administrator approval even when the request number is present.
 if(approval>=13||raw==='อนุมัติ')return 'อนุมัติ';
 if(requestNo>=12)return 'รออนุมัติ';
 return raw||'รอกรอกเลข Permit Req. No.';
}
function statusClass(status){return status==='อนุมัติ'?'approved':status==='ขอไม่ได้'?'rejected':status==='รอแก้ไข'?'revision':status==='ปิดงาน'?'closed':'pending';}
function renderRequestCard(p,admin=false,owner=false){
 const status=permitDisplayStatus(p);
 const requester=p.requesterName||'ไม่ระบุชื่อผู้ขอ';
 const pic=p.pic?(/^(BPE[- ]?)/i.test(p.pic)?p.pic:'BPE-'+p.pic):'ไม่ระบุ PIC';
 const types=(p.workTypes||[]).join(', ')||'ไม่ระบุ';
 const equipment=(p.equipment||[]).join(', ')||'ไม่ระบุ';
 if(admin && Boolean(fixedGroup) && viewMode === 'permits'){
  return `<article class="request-card request-card--review mobile-permit-detail-card">
   <div class="request-card-top"><span class="request-group">${escapeHtml(groupDisplayLabel(p.group)||'-')}</span><span class="request-status ${statusClass(status)}">${escapeHtml(status)}</span></div>
   <div class="mobile-permit-reference" aria-label="ข้อมูล Work Order">
    <div><small>Work Order</small><strong>${escapeHtml(p.workOrder||'-')}</strong></div>
    <div><small>Description</small><strong>${escapeHtml(p.description||'ไม่มีรายละเอียดงาน')}</strong></div>
   </div>
   <section class="review-section mobile-permit-numbers"><h4>ข้อมูล Permit</h4><div class="review-facts">
    <div><small>Permit Req. No.</small>${p.requestNoLocked ? `<strong>${escapeHtml(p.requestNo||'-')}</strong>` : `<input class="request-no-input" data-request-id="${escapeHtml(p.id)}" type="text" minlength="12" maxlength="12" autocomplete="off" value="${escapeHtml(p.requestNo||'')}" placeholder="กรอก 12 ตัวอักษร" aria-label="Permit Req. No. กรอก 12 ตัวอักษร">`}</div>
    <div><small>WP Approval</small>${p.approvalLocked ? `<strong>${escapeHtml(p.approval||'-')}</strong>` : `<input class="approval-input" data-approval-id="${escapeHtml(p.id)}" type="text" minlength="13" maxlength="13" autocomplete="off" value="${escapeHtml(p.approval||'')}" placeholder="กรอก 13 ตัวอักษร" aria-label="WP Approval กรอก 13 ตัวอักษร">`}</div>
    <div><small>สถานะ Permit</small><span class="mobile-permit-status">${escapeHtml(status)}</span></div>
   </div></section>
   <section class="review-section"><h4>ประเภทงานและอุปกรณ์ที่ใช้</h4><div class="review-facts">
    <div><small>ประเภทงาน</small><strong>${escapeHtml(types)}</strong></div><div><small>อุปกรณ์ที่ใช้</small><strong>${escapeHtml(equipment)}</strong></div>
   </div></section>
   <section class="review-section"><h4>ผู้ขอและผู้รับผิดชอบ</h4><div class="request-people">
    <div class="request-person request-person--requester"><span class="person-icon">ผข</span><div><small>ผู้ขอ / ช่าง</small><strong>${escapeHtml(requester)}</strong></div></div>
    <div class="request-person request-person--pic"><span class="person-icon">PIC</span><div><small>ผู้รับผิดชอบ (PIC)</small><strong>${escapeHtml(pic)}</strong></div></div>
   </div></section>
   <section class="review-section"><h4>วันที่ปฏิบัติงาน</h4><div class="review-facts review-facts--schedule">
    <div><small>วันที่เริ่ม</small><strong>${escapeHtml(thaiDate(p.startDate)||'-')}</strong></div><div><small>วันที่สิ้นสุด</small><strong>${escapeHtml(thaiDate(p.endDate)||'-')}</strong></div>
   </div></section>
   <section class="review-section"><h4>เวลาปฏิบัติงาน</h4><div class="review-facts review-facts--schedule">
    <div><small>เวลาเริ่ม</small><strong>${escapeHtml(p.startTime||'-')}</strong></div><div><small>เวลาสิ้นสุด</small><strong>${escapeHtml(p.endTime||'-')}</strong></div>
   </div></section>
   <section class="review-section review-note"><h4>หมายเหตุจากผู้ขอ</h4><p>${escapeHtml(p.notes||'ไม่มีหมายเหตุ')}</p></section>
   ${p.adminNote?'<section class="review-section review-note review-note--admin"><h4>การตอบกลับจากผู้ดูแล</h4><p>'+escapeHtml(p.adminNote)+'</p></section>':''}
   <div class="admin-actions mobile-permit-primary-actions"><button type="button" class="button button--delete" data-delete-permit="${escapeHtml(p.id)}">ลบ Permit</button><button type="button" data-request-action="close" data-id="${escapeHtml(p.id)}">ปิดงาน</button></div>
  </article>`;
 }
 return `<article class="request-card request-card--review">
  <div class="request-card-top"><div><span class="request-group">${escapeHtml(groupDisplayLabel(p.group)||'-')}</span></div><span class="request-status ${statusClass(status)}">${escapeHtml(status)}</span></div>
  ${admin && Boolean(fixedGroup) ? `<div class="mobile-permit-reference" aria-label="ข้อมูลอ้างอิง Permit">
   <div><small>Work Order</small><strong>${escapeHtml(p.workOrder||'-')}</strong></div>
   <div><small>Description</small><strong>${escapeHtml(p.description||'ไม่มีรายละเอียดงาน')}</strong></div>
   <div><small>พื้นที่</small><strong>${escapeHtml(groupDisplayLabel(p.group)||'-')}</strong></div>
   <div class="is-wide"><small>Location</small><strong>${escapeHtml(p.workLocation||'-')}</strong></div></div><section class="review-section mobile-permit-numbers">
   <h4>ข้อมูล Permit</h4>
   <div class="review-facts">
    <div><small>Permit Req. No.</small>${p.requestNoLocked ? `<strong>${escapeHtml(p.requestNo||'-')}</strong>` : `<input class="request-no-input" data-request-id="${escapeHtml(p.id)}" type="text" minlength="12" maxlength="12" autocomplete="off" value="${escapeHtml(p.requestNo||'')}" placeholder="กรอก 12 ตัวอักษร" aria-label="Permit Req. No. กรอก 12 ตัวอักษร">`}</div>
    <div><small>WP Approval</small>${p.approvalLocked ? `<strong>${escapeHtml(p.approval||'-')}</strong>` : `<input class="approval-input" data-approval-id="${escapeHtml(p.id)}" type="text" minlength="13" maxlength="13" autocomplete="off" value="${escapeHtml(p.approval||'')}" placeholder="กรอก 13 ตัวอักษร" aria-label="WP Approval กรอก 13 ตัวอักษร">`}</div>
    <div><small>สถานะ Permit</small><span class="mobile-permit-status">${escapeHtml(status)}</span></div>
   </div>
   <div class="admin-actions mobile-permit-primary-actions"><button type="button" class="button button--delete" data-delete-permit="${escapeHtml(p.id)}">ลบ Permit</button><button data-request-action="close" data-id="${escapeHtml(p.id)}">ปิดงาน</button></div>
  </section>` : ''}
  <section class="review-section review-section--work">
   <h4>รายละเอียดงาน</h4>
   <p class="request-description">${escapeHtml(p.description||'ไม่มีรายละเอียดงาน')}</p>
   <div class="review-facts"><div><small>ประเภทงาน</small><strong>${escapeHtml(types)}</strong></div><div><small>อุปกรณ์</small><strong>${escapeHtml(equipment)}</strong></div></div>
  </section>
  <section class="review-section">
   <h4>ผู้ขอและผู้รับผิดชอบ</h4>
   <div class="request-people">
    <div class="request-person request-person--requester"><span class="person-icon">ผข</span><div><small>ผู้ขอ / ช่าง</small><strong>${escapeHtml(requester)}</strong></div></div>
    <div class="request-person request-person--pic"><span class="person-icon">PIC</span><div><small>ผู้รับผิดชอบ (PIC)</small><strong>${escapeHtml(pic)}</strong></div></div>
   </div>
  </section>
  <section class="review-section">
   <h4>กำหนดการปฏิบัติงาน</h4>
   ${admin && Boolean(fixedGroup) ? '<div class="review-facts review-facts--schedule"><div><small>วันที่เริ่มปฏิบัติงาน</small><strong>'+escapeHtml(thaiDate(p.startDate)||'-')+'</strong></div><div><small>วันที่สิ้นสุด</small><strong>'+escapeHtml(thaiDate(p.endDate)||'-')+'</strong></div><div><small>เวลาเริ่ม</small><strong>'+escapeHtml(p.startTime||'-')+'</strong></div><div><small>เวลาสิ้นสุด</small><strong>'+escapeHtml(p.endTime||'-')+'</strong></div></div>' : '<div class="review-facts review-facts--schedule"><div><small>วันที่ปฏิบัติงาน</small><strong>'+escapeHtml(thaiDate(p.startDate)||'-')+' – '+escapeHtml(thaiDate(p.endDate)||'-')+'</strong></div><div><small>เวลา</small><strong>'+escapeHtml(p.startTime||'-')+' – '+escapeHtml(p.endTime||'-')+'</strong></div></div>'}
  </section>
  ${p.notes?'<section class="review-section review-note"><h4>หมายเหตุจากผู้ขอ</h4><p>'+escapeHtml(p.notes)+'</p></section>':''}
  ${p.adminNote?'<section class="review-section review-note review-note--admin"><h4>การตอบกลับจากผู้ดูแล</h4><p>'+escapeHtml(p.adminNote)+'</p></section>':''}
  ${owner && ['รออนุมัติ','รอแก้ไข',''].includes(p.status||'') ? '<div class="admin-actions"><button type="button" data-edit-my-request="'+escapeHtml(p.id)+'">แก้ไข / อัปเดตคำขอ</button></div>' : ''}
  ${admin?'<div class="admin-actions">'+(fixedGroup?'':(window.matchMedia('(max-width: 760px)').matches?'':'<button data-request-action="close" data-id="'+escapeHtml(p.id)+'">ปิดงาน</button>'))+'<button data-request-action="approve" data-id="'+escapeHtml(p.id)+'">อนุมัติ</button><button data-request-action="reject" data-id="'+escapeHtml(p.id)+'">ขอไม่ได้</button><button data-request-action="revise" data-id="'+escapeHtml(p.id)+'">ขอข้อมูลเพิ่ม</button></div>':''}
 </article>`;
}
function renderRequestViews(){
 const mine=permits.filter(p=>p.ownerDeviceId===currentDeviceId() && p.group===currentGroup).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
 const mineList=$('mobile-request-list');
 if(mineList){mineList.innerHTML=mine.map(p=>renderRequestCard(p,false,true)).join('');$('mobile-request-empty').hidden=mine.length>0;}
 const calendar=$('mobile-calendar-list');
 if(calendar){const scheduled=mine.filter(p=>!['ยกเลิก','ปิดงาน'].includes(p.status)).sort((a,b)=>a.startDate.localeCompare(b.startDate));calendar.innerHTML=scheduled.map(p=>'<article class="calendar-card"><div class="calendar-date"><b>'+escapeHtml(thaiDate(p.startDate))+'</b><span>'+escapeHtml(thaiTime(p.startTime)||'ไม่ระบุเวลา')+'</span></div><div class="calendar-detail"><strong>'+escapeHtml(p.workOrder)+'</strong><span>'+escapeHtml(groupDisplayLabel(p.group))+' · '+escapeHtml(p.status||'รออนุมัติ')+'</span><small>'+escapeHtml(p.description||'')+'</small></div></article>').join('');$('mobile-calendar-empty').hidden=scheduled.length>0;}
 mineList?.querySelectorAll('[data-edit-my-request]').forEach(button => button.addEventListener('click', () => {
  const target = permits.find(p => p.id === button.dataset.editMyRequest);
  if (!target || target.ownerDeviceId !== currentDeviceId() || target.group !== currentGroup) return;
  if (!['รออนุมัติ','รอแก้ไข',''].includes(target.status || '')) {
    alert('คำขอนี้อยู่ระหว่างการดำเนินการ ไม่สามารถแก้ไขได้');
    return;
  }
  const form = $('permit-form');
  form.reset();
  form.dataset.group = target.group;
  form.dataset.editPermitId = target.id;
  form.dataset.changeReview = '0';
  populateTechnicianNames(target.group);
  form.elements.workOrder.value = target.workOrder || '';
  form.elements.description.value = target.description || '';
  const requesterField = form.elements.requesterName;
  requesterField.value = Array.from(requesterField.options).some(option => option.value === target.requesterName) ? target.requesterName : '';
  form.elements.pic.value = target.pic || '';
  form.elements.startDate.value = target.startDate || '';
  form.elements.endDate.value = target.endDate || '';
  form.elements.startTime.value = target.startTime || '';
  form.elements.endTime.value = target.endTime || '';
  form.elements.notes.value = target.notes || '';
  form.querySelectorAll('input[name="workType"]').forEach(field => field.checked = (target.workTypes || []).includes(field.value));
  form.querySelectorAll('input[name="equipment"]').forEach(field => field.checked = (target.equipment || []).includes(field.value));
  const heading = form.querySelector('.dialog-heading h2');
  const submit = form.querySelector('button[type="submit"]');
  if (heading) heading.textContent = 'แก้ไข / อัปเดตคำขอ Permit';
  if (submit) submit.textContent = 'บันทึกการอัปเดต';
  dialog.showModal();
 }));
 const q=($('admin-request-search')?.value||'').trim().toLowerCase();
 const status=$('admin-status-filter')?.value||'ALL';
 const all=permits.filter(p=>p.group===(fixedGroup||currentGroup)&&(status==='ALL'||permitDisplayStatus(p)===status)&&[p.workOrder,p.requesterName,p.pic,p.group,p.description].join(' ').toLowerCase().includes(q)).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
 const list=$('admin-request-list');
 if(list){list.innerHTML=all.map(p=>renderRequestCard(p,true)).join('');$('admin-queue-count').textContent=all.length+' คำขอ';$('admin-queue-empty').hidden=all.length>0;}
}
function setMobileView(view){
 document.querySelectorAll('.mobile-nav-item').forEach(b=>b.classList.toggle('is-active',b.dataset.mobileView===view));
 const orders=$('.panel--orders'), saved=$('.panel--permits');
 if(orders)orders.hidden=view!=='orders';
 if(saved)saved.hidden=true;


}
document.querySelectorAll('.mobile-nav-item[data-mobile-view]').forEach(b=>b.addEventListener('click',()=>setMobileView(b.dataset.mobileView)));
$('admin-request-search')?.addEventListener('input',renderRequestViews);
$('admin-status-filter')?.addEventListener('change',renderRequestViews);
document.addEventListener('click',event=>{const btn=event.target.closest('[data-request-detail]');if(!btn)return;const panel=$('request-detail-'+btn.dataset.requestDetail);if(!panel)return;const opening=panel.hidden;panel.hidden=!opening;btn.setAttribute('aria-expanded',String(opening));btn.innerHTML=opening?'ซ่อนรายละเอียด <span>−</span>':'ดูรายละเอียดเพิ่มเติม <span>＋</span>';});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-request-action]');if(!button)return;
 const p=permits.find(x=>x.id===button.dataset.id);if(!p)return;
 const action=button.dataset.requestAction;let note='';
 if(action==='reject'||action==='revise'){note=window.prompt(action==='reject'?'ระบุเหตุผลที่ขอไม่ได้':'ระบุข้อมูลที่ต้องการให้ช่างเพิ่มเติม',p.adminNote||'');if(note===null)return;if(!note.trim()){alert('กรุณาระบุเหตุผลหรือรายละเอียด');return;}}
 if(action==='approve')p.status='อนุมัติ';
 if(action==='reject'){p.status='ขอไม่ได้';p.adminNote=note.trim();}
 if(action==='revise'){p.status='รอแก้ไข';p.adminNote=note.trim();}
 if(action==='close') {if(!confirm('ยืนยันปิดงาน Work Order '+p.workOrder+' ?'))return;p.status='ปิดงาน';}
 savePermits();renderAll();renderRequestViews();
});


const BPE_SUPABASE_URL = 'https://sztagqafqplarggxhvny.supabase.co';
const BPE_SUPABASE_PUBLIC_KEY = 'sb_publishable_52lRxkVugE1MWbhteXCG4A_vt7k7TUb';
let workRealtimeClient = null;
let workRealtimeReloadTimer = null;
let workRealtimeReloading = false;
let workRealtimeReloadQueued = false;
function queueWorkRealtimeReload() {
  clearTimeout(workRealtimeReloadTimer);
  workRealtimeReloadTimer = setTimeout(async () => {
    if (workRealtimeReloading) { workRealtimeReloadQueued = true; return; }
    if (!cloudReady) return;
    workRealtimeReloading = true;
    try {
      await flushCloudSave('upsert_work_orders');
      await flushCloudSave('upsert_permits');
      const cloud = await cloudApi('load', {});
      updateCentralDatabaseTimestamp(cloud);
      workOrders = canonicalizeWorkOrders((cloud.workOrders || []).map(record => ({
        ...(record.data || {}), group: groupFromRecord(record), bl: locationForGroup(groupFromRecord(record)),
        workOrder: String(record.data?.workOrder ?? record.data?.['Work Order'] ?? record.data?.['WORK ORDER'] ?? record.data?.wo ?? record.work_order ?? '').trim(),
        description: String(record.data?.description ?? record.data?.Description ?? record.data?.DESCRIPTION ?? '').trim(),
        type: String(record.data?.type ?? record.data?.Type ?? record.data?.['Work Type'] ?? record.data?.['WORK TYPE'] ?? record.data?.ประเภท ?? record.type ?? record.Type ?? '').trim(),
        status: String(record.data?.status ?? record.data?.Status ?? record.data?.['Work Status'] ?? record.data?.['Job Status'] ?? record.data?.['สถานะงาน'] ?? record.status ?? record.Status ?? '').trim()
      })));
      showUnverifiedWorkOrderWarning(cloud.workOrders || []);
      permits = (cloud.permits || []).map(record => {
        const data = normalizePermitData(record.data || {});
        const storedGroup = groupFromRecord(record, data);
        const linkedOrder = workOrders.find(item => normalizeWorkOrder(item.workOrder) === normalizeWorkOrder(data.workOrder || data.wo || ''));
        // Explicit BL on a saved Permit is authoritative; don't reassign it
        // from a same-number Work Order that belongs to the opposite BL.
        const group = storedGroup || linkedOrder?.group || '';
        return { ...normalizePermitData(data), id: record.id, group, location: locationForGroup(group) };
      }).filter(record => record.group);
      localStorage.setItem(WORK_ORDERS_STORAGE_KEY, JSON.stringify(workOrders));
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
      renderAll();
      cloudSyncStatus('ซิงก์ข้อมูลล่าสุดแล้ว');
    } catch (error) {
      console.error('Real-time refresh failed:', error);
      cloudSyncStatus('ซิงก์ข้อมูลล่าสุดไม่สำเร็จ', true);
    } finally {
      workRealtimeReloading = false;
      if (workRealtimeReloadQueued) {
        workRealtimeReloadQueued = false;
        queueWorkRealtimeReload();
      }
    }
  }, 450);
}
function startWorkRealtime() {
  if (workRealtimeClient || !window.supabase?.createClient) return;
  workRealtimeClient = window.supabase.createClient(BPE_SUPABASE_URL, BPE_SUPABASE_PUBLIC_KEY);
  workRealtimeClient.channel('bpe-work-permit-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wp_sync_events' }, queueWorkRealtimeReload)
    .subscribe(status => {
      if (status === 'SUBSCRIBED') cloudSyncStatus('เชื่อมต่อฐานข้อมูล · Real-time');
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') cloudSyncStatus('Real-time ขัดข้อง กำลังพยายามเชื่อมต่อ', true);
    });
}

if (isExpiryReRequestRule()) startPermitExpiryRefresh();

async function initializeCloudAccess() {
  const dashboard = document.querySelector('.dashboard');
  if (dashboard) dashboard.hidden = true;
  try {
    cloudSyncStatus('กำลังเชื่อมต่อฐานข้อมูลกลาง...');
    const cloud = await cloudApi('load', {});
    updateCentralDatabaseTimestamp(cloud);
    // The central database is authoritative for Work Orders as well as Permits.
    // This prevents stale device-local imports from reappearing on another device.
    workOrders = canonicalizeWorkOrders((cloud.workOrders || []).map(record => ({
      ...(record.data || {}),
      group: groupFromRecord(record),
      bl: locationForGroup(groupFromRecord(record)),
      workOrder: String(record.data?.workOrder ?? record.data?.['Work Order'] ?? record.data?.['WORK ORDER'] ?? record.data?.wo ?? record.work_order ?? '').trim(),
      description: String(record.data?.description ?? record.data?.Description ?? record.data?.DESCRIPTION ?? '').trim(),
      type: String(record.data?.type ?? record.data?.Type ?? record.data?.['Work Type'] ?? record.data?.['WORK TYPE'] ?? record.data?.ประเภท ?? record.type ?? record.Type ?? '').trim(),
      status: String(record.data?.status ?? record.data?.Status ?? record.data?.['Work Status'] ?? record.data?.['Job Status'] ?? record.data?.['สถานะงาน'] ?? record.status ?? record.Status ?? '').trim()
    })));
    showUnverifiedWorkOrderWarning(cloud.workOrders || []);
    // Once the central database is reachable, it is authoritative. Do not merge
    // stale device-local Permit rows back into it: deleted records would return.
    permits = (cloud.permits || []).map(record => {
      const data = normalizePermitData(record.data || {});
      const storedGroup = groupFromRecord(record, data);
      const linkedOrder = workOrders.find(item => normalizeWorkOrder(item.workOrder) === normalizeWorkOrder(data.workOrder || data.wo || ''));
      // Explicit BL on a saved Permit is authoritative; don't reassign it
        // from a same-number Work Order that belongs to the opposite BL.
        const group = storedGroup || linkedOrder?.group || '';
      return { ...data, id: record.id, group, location: locationForGroup(group) };
    }).filter(record => record.group);
    // A successful response from the central API is the connection signal.
    // Browser storage is only a local cache; quota/private-mode errors must not
    // be reported as a database connection failure.
    cloudReady = true;
    try {
      localStorage.setItem(WORK_ORDERS_STORAGE_KEY, JSON.stringify(workOrders));
      localStorage.setItem(PERMITS_STORAGE_KEY, JSON.stringify(permits));
    } catch (cacheError) {
      console.warn('โหลดข้อมูลจากฐานข้อมูลกลางสำเร็จ แต่บันทึกสำเนาในอุปกรณ์ไม่สำเร็จ:', cacheError);
    }
    if (dashboard) dashboard.hidden = false;
    cloudSyncStatus('เชื่อมต่อฐานข้อมูลกลางแล้ว');
    renderAll();
    startWorkRealtime();
    if (location.hash === '#import-data') document.getElementById('import-data')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) {
    console.error('Cloud initialization failed:', error);
    if (dashboard) dashboard.hidden = false;
    cloudSyncStatus('เชื่อมต่อฐานข้อมูลกลางไม่สำเร็จ', true);
    renderAll();
  }
}

cloudInitializationPromise = initializeCloudAccess();
if(window.matchMedia('(max-width: 760px)').matches){setMobileView(viewMode==='permits'?'permits':'orders');}else{const mineNav=document.querySelector('.mobile-bottom-nav');if(mineNav)mineNav.hidden=true;}
document.querySelectorAll('.group-tab').forEach(tab=>tab.classList.toggle('is-active',tab.dataset.group===currentGroup));renderAll();
// Re-evaluate active Permit locks after midnight or when returning to this tab.
let lastRenderedLocalDate = localTodayISO();
window.addEventListener('focus', () => { if (localTodayISO() !== lastRenderedLocalDate) { lastRenderedLocalDate = localTodayISO(); renderOrders(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && localTodayISO() !== lastRenderedLocalDate) { lastRenderedLocalDate = localTodayISO(); renderOrders(); } });
setInterval(() => { const today = localTodayISO(); if (today !== lastRenderedLocalDate) { lastRenderedLocalDate = today; renderOrders(); } }, 60 * 1000);

function setMobileView(view){
 document.querySelectorAll('.mobile-nav-item').forEach(b=>b.classList.toggle('is-active',b.dataset.mobileView===view));
 const panels={orders:'.panel--orders',permits:'.panel--permits',calendar:'#mobile-calendar-panel',more:'#mobile-more-panel'};
 Object.entries(panels).forEach(([key,selector])=>{const el=document.querySelector(selector);if(el)el.hidden=key!==view;});
 if(view==='calendar')renderRequestViews();
 if(view==='orders'||view==='permits')renderAll();
}
document.querySelectorAll('.mobile-nav-item[data-mobile-view]').forEach(b=>b.onclick=()=>setMobileView(b.dataset.mobileView));
$('more-profile')?.addEventListener('click',()=>{let profile={};try{profile=JSON.parse(localStorage.getItem('bpe-work-technician-profile-v1')||'{}')}catch(e){}const name=prompt('ชื่อผู้ขอ / ช่าง',localStorage.getItem(technicianNameStorageKey(currentGroup))||profile.requesterName||'');if(name===null)return;const pic=prompt('PIC BPE-',profile.pic||'');if(pic===null)return;localStorage.setItem(technicianNameStorageKey(currentGroup),name.trim());localStorage.setItem('bpe-work-technician-profile-v1',JSON.stringify({pic:pic.trim()}));populateTechnicianNames(currentGroup);alert('บันทึกข้อมูลประจำอุปกรณ์แล้ว');});
$('more-orders')?.addEventListener('click',()=>setMobileView('orders'));
$('more-saved')?.addEventListener('click',()=>{if(window.matchMedia('(max-width: 760px)').matches)setMobileView('permits');else setDesktopPage('permits');});
$('more-calendar')?.addEventListener('click',()=>{if(window.matchMedia('(max-width: 760px)').matches)setMobileView('calendar');else setDesktopPage('calendar');});
if(location.hash==='#more'){if(window.matchMedia('(max-width: 760px)').matches)setMobileView('more');else setDesktopPage('more');}
