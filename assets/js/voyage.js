// Voyage pages (/voyages, /voyages/<voyage>) and the voyage overview.
// One place for the facts: the voyage admin (/admin). The HTML holds the story
// (objectives, what to expect, legs, conditions, status); this script fills in from the admin,
// through the voyage's tracking address (data-track), every element with data-field:
//   title (name), route (stops → … · boat), dates, boat, startfinish,
// draws the route map, shows "Follow live" while underway, and on the overview sorts the
// cards into planned and past voyages. Tally form IDs: FORMS below.
(function () {
  'use strict';
  var cs = document.documentElement.lang === 'cs';
  var locale = cs ? 'cs-CZ' : 'en-GB';

  // Tally forms. Change the IDs here only; every voyage page uses them.
  var FORMS = {
    waitlist: { en: 'X5W5EV', cs: 'zEDEJE' },
    enquiry: { en: '5X1Xvb', cs: 'dbxbjN' },
  };

  // 22.5.2027 in both languages (no slashes).
  function fmtDate(iso) {
    var d = new Date(iso);
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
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
  function past(v) { return v && Date.parse(v.to) < Date.now(); }
  function monthYear(iso) { return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(iso)); }
  // Stops in the order they were added in the admin; a round trip ends where it started.
  function stops(v) {
    var names = v.marks.map(function (m) { return m.name; });
    var r = v.route;
    if (names.length > 1 && r.length > 1 && Math.abs(r[0][0] - r[r.length - 1][0]) < 0.05 && Math.abs(r[0][1] - r[r.length - 1][1]) < 0.08) names.push(names[0]);
    return names;
  }
  function fill(root, v) {
    var list = stops(v);
    var put = function (field, text) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-field="' + field + '"]'), function (el) { if (text) el.textContent = text; });
    };
    put('title', cs ? v.titleCs : v.title);
    put('route', list.join(' → ') + (v.boat ? ' · ' + v.boat : ''));
    put('dates', fmtDate(v.from) + ' – ' + fmtDate(v.to));
    put('month', monthYear(v.from));
    put('boat', v.boat);
    put('startfinish', list.length ? (list[0] === list[list.length - 1] ? list[0] : list[0] + ' → ' + list[list.length - 1]) : '');
  }

  // Form buttons: <a data-form="waitlist|enquiry" data-voyage="baltic-seal-2027">.
  Array.prototype.forEach.call(document.querySelectorAll('a[data-form]'), function (a) {
    var form = FORMS[a.getAttribute('data-form')];
    if (!form) return;
    // Tally preselects a choice only when the URL value equals the option text exactly.
    var ASK = { join: { en: 'Join the crew', cs: 'Přihlásit se' }, price: { en: 'Know the price', cs: 'Zjistit cenu' } };
    var ask = ASK[a.getAttribute('data-ask')];
    var extra = ask ? '&ask=' + encodeURIComponent(ask[cs ? 'cs' : 'en']) : '';
    a.href = 'https://tally.so/r/' + form[cs ? 'cs' : 'en'] + '?voyage=' + encodeURIComponent(a.getAttribute('data-voyage') || '') + extra;
  });

  // Overview: facts from the admin, "Underway · follow live", finished voyages go to Past voyages.
  var cards = document.querySelectorAll('.voyage-card[data-track]');
  Promise.all(Array.prototype.map.call(cards, function (card) {
    var slug = card.getAttribute('data-track');
    return voyage(slug).then(function (v) {
      if (!v) return;
      fill(card, v);
      if (underway(v)) {
        var live = card.querySelector('.voyage-live');
        if (live) { live.href = trackHref(slug); live.hidden = false; }
      }
      if (past(v)) {
        var pastList = document.getElementById('past-list');
        if (pastList) pastList.appendChild(card);
      }
    });
  })).then(function () {
    var pastList = document.getElementById('past-list');
    var planned = document.getElementById('planned-list');
    if (pastList) document.getElementById('past').hidden = !pastList.children.length;
    if (planned) document.getElementById('planned-empty').hidden = planned.children.length > 0;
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

    fill(document, v);
    document.title = (cs ? v.titleCs : v.title) + ' | Ilja Iljuchin';
    if (past(v)) {
      var st = document.querySelector('.voyage-status');
      if (st) st.textContent = cs ? 'Plavba proběhla' : 'Voyage completed';
    }

    if (underway(v)) {
      var live = document.querySelector('.voyage-live');
      if (live) { live.href = trackHref(slug); live.hidden = false; }
    }
  });
})();
