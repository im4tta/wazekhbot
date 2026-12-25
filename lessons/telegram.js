// Runs before the lessons page and makes it feel at home inside Telegram. In an
// ordinary browser it only opens the right lesson. It reads nothing about the
// person and sends nothing anywhere.
(() => {
  const app = window.Telegram?.WebApp;
  const inside = Boolean(app?.initData);
  const can = (v) => inside && app.isVersionAtLeast(v);
  const quietly = (fn) => { try { fn(); } catch (e) { console.warn(e); } };

  // The bot opens the page with ?open=join_km. A link in the group says the
  // same with ?startapp=join_km. Telegram also puts its own data after the #,
  // where this page keeps its lesson, so the address is tidied up first.
  const asked = new URLSearchParams(location.search).get('open') || app?.initDataUnsafe?.start_param || '';
  const [, page = '', lang] = /^([a-z]+)(?:_(km|en))?$/.exec(asked) || [];
  const route = ['practice', 'tools', 'find'].includes(page) ? page : page && page !== 'home' ? `lesson-${page}` : '';
  if (route || asked || /tgWebApp/.test(location.hash)) {
    try { history.replaceState(null, '', location.pathname + (route ? `#${route}` : '')); } catch { location.hash = route || 'home'; }
  }

  // The first time, the page uses the language the person has in the bot.
  // After that the page's own button decides.
  if (lang) quietly(() => { if (!localStorage.getItem('wkh1')) localStorage.setItem('wkh1', JSON.stringify({ lang })); });

  if (!inside) return;
  quietly(() => app.ready());
  quietly(() => app.expand());
  if (can('6.9')) quietly(() => app.setHeaderColor('#154D2A'));
  // Dragging the road on the first page must not close the window.
  if (can('7.7')) quietly(() => app.disableVerticalSwipes());

  // Telegram's own back button leads from a lesson to the list.
  if (can('6.1')) {
    const show = () => quietly(() => (/^#(?!home$)./.test(location.hash) ? app.BackButton.show() : app.BackButton.hide()));
    app.BackButton.onClick(() => { location.hash = 'home'; });
    addEventListener('hashchange', show);
    show();
  }

  // Links to other sites open outside, and Telegram links open in Telegram.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[target="_blank"]');
    if (!a) return;
    e.preventDefault();
    quietly(() => (/^https:\/\/t\.me\//.test(a.href) && can('6.1') ? app.openTelegramLink(a.href) : app.openLink(a.href)));
  });
})();
