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