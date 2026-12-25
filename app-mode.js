(() => {
  'use strict';
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  if (!standalone) return;
  const root = document.documentElement;
  root.classList.add('app-mode');

  const isWorkPage = !!document.querySelector('.app-header') &&
    !!document.querySelector('.panel--orders') && !!document.querySelector('.panel--permits');
  const vibrate = () => { try { if (navigator.vibrate) navigator.vibrate(10); } catch (_) {} };

  // Portal: quick menu search, with the original links and permissions untouched.
  if (!isWorkPage) {
    const menu = document.querySelector('.menu-grid');
    if (menu && !document.querySelector('.app-menu-search')) {
      const box = document.createElement('label');
      box.className = 'app-menu-search';
      box.innerHTML = '<span aria-hidden="true">⌕</span><input type="search" placeholder="ค้นหาเมนู เช่น IBL, BLE, Permit" aria-label="ค้นหาเมนู">';
      menu.parentNode.insertBefore(box, menu);
      const input = box.querySelector('input');
      const cards = [...menu.querySelectorAll('.menu-card')];
      input.addEventListener('input', () => {
        const q = input.value.trim().toLocaleLowerCase();
        cards.forEach(card => { card.hidden = q && !card.textContent.toLocaleLowerCase().includes(q); });
      });
    }
    document.querySelectorAll('.menu-card').forEach(card => card.addEventListener('click', vibrate));
    return;
  }

  const header = document.querySelector('.app-header');
  const dashboard = document.querySelector('.dashboard');
  const orders = document.querySelector('.panel--orders');
  const permits = document.querySelector('.panel--permits');
  if (!header || !dashboard || document.querySelector('.app-primary-tabs')) return;

  const tabs = document.createElement('nav');
  tabs.className = 'app-primary-tabs';
  tabs.setAttribute('aria-label', 'เมนูหลัก Work Permit');
  tabs.innerHTML =
    '<button type="button" class="app-primary-tab is-active" data-app-view="orders" aria-selected="true"><span class="app-tab-icon">＋</span><span>สร้าง Permit</span><b class="app-tab-count" data-count="orders">0</b></button>' +
    '<button type="button" class="app-primary-tab" data-app-view="permits" aria-selected="false"><span class="app-tab-icon">▤</span><span>รายการ Permit</span><b class="app-tab-count" data-count="permits">0</b></button>';
  header.insertAdjacentElement('afterend', tabs);

  const setView = view => {
    if (typeof window.setMobileView === 'function') window.setMobileView(view);
    orders.hidden = view !== 'orders';
    permits.hidden = view !== 'permits';
    tabs.querySelectorAll('[data-app-view]').forEach(button => {
      const active = button.dataset.appView === view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    vibrate();
    window.dispatchEvent(new CustomEvent('bpe:app-view', { detail: { view } }));
  };
  tabs.addEventListener('click', event => {
    const button = event.target.closest('[data-app-view]');
    if (button) setView(button.dataset.appView);
  });

  // Real quick filters wired to the existing Work Order type selector.
  const orderToolbar = orders.querySelector('.toolbar');
  const typeFilter = document.getElementById('type-filter');
  if (orderToolbar && typeFilter && !orders.querySelector('.app-filter-chips')) {
    const chips = document.createElement('div');
    chips.className = 'app-filter-chips';
    chips.setAttribute('aria-label', 'กรองประเภทงาน');
    chips.innerHTML = '<span>ประเภทงาน</span><button type="button" data-type="ALL" class="is-active">ทั้งหมด</button><button type="button" data-type="CM">CM</button><button type="button" data-type="MS">MS</button>';
    orderToolbar.insertAdjacentElement('beforebegin', chips);
    const sync = () => chips.querySelectorAll('button').forEach(b => {
      const active = b.dataset.type === typeFilter.value;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    chips.addEventListener('click', event => {
      const button = event.target.closest('button[data-type]');
      if (!button) return;
      typeFilter.value = button.dataset.type;
      typeFilter.dispatchEvent(new Event('change', { bubbles: true }));
      typeFilter.dispatchEvent(new Event('input', { bubbles: true }));
      sync();
      vibrate();
    });
    typeFilter.addEventListener('change', sync);
    sync();
  }

  // Add clear controls to existing search fields without changing search logic.
  ['order-search', 'permit-search'].forEach(id => {
    const input = document.getElementById(id);
    if (!input || input.parentElement.querySelector('[data-clear-search="' + id + '"]')) return;
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'app-search-clear';
    clear.dataset.clearSearch = id;
    clear.textContent = 'ล้าง';
    clear.hidden = !input.value;
    input.insertAdjacentElement('afterend', clear);
    input.addEventListener('input', () => { clear.hidden = !input.value; });
    clear.addEventListener('click', () => {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      clear.hidden = true;
    });
  });

  // Compact live counters mirror the existing rendered counts; they do not create data.
  const updateCounts = () => {
    const orderText = document.getElementById('order-count')?.textContent || '0';
    const permitText = document.getElementById('permit-count')?.textContent || '0';
    const orderNumber = (orderText.match(/[\d,]+/) || ['0'])[0];
    const permitNumber = (permitText.match(/[\d,]+/) || ['0'])[0];
    tabs.querySelector('[data-count="orders"]').textContent = orderNumber;
    tabs.querySelector('[data-count="permits"]').textContent = permitNumber;
  };
  const countObserver = new MutationObserver(updateCounts);
  ['order-count', 'permit-count'].forEach(id => {
    const node = document.getElementById(id);
    if (node) countObserver.observe(node, { childList: true, characterData: true, subtree: true });
  });
  updateCounts();

  // One-tap back-to-top helper for long mobile lists.
  const topButton = document.createElement('button');
  topButton.type = 'button';
  topButton.className = 'app-back-top';
  topButton.setAttribute('aria-label', 'กลับขึ้นด้านบน');
  topButton.innerHTML = '<span>↑</span>';
  document.body.appendChild(topButton);
  const updateTopButton = () => topButton.classList.toggle('is-visible', window.scrollY > 360);
  window.addEventListener('scroll', updateTopButton, { passive: true });
  topButton.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    vibrate();
  });
  updateTopButton();

  // Keep the selected app tab in sync with the existing mobile navigation.
  document.querySelectorAll('.mobile-nav-item[data-mobile-view="orders"],.mobile-nav-item[data-mobile-view="permits"]').forEach(button => {
    button.addEventListener('click', () => setView(button.dataset.mobileView));
  });

  const initialView = new URLSearchParams(location.search).get('view') === 'permits' ? 'permits' : 'orders';
  setView(initialView);
})();