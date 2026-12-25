(() => {
  'use strict';
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  if (!standalone) return;
  document.documentElement.classList.add('app-mode');

  // Work Permit app navigation: make the two primary windows explicit,
  // with Create Permit first and the saved Permit register second.
  const header = document.querySelector('.app-header');
  const dashboard = document.querySelector('.dashboard');
  if (!header || !dashboard || !document.querySelector('.panel--orders') || !document.querySelector('.panel--permits') || document.querySelector('.app-primary-tabs')) return;

  const tabs = document.createElement('nav');
  tabs.className = 'app-primary-tabs';
  tabs.setAttribute('aria-label', 'เมนูหลัก Work Permit');
  tabs.innerHTML = '<button type="button" class="app-primary-tab is-active" data-app-view="orders"><span class="app-tab-icon">＋</span><span>สร้าง Permit</span></button><button type="button" class="app-primary-tab" data-app-view="permits"><span class="app-tab-icon">▤</span><span>รายการ Permit</span></button>';
  header.insertAdjacentElement('afterend', tabs);

  const bottomNav = document.querySelector('.mobile-bottom-nav');
  const syncTabs = view => {
    tabs.querySelectorAll('[data-app-view]').forEach(button => {
      const active = button.dataset.appView === view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const orders = document.querySelector('.panel--orders');
    const permits = document.querySelector('.panel--permits');
    if (orders) orders.hidden = view !== 'orders';
    if (permits) permits.hidden = view !== 'permits';
  };
  tabs.addEventListener('click', event => {
    const button = event.target.closest('[data-app-view]');
    if (!button) return;
    if (typeof window.setMobileView === 'function') window.setMobileView(button.dataset.appView);
    syncTabs(button.dataset.appView);
  });
  bottomNav?.querySelectorAll('[data-mobile-view]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.mobileView === 'orders' || button.dataset.mobileView === 'permits') {
        syncTabs(button.dataset.mobileView);
      }
    });
  });

  // Match the initial view selected by the existing ?view=permits route.
  const initialView = new URLSearchParams(window.location.search).get('view') === 'permits'
    ? 'permits' : 'orders';
  if (typeof window.setMobileView === 'function') window.setMobileView(initialView);
  syncTabs(initialView);
})();