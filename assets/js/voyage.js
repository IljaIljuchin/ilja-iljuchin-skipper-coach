// Voyage pages (/voyages, /voyages/<voyage>) and the voyage overview.
// Everything specific to a voyage lives in its HTML; this script only connects it
// to the voyage admin (/tracking/admin) through the voyage's tracking address (data-track):
//   - route map with the named stops (no positions),
//   - dates in the info box (data-field="dates"),
//   - "Follow live" while the voyage is underway,
//   - form links: one place to change the Tally forms (FORMS below).
(function () {
  'use strict';
  var cs = document.documentElement.lang === 'cs';
  var locale = cs ? 'cs-CZ' : 'en-GB';

  // Tally forms. Change the IDs here only; every voyage page uses them.
  // Until the voyage forms exist, both point to the programme enquiry form.
  var FORMS = {
    waitlist: { en: 'QoVzPl', cs: '6DNWao' },
    enquiry: { en: 'QoVzPl', cs: '6DNWao' },
  };

  function fmtDate(iso) {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', year: 'numeric' }).format(new Date(iso));
  }
  function voyage(slug) {
    return fetch('/api/track?v=' + encodeURIComponent(slug), { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function underway(v) {
    var now = Date.now();
    return v && Date.parse(v.from) <= now && now <= Date.parse(v.to);
  }
  function trackHref(slug) { return (cs ? '/cs' : '') + '/tracking/' + slug; }

  // Form buttons: <a data-form="waitlist|enquiry" data-voyage="baltic-seal-2027">.
  Array.prototype.forEach.call(document.querySelectorAll('a[data-form]'), function (a) {
    var form = FORMS[a.getAttribute('data-form')];
    if (!form) return;
    var extra = a.getAttribute('data-ask') ? '&ask=' + a.getAttribute('data-ask') : '';
    a.href = 'https://tally.so/r/' + form[cs ? 'cs' : 'en'] + '?voyage=' + encodeURIComponent(a.getAttribute('data-voyage') || '') + extra;
  });

  // Overview cards: show "Underway · follow live" on running voyages.
  Array.prototype.forEach.call(document.querySelectorAll('.voyage-card[data-track]'), function (card) {
    var slug = card.getAttribute('data-track');
    voyage(slug).then(function (v) {
      if (!underway(v)) return;
      var live = card.querySelector('.voyage-live');
      if (!live) return;
      live.href = trackHref(slug);
      live.hidden = false;
    });
  });

  // Voyage page: map, dates, follow live.
  var mapEl = document.getElementById('voyage-map');
  if (!mapEl) return;
  var slug = mapEl.getAttribute('data-track');
  var css = getComputedStyle(document.documentElement);
  var ink = css.getPropertyValue('--ink').trim() || '#234B78';
  var red = css.getPropertyValue('--action-text').trim() || '#B24A3E';

  // Margin around the route: room for the stop labels, smaller on narrow maps.
  function pad(top) {
    var w = map.getSize().x;
    var side = Math.round(Math.min(70, w * 0.1));
    return [side, Math.round(Math.min(top, w * 0.12))];
  }
  var map = L.map(mapEl, { scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.25 });
  L.control.zoom({ position: 'topright', zoomInTitle: cs ? 'Přiblížit' : 'Zoom in', zoomOutTitle: cs ? 'Oddálit' : 'Zoom out' }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>',
  }).addTo(map);
  map.setView([50, 10], 4);

  voyage(slug).then(function (v) {
    if (!v) return;
    var bounds = v.route.slice();
    if (v.route.length) L.polyline(v.route, { color: ink, weight: 2.5, dashArray: '7 7' }).addTo(map);
    v.marks.forEach(function (m) {
      L.circleMarker([m.lat, m.lon], { radius: 7, color: red, weight: 4, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip(m.name, { permanent: true, direction: 'top', className: 'track-label' }).addTo(map);
      bounds.push([m.lat, m.lon]);
    });
    if (bounds.length) map.fitBounds(bounds, { paddingTopLeft: pad(60), paddingBottomRight: pad(30), maxZoom: 11 });

    var dates = document.querySelector('[data-field="dates"]');
    if (dates) dates.textContent = fmtDate(v.from) + ' – ' + fmtDate(v.to);

    if (underway(v)) {
      var live = document.querySelector('.voyage-live');
      if (live) { live.href = trackHref(slug); live.hidden = false; }
    }
  });
})();
