(function () {
  function currentLocale() {
    var m = location.pathname.match(/^\/(en|es)(?=\/|$)/);
    return m ? m[1] : 'no';
  }

  function currentBookSlug() {
    var m = location.pathname.match(/\/book\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  var allowedAttribution = {
    utm_source: ['books','zenecohomes','donaanna','pinosoecolife','facebook','instagram','linkedin','newsletter','google','bing','chatgpt'],
    utm_medium: ['referral','organic','social','email','cpc'],
    utm_campaign: ['costa_blanca_books','olive_life','book_market_test','freddyb_books_art'],
    utm_content: ['property_detail','region_profile','region_showcase','recipe_article','olive_oil_article']
  };
  function query(name) {
    try {
      var params = new URLSearchParams(location.search);
      var value = params.get(name);
      if (name === 'utm_content' && params.get('utm_campaign') === 'freddyb_books_art' && params.get('utm_source') === 'facebook' && params.get('utm_medium') === 'organic' && /^freddyb-organic-(?:20261228-)?\d{4}-\d{2}-\d{2}$/.test(value || '')) return value;
      return (allowedAttribution[name] || []).indexOf(value) >= 0 ? value : null;
    } catch (_) { return null; }
  }

  function send(eventType, bookSlug) {
    if (!bookSlug || !eventType) return;
    var payload = {
      eventType: eventType,
      bookSlug: bookSlug,
      locale: currentLocale(),
      path: location.pathname,
      utmSource: query('utm_source'),
      utmMedium: query('utm_medium'),
      utmCampaign: query('utm_campaign'),
      utmContent: query('utm_content')
    };
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon('/api/growth-event', blob)) return;
      }
    } catch (_) {}
    fetch('/api/growth-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body,
      keepalive: true
    }).catch(function () {});
  }

  function slugFromBookHref(href) {
    try {
      var u = new URL(href, location.href);
      var m = u.pathname.match(/\/book\/([^/?#]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    } catch (_) { return null; }
  }

  // The dedicated seo-referral-tracker.js owns privacy-minimal search/AI arrivals.
  // Never duplicate those collector calls here: a second request double-counts
  // a single visit and the old code transmitted full referrer URLs.

  document.addEventListener('DOMContentLoaded', function () {
    var slug = currentBookSlug();
    if (slug) send('book_view', slug);
  });

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a,button') : null;
    if (!el) return;

    var pageSlug = currentBookSlug();
    var href = el.getAttribute && el.getAttribute('href');

    if (el.matches && el.matches('[data-buy]')) {
      send('direct_buy_click', el.getAttribute('data-buy') || pageSlug);
      return;
    }

    if (href && /amazon\.[^/]+\//i.test(href)) {
      send('amazon_click', pageSlug);
      return;
    }

    if (href && /assets\/samples\//i.test(href)) {
      send('sample_click', pageSlug);
      return;
    }

    var targetSlug = href ? slugFromBookHref(href) : null;
    if (targetSlug && /\/topics\//.test(location.pathname)) {
      send('topic_to_book_click', targetSlug);
      return;
    }
    if (targetSlug && /\/series\//.test(location.pathname)) {
      send('series_to_book_click', targetSlug);
    }
  }, true);
})();
