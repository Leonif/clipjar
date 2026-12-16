// Ідентифікатори аналітики. Порожній рядок = сервіс вимкнено.
var ANALYTICS = {
  // Cloudflare Web Analytics: токен з dash.cloudflare.com → Analytics & Logs → Web Analytics.
  // Cloudflare Web Analytics для clipjar-app.pages.dev (сайт додано вручну, проєкт Pages сам не вставляє).
  cloudflareToken: '7edfe4b3bb4647019205313240dc2540',
  // Umami Cloud: Settings → Websites → Edit → Website ID.
  umamiWebsiteId: '8b1a159b-0179-4d12-93ad-12dc84ec43e2',
  // Google Analytics 4: Admin → Data streams → Web → Measurement ID (G-XXXXXXXXXX).
  ga4MeasurementId: 'G-WMM1SNGVKV'
};

(function () {
  var root = document.documentElement;

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { return null; }
  }

  function addScript(src, attrs) {
    var s = document.createElement('script');
    s.defer = true;
    s.src = src;
    for (var k in attrs) s.setAttribute(k, attrs[k]);
    document.head.appendChild(s);
  }

  // Мова
  var btn = document.getElementById('lang');
  function setLang(l) {
    root.lang = l;
    btn.textContent = l === 'uk' ? 'EN' : 'UA';
    var t = root.getAttribute('data-title-' + l);
    if (t) document.title = t;
    store('lang', l);
  }
  setLang(store('lang') === 'en' ? 'en' : 'uk');
  btn.addEventListener('click', function () { setLang(root.lang === 'uk' ? 'en' : 'uk'); });

  // Без куків: працюють завжди
  if (ANALYTICS.cloudflareToken) {
    addScript('https://static.cloudflareinsights.com/beacon.min.js',
      { 'data-cf-beacon': JSON.stringify({ token: ANALYTICS.cloudflareToken }) });
  }
  if (ANALYTICS.umamiWebsiteId) {
    // Кліки по елементах з data-umami-event Umami рахує сам.
    addScript('https://cloud.umami.is/script.js', { 'data-website-id': ANALYTICS.umamiWebsiteId });
  }

  // Власний лічильник (AppPulse): сума відвідувань і завантажень за добу по країнах і джерелах, без ідентифікаторів.
  // Одна вкладка - одне відвідування.
  function once(event) {
    try {
      if (sessionStorage.getItem('counted-' + event)) return;
      sessionStorage.setItem('counted-' + event, '1');
      var source = sessionStorage.getItem('source');
      if (source === null) {
        var tag = new URLSearchParams(location.search), host = '';
        try { host = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) {}
        source = tag.get('utm_source') || tag.get('ct') || (host === location.hostname ? '' : host);
        sessionStorage.setItem('source', source);
      }
      navigator.sendBeacon('https://site-counter.leonif1.workers.dev/hit',
        JSON.stringify({ site: 'clipjar', event: event, source: source }));
    } catch (e) {}
  }
  once('view');
  document.querySelectorAll('a.btn[href*="/releases/download/"]').forEach(function (a) {
    a.addEventListener('click', function () { once('download'); });
  });

  // GA4: лише після згоди
  var gaLoaded = false;
  function loadGA() {
    if (gaLoaded || !ANALYTICS.ga4MeasurementId) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', ANALYTICS.ga4MeasurementId, { anonymize_ip: true });
    addScript('https://www.googletagmanager.com/gtag/js?id=' + ANALYTICS.ga4MeasurementId, {});
  }

  var banner = document.getElementById('consent');
  var settings = document.getElementById('cookie-settings');
  function decide(choice) {
    store('consent', choice);
    banner.hidden = true;
    if (choice === 'granted') loadGA();
    else if (gaLoaded) {
      // Відкликання згоди: стерти куки GA і перезавантажити без нього.
      document.cookie.split(';').forEach(function (c) {
        var name = c.split('=')[0].trim();
        if (name.indexOf('_ga') !== 0) return;
        ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      });
      location.reload();
    }
  }

  var consent = store('consent');
  if (consent === 'granted') loadGA();
  // Банер і «Налаштування куків» є лише на головній
  if (ANALYTICS.ga4MeasurementId && banner && settings) {
    settings.hidden = false;
    if (consent !== 'granted' && consent !== 'denied') banner.hidden = false;
    document.getElementById('consent-accept').addEventListener('click', function () { decide('granted'); });
    document.getElementById('consent-reject').addEventListener('click', function () { decide('denied'); });
    settings.addEventListener('click', function (e) { e.preventDefault(); banner.hidden = false; });
  }

  // Демо-відео вантажиться і грає лише коли його видно, щоб не гальмувати першу сторінку.
  var demo = document.querySelector('video.demo');
  if (demo && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { demo.play().catch(function () {}); } else { demo.pause(); }
      });
    }, { threshold: 0.25 }).observe(demo);
  } else if (demo) {
    demo.autoplay = true;
  }

  // Клік «Завантажити» в GA4 (Umami бере його з data-umami-event)
  document.querySelectorAll('[data-umami-event]').forEach(function (el) {
    el.addEventListener('click', function () {
      if (window.gtag && gaLoaded) gtag('event', el.getAttribute('data-umami-event'));
    });
  });
})();
