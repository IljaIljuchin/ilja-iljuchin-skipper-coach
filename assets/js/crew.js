// Crew page (/crew/<voyage ID>#<crew key>, Czech /cs/crew/...): one page for every voyage.
// Both parts of the link come from the admin (button "Crew link"). The key sits after "#", so the
// browser never sends it to a server, to analytics or in a Referer; only this script passes it to
// the API, which returns the crew links and timeline when the key matches. Texts are entered in
// the admin and shown as plain text (no HTML); links must be https.
(function () {
  'use strict';
  var cs = document.documentElement.lang === 'cs';
  var $ = function (id) { return document.getElementById(id); };
  var T = cs
    ? { bad: 'Tento odkaz neplatí. Napište mi prosím a pošlu vám nový.', loading: 'Načítám…' }
    : { bad: 'This link is not valid. Please write to me and I will send you a new one.', loading: 'Loading…' };

  var slug = location.pathname.replace(/\/+$/, '').split('/').pop();
  var key = (location.hash.match(/^#([0-9a-f]{12})$/) || [])[1] || '';
  var bad = !slug || slug === 'crew' || !key;

  // One shared link for everybody: Czech browsers get the Czech page.
  if (!bad && !cs && /^cs\b/i.test(navigator.language || '') && !/[?&]lang=en/.test(location.search)) {
    location.replace('/cs/crew/' + slug + location.hash);
    return;
  }
  var sw = document.querySelector('.lang-switch');
  if (sw && !bad) sw.href = sw.getAttribute('href') + '/' + slug + (cs ? '?lang=en' : '') + location.hash;

  if (bad) { $('crew-note').textContent = T.bad; return; }
  $('crew-note').textContent = T.loading;

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
  }
  function add(list, term, value) {
    var dt = document.createElement('dt');
    dt.textContent = term;
    var dd = document.createElement('dd');
    if (value.url) {
      var a = document.createElement('a');
      a.href = value.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = value.text || value.url;
      dd.appendChild(a);
    } else {
      dd.textContent = value.text;
    }
    list.appendChild(dt);
    list.appendChild(dd);
  }

  fetch('/api/track?v=' + encodeURIComponent(slug) + '&c=' + key, { headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (v) {
      if (!v) { $('crew-note').textContent = T.bad; return; }
      $('crew-note').textContent = '';
      var title = cs ? v.titleCs : v.title;
      $('crew-voyage').textContent = title;
      document.title = title + ' | Ilja Iljuchin';
      $('crew-dates').textContent = fmtDate(v.from) + ' – ' + fmtDate(v.to);
      $('crew-track').href = (cs ? '/cs' : '') + '/tracking/' + slug;
      if (v.page) {
        var link = $('crew-page').querySelector('a');
        link.href = (cs ? '/cs' : '') + v.page;
        link.textContent = title;
        $('crew-page').hidden = false;
        $('crew-page-label').hidden = false;
      }
      var facts = $('crew-facts');
      (v.crewLinks || []).forEach(function (l) { add(facts, l.label, { text: l.text, url: l.url }); });
      facts.hidden = false;
      var plan = $('crew-plan');
      (v.crewPlan || []).forEach(function (p) { add(plan, p.when, { text: p.text }); });
      plan.hidden = $('crew-plan-title').hidden = !(v.crewPlan || []).length;
    })
    .catch(function () { $('crew-note').textContent = T.bad; });
})();
