// Runs before the page paints: a visitor who broke the page and reloads sees black, not a flash of the page.
try { if (localStorage.getItem('fredrin-broken') === '1') document.documentElement.className += ' hh-broken'; } catch (e) {}
