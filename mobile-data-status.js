(() => {
  'use strict';
  const SUPABASE_URL = 'https://sztagqafqplarggxhvny.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_52lRxkVugE1MWbhteXCG4A_vt7k7TUb';
  const endpoint = SUPABASE_URL + '/rest/v1/wp_sync_events?select=changed_at&order=changed_at.desc&limit=1';
  const textNode = document.getElementById('central-status-text');
  const timeNode = document.getElementById('central-status-time');
  const dot = document.getElementById('central-status-dot');
  const refreshButton = document.getElementById('central-status-refresh');
  if (!textNode || !timeNode || !dot) return;
  let checking = false;
  const setState = (ok, message, detail) => {
    textNode.textContent = message;
    timeNode.textContent = detail;
    dot.classList.toggle('is-ok', ok);
    dot.classList.toggle('is-error', !ok);
  };
  async function check() {
    if (checking) return;
    checking = true;
    if (refreshButton) refreshButton.disabled = true;
    setState(false, 'กำลังตรวจสอบฐานข้อมูลกลาง…', 'กำลังติดต่อ Supabase');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': 'Bearer ' + SUPABASE_KEY,
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('รูปแบบข้อมูลตอบกลับไม่ถูกต้อง');
      const latest = rows[0] && rows[0].changed_at;
      const updated = latest
        ? new Date(latest).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' })
        : 'ยังไม่มีรายการเปลี่ยนแปลง';
      setState(true, 'เชื่อมต่อฐานข้อมูลกลาง: ปกติ', 'อัปเดตข้อมูลล่าสุด ' + updated);
    } catch (error) {
      setState(false, 'เชื่อมต่อฐานข้อมูลกลาง: ขัดข้อง', 'ตรวจสอบอินเทอร์เน็ตแล้วกด ↻ เพื่อลองใหม่');
      console.warn('BPE Mobile central database check failed:', error);
    } finally {
      clearTimeout(timeout);
      checking = false;
      if (refreshButton) refreshButton.disabled = false;
    }
  }
  refreshButton?.addEventListener('click', check);
  check();
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', check);
})();
