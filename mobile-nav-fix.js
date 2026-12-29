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
        grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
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
  `;
  document.head.appendChild(style);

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
      return;
    }

    document.body.classList.toggle('bpe-pwa-standalone', isStandalone());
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

  window.addEventListener('pageshow', apply);
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', apply, { passive: true });
  if (media.addEventListener) media.addEventListener('change', apply);
  else if (media.addListener) media.addListener(apply);
  if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', apply);

})();