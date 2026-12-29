(() => {
  'use strict';
  const installButton = document.getElementById('install-app');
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
      navigator.serviceWorker.register('./mobile-service-worker.js', { scope: './', updateViaCache: 'none' })
        .catch(error => console.warn('BPE Work Mobile worker registration failed:', error));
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
  else if (installButton) installButton.hidden = true;
  if (installButton) {
    installButton.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; }
        catch (error) { console.warn('BPE Work Mobile install prompt was not completed:', error); }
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
