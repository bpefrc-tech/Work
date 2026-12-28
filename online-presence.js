(() => {
  'use strict';
  const SUPABASE_URL = 'https://sztagqafqplarggxhvny.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_52lRxkVugE1MWbhteXCG4A_vt7k7TUb';
  const TOPIC = 'bpe-work-online-users-v1';
  const countNodes = () => Array.from(document.querySelectorAll('[data-bpe-online-count]'));
  const setCount = (value, connected) => {
    countNodes().forEach(node => {
      node.textContent = connected ? String(value) : '—';
      node.setAttribute('aria-label', connected ? value + ' คนออนไลน์' : 'ไม่สามารถเชื่อมต่อข้อมูลออนไลน์');
    });
    document.documentElement.dataset.bpePresence = connected ? 'connected' : 'disconnected';
  };
  const load = () => {
    if (!countNodes().length) return;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      setCount(0, false);
      return;
    }
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      realtime: { params: { eventsPerSecond: 5 } }
    });
    let visitorKey = '';
    try {
      visitorKey = localStorage.getItem('bpe-work-online-visitor');
      if (!visitorKey) {
        visitorKey = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
        localStorage.setItem('bpe-work-online-visitor', visitorKey);
      }
    } catch (_) {
      visitorKey = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
    }
    const sessionKey = 'bpe-' + visitorKey;
    const channel = client.channel(TOPIC, { config: { presence: { key: sessionKey } } });
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const online = Object.keys(state).length;
      setCount(online, true);
    });
    channel.subscribe(async status => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          online_at: new Date().toISOString(),
          client: window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone ? 'mobile-app' : 'browser'
        });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setCount(0, false);
      }
    });
    window.addEventListener('pagehide', () => {
      try { channel.untrack(); client.removeChannel(channel); } catch (_) {}
    }, { once: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, { once: true });
  else load();
})();