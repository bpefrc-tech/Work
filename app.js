(() => {
  'use strict';

  const installButton = document.getElementById('install-app');
  const portalImportInput = document.getElementById('portal-excel-import');
  if (portalImportInput) portalImportInput.addEventListener('change', async () => {
    const file = portalImportInput.files && portalImportInput.files[0];
    if (!file) return;
    try {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('bpe-work-permit-imported-documents', 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('documents')) req.result.createObjectStore('documents', { keyPath: 'id' }); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('documents', 'readwrite');
        tx.objectStore('documents').put({ id: 'portal-pending-import', name: file.name, type: file.type || '', size: file.size, lastModified: file.lastModified || 0, blob: file });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      location.href = 'work-permit.html?portalImport=1#import-data';
    } catch (error) {
      alert('เตรียมไฟล์ไม่สำเร็จ: ' + (error && error.message || 'เกิดข้อผิดพลาด'));
      portalImportInput.value = '';
    }
  });
  let deferredPrompt = null;

  const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;

  const showInstallButton = () => {
    if (installButton && !isStandalone()) installButton.hidden = false;
  };

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { scope: './' })
        .catch(error => console.warn('BPE Work app worker registration failed:', error));
    }, { once: true });
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    showInstallButton();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installButton) installButton.hidden = true;
  });

  if (!isStandalone()) showInstallButton();

  if (installButton) {
    installButton.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try {
          await deferredPrompt.userChoice;
        } catch (error) {
          console.warn('BPE Work install prompt was not completed:', error);
        }
        deferredPrompt = null;
        return;
      }

      if (isIos() && !isStandalone()) {
        window.alert('ติดตั้ง BPE Work บน iPhone/iPad: กดปุ่มแชร์ใน Safari แล้วเลือก “เพิ่มไปยังหน้าจอโฮม” จากนั้นกด “เพิ่ม”');
      } else if (!isStandalone()) {
        window.alert('หากยังไม่พบปุ่มติดตั้ง ให้เปิดเมนูของเบราว์เซอร์ แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก”');
      }
    });
  }
})();