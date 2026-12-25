(() => {
  "use strict";
  const SUPABASE_URL = "https://sztagqafqplarggxhvny.supabase.co";
  const SUPABASE_KEY = "sb_publishable_52lRxkVugE1MWbhteXCG4A_vt7k7TUb";
  const API_URL = SUPABASE_URL + "/functions/v1/bpe-work-api";
  const BUCKET = "wp-approval-documents";
  const MAX_FILE_SIZE = 25 * 1024 * 1024;
  const MIME_BY_EXT = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  };
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const noCacheFetch = (input, init = {}) => fetch(input, { ...init, cache: "no-store" });
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: noCacheFetch } });
  let rows = [];
  let documents = [];
  let channel = null;
  let loading = false;
  let refreshPending = false;
  let lastSuccessfulSync = null;

  function updateSyncTime(message) {
    const target = $("last-sync-time");
    if (!target) return;
    if (message) { target.textContent = message; return; }
    if (!lastSuccessfulSync) { target.textContent = "ยังไม่มีข้อมูลที่ซิงก์สำเร็จ"; return; }
    target.textContent = "ข้อมูลจากฐานข้อมูลล่าสุด " + new Intl.DateTimeFormat("th-TH",{dateStyle:"short",timeStyle:"medium"}).format(lastSuccessfulSync);
  }

  async function api(action, payload) {
    const response = await fetch(API_URL, {
      method:"POST",
      cache:"no-store",
      headers:{"Content-Type":"application/json","Cache-Control":"no-cache","apikey":SUPABASE_KEY},
      body:JSON.stringify({action:action,payload:payload || {}})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || result.message || "ไม่สามารถทำรายการกับระบบเอกสารได้");
    return result;
  }

  function normalizeHeader(value) { return String(value ?? "").trim().toLowerCase().replace(/[\s._#?]+/g,"").replace(/[^a-z0-9ก-๙]/g,""); }
  const IMPORT_HEADERS = {
    "permitreqno":"permit_req_no","permitrequestno":"permit_req_no",
    "description":"description","system":"system","status":"status",
    "owner":"owner","isimpactjob":"is_impact_job","impactjob":"is_impact_job",
    "wpapproval":"wp_approval","wpapprovalno":"wp_approval","wpapprovalnumber":"wp_approval",
    "site":"site","workorder":"work_order","targetstart":"target_start","targetstartdate":"target_start",
    "scheduledstart":"scheduled_start","scheduledstartdate":"scheduled_start",
    "picno":"pic_no","picnumber":"pic_no","history":"history"
  };
  function excelDate(value, isDateOnly) {
    if (value === "" || value == null) return null;
    let date;
    if (value instanceof Date) date = value;
    else if (typeof value === "number") {
      const parsed = XLSX.SSF.parse_date_code(value);
      if (!parsed) throw new Error("พบวันที่ Excel ที่อ่านไม่ได้");
      date = new Date(parsed.y,parsed.m-1,parsed.d,parsed.H || 0,parsed.M || 0,Math.floor(parsed.S || 0));
    } else {
      const raw = String(value).trim();
      if (!raw) return null;
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return isDateOnly ? raw.slice(0,10) : raw.replace(" ","T").slice(0,19);
      date = new Date(raw);
    }
    if (Number.isNaN(date.getTime())) throw new Error("รูปแบบวันที่ไม่ถูกต้อง: " + value);
    const pad = n => String(n).padStart(2,"0");
    const day = date.getFullYear()+"-"+pad(date.getMonth()+1)+"-"+pad(date.getDate());
    return isDateOnly ? day : day+"T"+pad(date.getHours())+":"+pad(date.getMinutes())+":"+pad(date.getSeconds());
  }
  function parseImportWorkbook(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("อ่านไฟล์ Excel ไม่สำเร็จ"));
      reader.onload = event => {
        try {
          const workbook = XLSX.read(event.target.result,{type:"array",cellDates:true});
          const sheetName = workbook.SheetNames.find(name => normalizeHeader(name) === "listofworkpermit") || workbook.SheetNames[0];
          if (!sheetName) throw new Error("ไม่พบชีตข้อมูลในไฟล์");
          const sheet = workbook.Sheets[sheetName];
          const matrix = XLSX.utils.sheet_to_json(sheet,{header:1,defval:"",raw:true});
          if (!matrix.length) throw new Error("ไม่พบข้อมูลในชีต");
          const headerIndex = matrix.findIndex(row => row.some(cell => normalizeHeader(cell) === "permitreqno"));
          if (headerIndex < 0) throw new Error("ไม่พบคอลัมน์ Permit Req. No.");
          const headerMap = {};
          matrix[headerIndex].forEach((cell,index) => {
            const key = IMPORT_HEADERS[normalizeHeader(cell)];
            if (key) headerMap[key] = index;
          });
          const required = ["permit_req_no","status"];
          const missing = required.filter(key => headerMap[key] == null);
          if (missing.length) throw new Error("ไฟล์ต้องมีคอลัมน์ Permit Req. No. และ Status");
          const providedFields = Object.keys(headerMap);
          const records = [];
          let skippedNonAppr = 0;
          for (const cells of matrix.slice(headerIndex+1)) {
            const get = key => headerMap[key] == null ? "" : (cells[headerMap[key]] ?? "");
            const permit = String(get("permit_req_no")).trim();
            if (!permit) continue;
            const status = String(get("status")).trim().toUpperCase();
            if (status !== "APPR") { skippedNonAppr++; continue; }
            records.push({
              permit_req_no:permit,
              description:String(get("description")).trim(),
              system:String(get("system")).trim(),
              status,
              owner:String(get("owner")).trim(),
              is_impact_job:String(get("is_impact_job")).trim().toUpperCase(),
              wp_approval:String(get("wp_approval")).trim(),
              site:String(get("site")).trim(),
              work_order:String(get("work_order")).trim(),
              target_start:excelDate(get("target_start"),true),
              scheduled_start:excelDate(get("scheduled_start"),false),
              pic_no:String(get("pic_no")).trim(),
              history:String(get("history")).trim()
            });
          }
          if (!records.length) throw new Error("ไม่พบแถวข้อมูลที่มี Permit Req. No.");
          if (records.length > 5000) throw new Error("นำเข้าได้ไม่เกิน 5,000 รายการต่อครั้ง");
          const seen = new Set();
          for (const row of records) {
            if (seen.has(row.permit_req_no)) throw new Error("พบ Permit Req. No. ซ้ำในไฟล์: "+row.permit_req_no);
            seen.add(row.permit_req_no);
            if (row.status !== "APPR") throw new Error("รายการ "+row.permit_req_no+" มี Status ไม่ใช่ APPR");
            if (row.is_impact_job && !["Y","N"].includes(row.is_impact_job)) throw new Error("Is Impact Job? ต้องเป็น Y หรือ N ("+row.permit_req_no+")");
          }
          resolve({sheetName,records,providedFields,skippedNonAppr});
        } catch (error) { reject(error); }
      };
      reader.readAsArrayBuffer(file);
    });
  }
  async function importExcelAutomatically(file) {
    const feedback = $("import-feedback");
    const button = $("excel-import-button");
    button.disabled = true;
    feedback.textContent = "กำลังอ่านไฟล์ " + file.name + "...";
    feedback.classList.remove("error");
    try {
      const parsed = await parseImportWorkbook(file);
      if (!parsed.records.length) throw new Error("ไม่พบรายการ Status = APPR ในไฟล์ Excel");
      feedback.textContent = "กำลังตรวจสอบข้อมูลเดิมและอัปเดต " + parsed.records.length + " รายการ...";
      const preservedFields = ["description","system","owner","is_impact_job","wp_approval","site","work_order","target_start","scheduled_start","pic_no","history"];
      const existingByNo = new Map();
      for (let offset = 0; offset < parsed.records.length; offset += 500) {
        const batch = parsed.records.slice(offset,offset+500).map(row => row.permit_req_no);
        const {data,error} = await client.from("wp_approval_register")
          .select("permit_req_no,description,system,owner,is_impact_job,wp_approval,site,work_order,target_start,scheduled_start,pic_no,history")
          .in("permit_req_no",batch);
        if (error) throw new Error("อ่านข้อมูลเดิมก่อนอัปเดตไม่สำเร็จ: " + error.message);
        (data || []).forEach(row => existingByNo.set(row.permit_req_no,row));
      }
      const records = parsed.records.map(row => {
        const previous = existingByNo.get(row.permit_req_no);
        const merged = {...row};
        preservedFields.forEach(field => {
          if (!parsed.providedFields.includes(field)) merged[field] = previous ? previous[field] : (field === "target_start" || field === "scheduled_start" ? null : "");
        });
        return merged;
      });
      const result = await api("import_wp_approval",{records});
      await refreshAll();
      const skipped = parsed.skippedNonAppr ? " · ข้าม " + parsed.skippedNonAppr + " รายการที่ไม่ใช่ APPR" : "";
      feedback.textContent = "อัปเดตสำเร็จ " + result.imported + " รายการ จากชีต " + parsed.sheetName + skipped;
    } catch (error) {
      feedback.textContent = "นำเข้าไม่สำเร็จ: " + error.message;
      feedback.classList.add("error");
    } finally {
      button.disabled = false;
      $("excel-import-input").value = "";
    }
  }

  function monthKey(date) { return date ? String(date).slice(0,7) : "ไม่ระบุเดือน"; }
  function monthLabel(key) {
    if (key === "ไม่ระบุเดือน") return key;
    const parts = key.split("-").map(Number);
    return new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric"}).format(new Date(parts[0],parts[1]-1,1));
  }
  function thaiDateTime(value) {
    if (!value) return "ไม่ระบุเวลา";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("th-TH",{dateStyle:"short",timeStyle:"short"}).format(date);
  }
  function docsFor(req) { return documents.filter(doc => doc.permit_req_no === req).sort((a,b) => String(b.updated_at).localeCompare(String(a.updated_at))); }
  function attachmentPanel(row) {
    const req = row.permit_req_no;
    const docs = docsFor(req);
    let list = "";
    if (!docs.length) list = '<li class="no-docs">ยังไม่มีเอกสารแนบสำหรับ Permit รายการนี้</li>';
    else list = docs.map(doc =>
      '<li class="doc-item"><div class="doc-name">' + escapeHtml(doc.file_name) +
      '<span class="doc-meta">อัปเดตล่าสุด ' + escapeHtml(thaiDateTime(doc.updated_at)) + ' · ' +
      escapeHtml((Number(doc.file_size || 0)/1024/1024).toFixed(2)) + ' MB</span></div>' +
      '<div class="doc-actions"><button type="button" data-download-doc="' + escapeHtml(doc.id) + '">เปิด / ดาวน์โหลด</button>' +
      '<button type="button" class="delete-doc" data-delete-doc="' + escapeHtml(doc.id) + '">ลบไฟล์</button></div></li>'
    ).join("");
    return '<div class="attachment-panel"><div class="attachment-top"><strong>เอกสารแนบ · ' + escapeHtml(req) + '</strong>' +
      '<label class="file-picker">＋ เพิ่ม / อัปเดตไฟล์<input type="file" multiple data-upload-for="' + escapeHtml(req) + '" accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label></div>' +
      '<p class="attachment-help">เลือกได้หลายไฟล์ · PDF / Word / Excel · ไม่เกิน 25 MB ต่อไฟล์ · อัปโหลดชื่อเดิมเพื่อแทนที่ไฟล์ปัจจุบัน</p>' +
      '<ul class="doc-list">' + list + '</ul><p class="upload-feedback" data-upload-feedback="' + escapeHtml(req) + '" aria-live="polite"></p></div>';
  }
  function render() {
    const query = ($("search-input").value || "").trim().toLowerCase();
    const month = $("month-filter").value || "ALL";
    const filtered = rows.filter(row => {
      const text = [row.work_order,row.description,row.wp_approval,row.permit_req_no].join(" ").toLowerCase();
      return (!query || text.includes(query)) && (month === "ALL" || monthKey(row.target_start) === month);
    });
    $("row-count").textContent = filtered.length.toLocaleString("th-TH") + " รายการ";
    const months = Array.from(new Set(rows.map(row => monthKey(row.target_start)))).sort((a,b) => b.localeCompare(a));
    const selected = $("month-filter").value || "ALL";
    $("month-filter").innerHTML = '<option value="ALL">ทุกเดือน</option>' + months.map(key => '<option value="' + escapeHtml(key) + '">' + escapeHtml(monthLabel(key)) + '</option>').join("");
    $("month-filter").value = months.includes(selected) ? selected : "ALL";
    const openRows = new Set(Array.from(document.querySelectorAll("[data-docs-row]")).filter(el => !el.hidden).map(el => el.getAttribute("data-docs-row")));
    const groups = new Map();
    filtered.forEach(row => { const key = monthKey(row.target_start); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); });
    const keys = Array.from(groups.keys()).sort((a,b) => b.localeCompare(a));
    let html = "";
    keys.forEach(key => {
      const groupRows = groups.get(key);
      html += '<section class="month-group"><header class="month-heading"><h3>' + escapeHtml(monthLabel(key)) + '</h3><span>' + groupRows.length.toLocaleString("th-TH") + ' รายการ</span></header><div class="table-scroll">' +
        '<table class="approval-table"><thead><tr><th>Work Order</th><th>Description</th><th>WP Approval</th><th>Permit Req. No.</th><th>Status</th><th>เอกสารแนบ</th></tr></thead><tbody>';
      groupRows.forEach(row => {
        const req = escapeHtml(row.permit_req_no);
        const count = docsFor(row.permit_req_no).length;
        html += '<tr><td><span class="wo-value">' + escapeHtml(row.work_order || "—") + '</span></td>' +
          '<td class="description-cell">' + escapeHtml(row.description || "—") + '</td>' +
          '<td><span class="code-value">' + escapeHtml(row.wp_approval || "—") + '</span></td>' +
          '<td><span class="req-value">' + req + '</span></td>' +
          '<td><span class="appr-badge">APPR</span></td>' +
          '<td><button class="docs-toggle" type="button" data-toggle-docs="' + req + '">📎 เอกสาร (' + count + ')</button></td></tr>' +
          '<tr class="docs-row" data-docs-row="' + req + '"' + (openRows.has(row.permit_req_no) ? "" : " hidden") + '><td colspan="6">' + attachmentPanel(row) + '</td></tr>';
      });
      html += "</tbody></table></div></section>";
    });
    $("approval-groups").innerHTML = html;
    $("empty-state").hidden = filtered.length > 0;
  }
  async function loadRows() {
    const result = await client.from("wp_approval_register").select("permit_req_no,description,wp_approval,work_order,status,target_start,scheduled_start,updated_at")
      .eq("status","APPR").order("target_start",{ascending:false}).order("permit_req_no",{ascending:true}).range(0,9999);
    if (result.error) throw result.error;
    rows = result.data || [];
    render();
  }
  async function loadDocuments() {
    const result = await client.from("wp_approval_documents").select("id,permit_req_no,file_name,storage_path,content_type,file_size,updated_at").order("updated_at",{ascending:false});
    if (result.error) throw result.error;
    documents = result.data || [];
    render();
  }
  async function refreshAll() {
    if (loading) { refreshPending = true; return; }
    loading = true;
    $("load-error").hidden = true;
    $("row-count").textContent = "กำลังโหลด...";
    try {
      do {
        refreshPending = false;
        await Promise.all([loadRows(),loadDocuments()]);
      } while (refreshPending);
      lastSuccessfulSync = new Date();
      updateSyncTime();
    } catch (error) {
      updateSyncTime("ซิงก์ไม่สำเร็จ — แสดงข้อมูลครั้งล่าสุด");
      $("load-error").textContent = "โหลดข้อมูลไม่สำเร็จ: " + error.message;
      $("load-error").hidden = false;
      $("row-count").textContent = "ไม่สามารถโหลดข้อมูลได้";
    } finally { loading = false; }
  }
  function setFeedback(req,message,isError) {
    document.querySelectorAll('[data-upload-feedback="' + CSS.escape(req) + '"]').forEach(target => {
      target.textContent = message;
      target.style.color = isError ? "#a33b3b" : "#2d6d50";
    });
  }
  function fileMime(file) { const ext = String(file.name).split(".").pop().toLowerCase(); return MIME_BY_EXT[ext] || ""; }
  async function uploadFiles(input) {
    const req = input.getAttribute("data-upload-for");
    const files = Array.from(input.files || []);
    if (!files.length) return;
    if (!req || req === "__top__") { setFeedback("__top__","กรุณาเลือก Permit Req. No. ก่อนอัปโหลด",true); return; }
    input.disabled = true;
    try {
      for (let i=0;i<files.length;i++) {
        const file = files[i], mime = fileMime(file);
        if (!mime) throw new Error("ไฟล์ " + file.name + " ไม่ใช่ PDF, Word หรือ Excel");
        if (file.size > MAX_FILE_SIZE) throw new Error("ไฟล์ " + file.name + " มีขนาดเกิน 25 MB");
        setFeedback(req,"กำลังอัปโหลด " + (i+1) + "/" + files.length + ": " + file.name,false);
        const ticket = await api("create_document_upload",{permitReqNo:req,fileName:file.name,contentType:mime,fileSize:file.size});
        const upload = await client.storage.from(BUCKET).uploadToSignedUrl(ticket.path,ticket.token,file,{contentType:mime});
        if (upload.error) throw upload.error;
        await api("complete_document_upload",{permitReqNo:req,fileName:file.name,path:ticket.path,contentType:mime,fileSize:file.size});
      }
      await loadDocuments();
      setFeedback(req,"อัปโหลดและบันทึกไฟล์ล่าสุดแล้ว",false);
    } catch (error) {
      setFeedback(req,"อัปโหลดไม่สำเร็จ: " + error.message,true);
    } finally {
      // Re-enable the picker after success or failure so the same record can accept more files.
      input.disabled = false;
      input.value = "";
    }
  }
  async function downloadDocument(id) {
    const popup = window.open("about:blank","_blank");
    try { const result = await api("get_document_download_url",{id:id}); if (popup) popup.location = result.url; else window.location.assign(result.url); }
    catch (error) { if (popup) popup.close(); alert("เปิดไฟล์ไม่สำเร็จ: " + error.message); }
  }
  async function deleteDocument(id) {
    if (!window.confirm("ยืนยันลบไฟล์เอกสารนี้หรือไม่?")) return;
    try { await api("delete_document",{id:id}); await loadDocuments(); }
    catch (error) { alert("ลบไฟล์ไม่สำเร็จ: " + error.message); }
  }
  function startRealtime() {
    channel = client.channel("wp-approval-register-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"wp_approval_register"},() => refreshAll())
      .on("postgres_changes",{event:"*",schema:"public",table:"wp_approval_documents"},() => refreshAll())
      .subscribe(status => {
        const pill = $("realtime-status");
        if (status === "SUBSCRIBED") { pill.textContent = "ซิงก์ Real-time แล้ว"; pill.classList.remove("offline"); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { pill.textContent = "Real-time ขัดข้อง"; pill.classList.add("offline"); }
      });
  }
  $("excel-import-button").addEventListener("click",() => $("excel-import-input").click());
  $("excel-import-input").addEventListener("change",event => { const file=event.target.files && event.target.files[0]; if(file) importExcelAutomatically(file); });
  $("search-input").addEventListener("input",render);
  $("month-filter").addEventListener("change",render);
  $("refresh-button").addEventListener("click",refreshAll);
  $("approval-groups").addEventListener("click",event => {
    const toggle = event.target.closest("[data-toggle-docs]");
    if (toggle) { const row = document.querySelector('[data-docs-row="' + CSS.escape(toggle.getAttribute("data-toggle-docs")) + '"]'); if (row) row.hidden = !row.hidden; return; }
    const download = event.target.closest("[data-download-doc]");
    if (download) { downloadDocument(download.getAttribute("data-download-doc")); return; }
    const remove = event.target.closest("[data-delete-doc]");
    if (remove) deleteDocument(remove.getAttribute("data-delete-doc"));
  });
  $("approval-groups").addEventListener("change",event => { const input = event.target.closest("[data-upload-for]"); if (input) uploadFiles(input); });
  document.addEventListener("visibilitychange",() => { if (!document.hidden) refreshAll(); });
  window.addEventListener("online",refreshAll);
  // Fallback sync: keeps every open device current even if a realtime event is missed.
  window.setInterval(() => { if (!document.hidden) refreshAll(); },30000);
  refreshAll().then(startRealtime);
})();