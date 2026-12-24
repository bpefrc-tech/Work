const STORAGE_KEYS = { orders: 'bpe_wp_work_orders_v2', permits: 'bpe_wp_permits_v2' };
let currentGroup = new URLSearchParams(location.search).get('group') === 'BLE' ? 'BLE' : 'IBL';
let workOrders = loadStored(STORAGE_KEYS.orders, []);
let permits = loadStored(STORAGE_KEYS.permits, []);
const $ = (id) => document.getElementById(id);
const dialog = $('permit-dialog');

function loadStored(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
function persist() {
  localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(workOrders));
  localStorage.setItem(STORAGE_KEYS.permits, JSON.stringify(permits));
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function norm(value) { return String(value ?? '').trim().toLowerCase().replace(/[\s_\-./]+/g, ''); }
function findValue(row, aliases) {
  const wanted = aliases.map(norm);
  const key = Object.keys(row).find(k => wanted.includes(norm(k)));
  return key === undefined ? '' : row[key];
}
function inferGroup(row, groupKeyValue, fallbackGroup) {
  const direct = String(groupKeyValue || '').trim().toUpperCase();
  if (/\bIBL\b/.test(direct) || direct === 'IBL') return 'IBL';
  if (/\bBLE\b/.test(direct) || direct === 'BLE') return 'BLE';
  return fallbackGroup;
}
function duplicatePermit(group, workOrder) {
  const key = String(workOrder).trim().toLowerCase();
  return permits.some(p => p.group === group && String(p.workOrder).trim().toLowerCase() === key);
}
function renderGroup() {
  document.querySelectorAll('.group-tab').forEach(tab => tab.classList.toggle('is-active', tab.dataset.group === currentGroup));
  renderOrders();
  renderPermits();
}
function renderOrders() {
  const query = $('order-search').value.trim().toLowerCase();
  const typeFilter = $('type-filter')?.value || 'ALL';
  const rows = workOrders.filter(row => row.group === currentGroup &&
    (typeFilter === 'ALL' || String(row.type).toUpperCase() === typeFilter) &&
    `${row.workOrder} ${row.description} ${row.type}`.toLowerCase().includes(query));
  $('order-count').textContent = `${rows.length} รายการ`;
  $('orders-empty').hidden = rows.length > 0;
  $('orders-body').innerHTML = rows.map(row => {
    const exists = duplicatePermit(currentGroup, row.workOrder);
    return `<tr class="${exists ? 'duplicate' : ''}"><td><button type="button" class="button button--primary create-from-order" data-work-order="${escapeHtml(row.workOrder)}" data-description="${escapeHtml(row.description)}" ${exists ? 'disabled title="Work Order นี้มี Permit แล้ว"' : ''}>${exists ? 'มี Permit แล้ว' : 'เลือก Work Order'}</button></td><td>${escapeHtml(row.workOrder)}</td><td>${escapeHtml(row.description)}</td></tr>`;
  }).join('');
  document.querySelectorAll('.create-from-order:not(:disabled)').forEach(button => button.addEventListener('click', () => {
    $('permit-form').elements.workOrder.value = button.dataset.workOrder;
    $('permit-form').elements.description.value = button.dataset.description;
    $('permit-form').dataset.group = currentGroup;
    $('permit-duplicate-warning').textContent = '';
    dialog.showModal();
  }));
}
function formatThaiDate(value) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(value);
  return `${match[3]}/${match[2]}/${Number(match[1]) + 543}`;
}
function monthKey(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[1]}-${match[2]}` : 'undated';
}
function monthHeading(rows, key) {
  if (key === 'undated') return 'ไม่ระบุวันที่เริ่มปฏิบัติงาน';
  const [year, month] = key.split('-').map(Number);
  const firstDay = Math.min(...rows.map(p => Number(String(p.startDate).slice(8, 10))));
  const lastDay = new Date(year, month, 0).getDate();
  return `${String(firstDay).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year + 543}`;
}
function renderPermits() {
  const query = $('permit-search').value.trim().toLowerCase();
  const visible = permits.filter(p => p.group === currentGroup && [p.workOrder,p.description,p.permitReqNo,p.approval,p.pic,p.notes,(p.workTypes || []).join(' '),(p.equipment || []).join(' ')].join(' ').toLowerCase().includes(query));
  $('permit-count').textContent = `${visible.length} รายการ`;
  $('permits-empty').hidden = visible.length > 0;
  const groups = new Map();
  visible.forEach(p => {
    const key = monthKey(p.startDate);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  const sortedKeys = [...groups.keys()].sort((a,b) => a === 'undated' ? 1 : b === 'undated' ? -1 : a.localeCompare(b));
  $('permits-body').innerHTML = sortedKeys.map(key => {
    const rows = groups.get(key).sort((a,b) => String(a.startDate || '').localeCompare(String(b.startDate || '')) || String(a.workOrder).localeCompare(String(b.workOrder)));
    const heading = `<tr class="month-group-row"><th colspan="8">${escapeHtml(monthHeading(rows, key))}</th></tr>`;
    const body = rows.map(p => {
      const approvalCell = p.approvalLocked
        ? `<span class="approval-locked">${escapeHtml(p.approval)}</span>`
        : `<div class="approval-editor"><input class="approval-input" data-approval-work-order="${escapeHtml(p.workOrder)}" maxlength="13" value="${escapeHtml(p.approval || '')}" placeholder="13 ตัวอักษร" aria-label="WP Approval 13 ตัวอักษร"><button type="button" class="button button--primary save-approval" data-approval-work-order="${escapeHtml(p.workOrder)}" ${String(p.approval || '').length === 13 ? '' : 'disabled'}>ยืนยัน</button></div>`;
      const reqCell = `<input class="saved-field req-no-input" data-field="permitReqNo" data-work-order="${escapeHtml(p.workOrder)}" value="${escapeHtml(p.permitReqNo || '')}" placeholder="Permit Req. No." aria-label="Permit Req. No.">`;
      const workTypes = Array.isArray(p.workTypes) ? p.workTypes : [];
      const equipment = Array.isArray(p.equipment) ? p.equipment : [];
      const status = p.status === 'อนุมัติ' ? 'อนุมัติ' : 'รออนุมัติ';
      const statusCell = `<select class="saved-field status-select ${status === 'อนุมัติ' ? 'status--approved' : 'status--waiting'}" data-field="status" data-work-order="${escapeHtml(p.workOrder)}" aria-label="สถานะ"><option value="รออนุมัติ" ${status === 'รออนุมัติ' ? 'selected' : ''}>รออนุมัติ</option><option value="อนุมัติ" ${status === 'อนุมัติ' ? 'selected' : ''}>อนุมัติ</option></select>`;
      return `<tr><td>${escapeHtml(p.workOrder)}</td><td>${approvalCell}</td><td>${reqCell}</td><td>${escapeHtml(workTypes.join(', '))}</td><td>${escapeHtml(equipment.join(', '))}</td><td>${escapeHtml(`${formatThaiDate(p.startDate)} – ${formatThaiDate(p.endDate)}`)}</td><td>${escapeHtml(`${p.startTime || ''} – ${p.endTime || ''}`)}</td><td>${statusCell}</td></tr>`;
    }).join('');
    return heading + body;
  }).join('');
}
function renderAll() { renderOrders(); renderPermits(); }

document.querySelectorAll('.group-tab').forEach(tab => tab.addEventListener('click', () => {
  currentGroup = tab.dataset.group;
  const url = new URL(location.href); url.searchParams.set('group', currentGroup); history.replaceState({}, '', url);
  renderGroup();
}));
$('order-search').addEventListener('input', renderOrders);
$('type-filter')?.addEventListener('change', renderOrders);
$('permit-search').addEventListener('input', renderPermits);
$('excel-import').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const feedback = $('import-feedback');
  feedback.style.color = '';
  try {
    if (!window.XLSX) throw new Error('โหลดตัวอ่าน Excel ไม่สำเร็จ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่');
    const workbook = XLSX.read(await file.arrayBuffer(), {type:'array', cellDates:true});
    let raw = [];
    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      const sheetRows = XLSX.utils.sheet_to_json(sheet, {defval:'', raw:false, blankrows:false});
      sheetRows.forEach(row => { if (Object.values(row).some(v => String(v ?? '').trim() !== '')) raw.push(row); });
    });
    if (!raw.length) throw new Error('ไม่พบแถวข้อมูลในทุกชีตของไฟล์');
    let added = 0, updated = 0, skipped = 0, duplicateRows = 0, inferred = 0;
    const staged = new Map();
    raw.forEach(row => {
      const workOrder = String(findValue(row, ['Work Order','WorkOrder','WO','เลขที่ Work Order']) || '').trim();
      if (!workOrder) { skipped++; return; }
      const description = String(findValue(row, ['Description','รายละเอียด','รายละเอียดงาน']) || '').trim();
      const type = String(findValue(row, ['Work Type','Type','ประเภท','ประเภทงาน','Order Type']) || '').trim().toUpperCase();
      const groupValue = findValue(row, ['Group','กลุ่ม','กลุ่มงาน','Department','Section','Business Unit','Work Group','Team']);
      const group = inferGroup(row, groupValue, currentGroup);
      if (!String(groupValue || '').trim()) inferred++;
      const record = {workOrder, description, type, group};
      const key = `${group}::${workOrder.toLowerCase()}`;
      if (staged.has(key)) duplicateRows++;
      staged.set(key, record);
    });
    if (!staged.size) throw new Error('ไม่พบเลข Work Order ที่อ่านได้ กรุณาตรวจชื่อคอลัมน์ Work Order');
    staged.forEach((record, key) => {
      const existing = workOrders.findIndex(x => `${x.group}::${String(x.workOrder).toLowerCase()}` === key);
      if (existing >= 0) { workOrders[existing] = record; updated++; }
      else { workOrders.push(record); added++; }
    });
    persist();
    renderAll();
    const groups = ['IBL','BLE'].map(g => `${g} ${workOrders.filter(x => x.group === g).length}`).join(' / ');
    feedback.textContent = `นำเข้า ${file.name} สำเร็จ: อ่าน ${raw.length} แถว | เพิ่ม ${added} | อัปเดต ${updated} | แถวซ้ำในไฟล์ ${duplicateRows} | ไม่มี Work Order ${skipped} | รวม ${groups} รายการ` + (inferred ? ` — ${inferred} แถวไม่มีคอลัมน์กลุ่ม จัดเข้า ${currentGroup} ตามแท็บที่เลือก` : '');
  } catch (error) {
    feedback.textContent = `นำเข้าไม่สำเร็จ: ${error.message}`;
    feedback.style.color = '#a33333';
  } finally { event.target.value = ''; }
});

$('permit-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const workOrder = String(data.get('workOrder') || '').trim();
  const group = form.dataset.group || currentGroup;
  if (!workOrder) { $('permit-duplicate-warning').textContent = 'กรุณาเลือกหรือกรอก Work Order'; return; }
  if (duplicatePermit(group, workOrder)) {
    $('permit-duplicate-warning').textContent = `ไม่สามารถบันทึกได้: Work Order ${workOrder} มี Permit ในกลุ่ม ${group} แล้ว`;
    return;
  }
  const record = Object.fromEntries(['workOrder','description','pic','startDate','endDate','startTime','endTime','notes'].map(k => [k, data.get(k) || '']));
  record.workTime = record.startTime;
  record.status = 'รออนุมัติ';
  record.approval = ''; record.approvalLocked = false; record.permitReqNo = '';
  record.group = group;
  record.workTypes = data.getAll('workType'); record.equipment = data.getAll('equipment');
  permits.push(record);
  persist();
  form.reset(); dialog.close();
  currentGroup = group;
  renderGroup();
  $('import-feedback').textContent = `บันทึก Permit สำหรับ ${workOrder} เรียบร้อยแล้ว`;
});

$('permits-body').addEventListener('change', event => {
  const field = event.target.closest('.saved-field');
  if (!field) return;
  const record = permits.find(p => p.group === currentGroup && p.workOrder === field.dataset.workOrder);
  if (!record) return;
  record[field.dataset.field] = field.value;
  persist();
  if (field.dataset.field === 'status') renderPermits();
});
$('permits-body').addEventListener('input', event => {
  if (!event.target.matches('.approval-input')) return;
  const row = event.target.closest('tr');
  const button = row?.querySelector('.save-approval');
  if (button) button.disabled = event.target.value.length !== 13;
});
$('permits-body').addEventListener('click', event => {
  const button = event.target.closest('.save-approval');
  if (!button) return;
  const row = button.closest('tr');
  const input = row?.querySelector('.approval-input');
  const value = String(input?.value || '').trim();
  if (value.length !== 13) { alert('WP Approval ต้องมีครบ 13 ตัวอักษร'); return; }
  const workOrder = button.dataset.approvalWorkOrder;
  const record = permits.find(p => p.group === currentGroup && p.workOrder === workOrder);
  if (!record || record.approvalLocked) return;
  record.approval = value;
  record.approvalLocked = true;
  persist();
  renderPermits();
});

if (location.hash === '#import-data') setTimeout(() => $('excel-import').click(), 250);
renderGroup();
