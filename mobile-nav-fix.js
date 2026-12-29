(() => {
  'use strict';

  const media = window.matchMedia('(max-width: 760px)');
  const standaloneQuery = window.matchMedia('(display-mode: standalone)');
  const isStandalone = () => standaloneQuery.matches || window.navigator.standalone === true;
  const navSelector = 'body.wp-approval-page #wp-mobile-bottom-nav, body #wp-mobile-bottom-nav, body .mobile-bottom-nav, body .bottom-nav';
  let nav = null;
  let originalParent = null;
  let originalNext = null;

  const style = document.createElement('style');
  style.id = 'bpe-mobile-nav-persistent-fix';
  style.textContent = `
    @media (max-width: 760px), (display-mode: standalone) {
      body > .mobile-bottom-nav,
      body > .bottom-nav,
      body > #wp-mobile-bottom-nav,
      html.app-mode body > .mobile-bottom-nav,
      html.app-mode body > .bottom-nav,
      html.app-mode body > #wp-mobile-bottom-nav {
        position: fixed !important;
        display: grid !important;
        visibility: visible !important;
        opacity: 1 !important;
        pointer-events: auto !important;
        z-index: 9999 !important;
        left: max(8px, env(safe-area-inset-left)) !important;
        right: max(8px, env(safe-area-inset-right)) !important;
        bottom: calc(8px + env(safe-area-inset-bottom)) !important;
        width: auto !important;
        max-width: 560px !important;
        margin-left: auto !important;
        margin-right: auto !important;
        transform: none !important;
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
        gap: 4px !important;
      }
      body > .mobile-bottom-nav,
      body > #wp-mobile-bottom-nav,
      html.app-mode body > .mobile-bottom-nav,
      html.app-mode body > #wp-mobile-bottom-nav {
        padding: 6px !important;
        border: 1px solid #d7b85f !important;
        border-radius: 22px !important;
        background: linear-gradient(135deg,#062541 0%,#0b4165 65%,#125778 100%) !important;
        box-shadow: 0 9px 28px #071d35a8 !important;
        -webkit-backdrop-filter: blur(16px) !important;
        backdrop-filter: blur(16px) !important;
      }
      body > .mobile-bottom-nav > *,
      body > .bottom-nav > *,
      body > #wp-mobile-bottom-nav > *,
      html.app-mode body > .mobile-bottom-nav > *,
      html.app-mode body > .bottom-nav > *,
      html.app-mode body > #wp-mobile-bottom-nav > * {
        min-width: 0 !important;
        visibility: visible !important;
        opacity: 1 !important;
      }
      body.app-body,
      body.wp-approval-page {
        padding-bottom: calc(100px + env(safe-area-inset-bottom)) !important;
      }
    }
    @media (display-mode: standalone) {
      html, body {
        min-height: 100% !important;
        overflow-x: hidden !important;
        overflow-y: auto !important;
      }
      body {
        max-width: none !important;
        margin: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
      }
    }

      /* Mobile-only approved Permit cards: show every field without horizontal scrolling. */
      @media (max-width: 760px) {
        body.wp-approval-page { padding-bottom: calc(112px + env(safe-area-inset-bottom)) !important; }
        body.wp-approval-page .dashboard { min-width: 0 !important; padding-left: 9px !important; padding-right: 9px !important; }
        body.wp-approval-page .toolbar { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 7px !important; }
        body.wp-approval-page .toolbar .tabs { grid-column: 1 / -1; display: grid !important; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 5px; }
        body.wp-approval-page .toolbar .tab { min-width: 0; padding: 8px 4px; font-size: 11px; }
        body.wp-approval-page .toolbar .search { min-width: 0 !important; width: 100%; grid-column: 1 / -1; }
        body.wp-approval-page .toolbar .refresh { grid-column: 1 / -1; width: 100%; }
        body.wp-approval-page .stats { grid-template-columns: repeat(2,minmax(0,1fr)) !important; gap: 7px !important; }
        body.wp-approval-page .stat { min-width: 0; padding: 9px 10px; }
        body.wp-approval-page .stat small { font-size: 10px; }
        body.wp-approval-page .stat strong { font-size: 19px; overflow-wrap: anywhere; }
        body.wp-approval-page .panel { min-width: 0; overflow: hidden; }
        body.wp-approval-page .panelhead { padding: 12px; align-items: flex-start; }
        body.wp-approval-page .panelhead h2 { font-size: 14px; }
        body.wp-approval-page .tablewrap { width: 100%; overflow: visible !important; }
        body.wp-approval-page .tablewrap table { display: block !important; width: 100% !important; min-width: 0 !important; table-layout: fixed; }
        body.wp-approval-page .tablewrap thead { display: none !important; }
        body.wp-approval-page .tablewrap tbody { display: grid !important; grid-template-columns: minmax(0,1fr); gap: 9px; width: 100%; }
        body.wp-approval-page .tablewrap tbody tr { display: block !important; min-width: 0; padding: 8px 10px; border: 1px solid #dbe5eb; border-left: 4px solid #d9a92f; border-radius: 12px; background: #fff; box-shadow: 0 3px 11px #0b2d4610; }
        body.wp-approval-page .tablewrap tbody tr.expired-row { border-left-color: #dc2626; background: #fffafa; }
        body.wp-approval-page .tablewrap tbody td { display: grid !important; grid-template-columns: minmax(88px, 34%) minmax(0,1fr); align-items: start; gap: 8px; width: 100% !important; min-width: 0 !important; padding: 7px 1px !important; border: 0 !important; border-bottom: 1px solid #edf1f5 !important; font-size: 11px !important; line-height: 1.45; overflow-wrap: anywhere; white-space: normal !important; }
        body.wp-approval-page .tablewrap tbody td:last-child { border-bottom: 0 !important; }
        body.wp-approval-page .tablewrap tbody td:not(.empty)::before { color: #647b8c; font-size: 10px; font-weight: 800; }
        body.wp-approval-page .tablewrap tbody td:nth-child(1)::before { content: "เลขอนุมัติ"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(2)::before { content: "Work Order"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(3)::before { content: "Description"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(4)::before { content: "พื้นที่"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(5)::before { content: "วันที่เริ่ม"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(6)::before { content: "วันที่สิ้นสุด"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(7)::before { content: "เวลา"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(8)::before { content: "ผู้ขอ / PIC"; }
        body.wp-approval-page .tablewrap tbody td:nth-child(9)::before { content: "สถานะ"; }
        body.wp-approval-page .tablewrap tbody td.empty { display: block !important; padding: 20px 8px !important; text-align: center; }
        body.wp-approval-page .tablewrap tbody td.empty::before { content: none !important; }
        body.wp-approval-page .tablewrap .desc { max-width: none; min-width: 0; }
      }

    @media (max-width: 760px), (display-mode: standalone) {
      #bpe-mobile-primary-nav {
        position:fixed!important;z-index:10000!important;
        left:max(8px,env(safe-area-inset-left))!important;
        right:max(8px,env(safe-area-inset-right))!important;
        bottom:calc(8px + env(safe-area-inset-bottom))!important;
        width:auto!important;max-width:560px!important;margin:0 auto!important;
        display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;
        gap:3px!important;padding:6px 4px!important;
        border:1px solid #d7b85f!important;border-radius:20px!important;
        background:linear-gradient(135deg,#062541 0%,#0b4165 65%,#125778 100%)!important;
        box-shadow:0 9px 28px #071d35a8!important;
        -webkit-backdrop-filter:blur(16px)!important;backdrop-filter:blur(16px)!important;
      }
      #bpe-mobile-primary-nav a {
        min-width:0!important;min-height:57px!important;padding:5px 1px!important;
        display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;
        gap:4px!important;border:0!important;border-radius:13px!important;
        color:#d8e7f0!important;background:transparent!important;text-decoration:none!important;
        font:700 8px/1.2 Kanit,'IBM Plex Sans Thai',sans-serif!important;text-align:center!important;
        white-space:normal!important;overflow-wrap:anywhere!important;
      }
      #bpe-mobile-primary-nav a .bpe-nav-icon {
        display:block!important;color:#f2c34d!important;font:800 17px/1 sans-serif!important;
      }
      #bpe-mobile-primary-nav a[aria-current="page"] {
        color:#092d4d!important;background:linear-gradient(145deg,#f8df91,#e8b83e)!important;
        box-shadow:inset 0 0 0 1px #fff3c5!important;
      }
      #bpe-mobile-primary-nav a[aria-current="page"] .bpe-nav-icon {color:#092d4d!important}
      body {padding-bottom:calc(92px + env(safe-area-inset-bottom))!important}
      body.bpe-mobile-home-page {padding-bottom:calc(92px + env(safe-area-inset-bottom))!important}
    }
    @media (max-width:360px) {
      #bpe-mobile-primary-nav a {font-size:7px!important;min-height:54px!important}
      #bpe-mobile-primary-nav a .bpe-nav-icon {font-size:16px!important}
    }
  `;
  document.head.appendChild(style);


  function removeLegacyNav() {
    document.querySelectorAll('body .bottom-nav,body .mobile-bottom-nav,body #wp-mobile-bottom-nav,body [data-bpe-mobile-nav-fixed],body nav[aria-label*="เมนูหลัก"],body nav[aria-label*="navigation"]').forEach(el => {
      if (el.id !== 'bpe-mobile-primary-nav') el.remove();
    });
  }

  function ensurePrimaryNav() {
    let primary = document.getElementById('bpe-mobile-primary-nav');
    if (!primary) {
      primary = document.createElement('div');
      primary.id = 'bpe-mobile-primary-nav';
      primary.setAttribute('role', 'navigation');
      primary.setAttribute('aria-label', 'BPE Work');
      const isBlePage = /work-permit-ble\.html$/.test(location.pathname);
      const permitPage = isBlePage ? 'work-permit-ble.html?view=permits' : 'work-permit-ibl.html?view=permits';
      const items = [
        { href: 'work-permit-ibl.html?view=orders', icon: '⌂', label: 'รายการ Work Order', active: () => /work-permit-(ibl|ble)\.html$/.test(location.pathname) && new URLSearchParams(location.search).get('view') !== 'permits' },
        { href: permitPage, icon: '▣', label: 'Permit ที่ขอแล้ว', active: () => /work-permit-(ibl|ble)\.html$/.test(location.pathname) && new URLSearchParams(location.search).get('view') === 'permits' },
        { href: 'wp-approval.html', icon: '▦', label: 'WP Approval', active: () => /wp-approval\.html$/.test(location.pathname) },
        { href: 'wp-balance.html', icon: '▤', label: 'WP คงเหลือ', active: () => /wp-balance\.html$/.test(location.pathname) },
        { href: 'mobile.html', icon: '⌂', label: 'หน้าหลัก', active: () => /mobile\.html$/.test(location.pathname) },
      ];
      items.forEach(item => {
        const a = document.createElement('a');
        a.href = item.href;
        a.innerHTML = '<span class="bpe-nav-icon" aria-hidden="true"></span><span></span>';
        a.querySelector('.bpe-nav-icon').textContent = item.icon;
        a.querySelector('span:last-child').textContent = item.label;
        if (item.active()) a.setAttribute('aria-current', 'page');
        primary.appendChild(a);
      });
      document.body.appendChild(primary);
    }
    return primary;
  }

  function apply() {
    const shouldFix = media.matches || isStandalone();
    if (!shouldFix) {
      if (nav && originalParent && nav.parentElement === document.body) {
        if (originalNext && originalNext.parentNode === originalParent) {
          originalParent.insertBefore(nav, originalNext);
        } else {
          originalParent.appendChild(nav);
        }
      }
      nav = null;
      originalParent = null;
      originalNext = null;
      document.body.classList.remove('bpe-pwa-standalone');
      const primary = document.getElementById('bpe-mobile-primary-nav');
      if (primary) primary.remove();
      return;
    }

    document.body.classList.toggle('bpe-pwa-standalone', isStandalone());
    removeLegacyNav();
    ensurePrimaryNav();
    nav = document.querySelector(navSelector);
    if (!nav) return;

    if (nav.parentElement !== document.body) {
      originalParent = nav.parentElement;
      originalNext = nav.nextSibling;
      document.body.appendChild(nav);
    }

    nav.hidden = false;
    nav.removeAttribute('hidden');
    nav.setAttribute('data-bpe-mobile-nav-fixed', 'true');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply, { once: true });
  } else {
    apply();
  }

  const navObserver = new MutationObserver(() => {
    if (media.matches || isStandalone()) {
      removeLegacyNav();
      ensurePrimaryNav();
    }
  });
  navObserver.observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener('pageshow', apply);
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', apply, { passive: true });
  if (media.addEventListener) media.addEventListener('change', apply);
  else if (media.addListener) media.addListener(apply);
  if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', apply);

})();