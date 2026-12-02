// Voyage tracking page: /tracking/<voyage> (EN) and /cs/tracking/<voyage> (CZ).
// Map: OpenStreetMap + OpenSeaMap seamarks (Leaflet, served from /assets/vendor).
// Data: /api/track?v=<voyage> - planned route, marks and the delayed track.
(function () {
  'use strict';
  var cs = document.documentElement.lang === 'cs';
  var T = cs
    ? { none: 'Plavba nenalezena. Zkontrolujte odkaz.', wait: 'Zatím žádná poloha. Zobrazuje se se zpožděním {d} min.',
        delay: 'Poloha se zobrazuje se zpožděním {d} min.', live: 'Poloha se zobrazuje bez zpoždění.', toBoat: 'Ukázat loď', about: 'O plavbě', toRoute: 'Ukázat celou trasu', full: 'Celá obrazovka', from: 'z', gust: 'nárazy', wx: 'předpověď MET Norway na', wxStart: 'Vítr na startu', kn: 'uzlu', route: 'Plánovaná trasa', track: 'Skutečná trasa' }
    : { none: 'Voyage not found. Please check the link.', wait: 'No position yet. Positions are shown with a {d}-minute delay.',
        delay: 'Positions are shown with a {d}-minute delay.', live: 'Positions are shown live.', toBoat: 'Show the boat', about: 'About the voyage', toRoute: 'Show the whole route', full: 'Full screen', from: 'from', gust: 'gusts', wx: 'MET Norway forecast for', wxStart: 'Wind at the start', kn: 'kn', route: 'Planned route', track: 'Track sailed' };
  var locale = cs ? 'cs-CZ' : 'en-GB';
  var slug = location.pathname.replace(/\/+$/, '').split('/').pop();
  var $ = function (id) { return document.getElementById(id); };
  var css = getComputedStyle(document.documentElement);
  var ink = css.getPropertyValue('--ink').trim() || '#234B78';
  var coral = css.getPropertyValue('--action').trim() || '#E26A5C';
  var red = css.getPropertyValue('--action-text').trim() || '#B24A3E';

  function dm(value, pos, neg) {
    var a = Math.abs(value), d = Math.floor(a), m = (a - d) * 60;
    return d + '° ' + m.toFixed(1).replace('.', cs ? ',' : '.') + '′ ' + (value >= 0 ? pos : neg);
  }
  // 27.12. 14:05 in both languages (no slashes).
  function fmtTime(t) {
    var d = new Date(t);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getDate() + '.' + (d.getMonth() + 1) + '. ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtNum(n, digits) {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
  }

  // One shared link (/tracking/<voyage>) for everybody: Czech browsers get the Czech page.
  if (!cs && slug && slug !== 'tracking' && /^cs\b/i.test(navigator.language || '') && !/[?&]lang=en/.test(location.search)) {
    location.replace('/cs/tracking/' + slug + location.search);
    return;
  }
  var sw = document.querySelector('.lang-switch');
  var wkey = (location.search.match(/[?&]w=([0-9a-f]{12})/) || [])[1] || '';
  if (sw && slug && slug !== 'tracking') {
    var qs = [cs ? 'lang=en' : '', wkey ? 'w=' + wkey : ''].filter(Boolean).join('&');
    sw.href = sw.getAttribute('href') + '/' + slug + (qs ? '?' + qs : '');
  }

  if (!slug || slug === 'tracking') { $('track-note').textContent = T.none; return; }

  // Margin around the route: room for the stop labels, smaller on narrow maps.
  function pad(top) {
    var w = map.getSize().x;
    var side = Math.round(Math.min(70, w * 0.1));
    return [side, Math.round(Math.min(top, w * 0.12))];
  }
  var map = L.map('track-map', { scrollWheelZoom: false, worldCopyJump: true, zoomControl: false, zoomSnap: 0.25 });
  L.control.zoom({ position: 'topright', zoomInTitle: cs ? 'Přiblížit' : 'Zoom in', zoomOutTitle: cs ? 'Oddálit' : 'Zoom out' }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>',
  }).addTo(map);
  map.setView([45, 10], 4);

  var layers = L.layerGroup().addTo(map);

  // Animated wind (leaflet-velocity), only when the API sends it (weather link).
  var windLayer = null;
  function drawWind(grid) {
    if (windLayer) { map.removeLayer(windLayer); windLayer = null; }
    if (!grid || !L.velocityLayer) return;
    windLayer = L.velocityLayer({
      data: grid, displayValues: false, minVelocity: 0, maxVelocity: 15,
      velocityScale: 0.008, lineWidth: 1.6, particleMultiplier: 1 / 220, frameRate: 20, opacity: 0.9,
      colorScale: ['#9CC3E6', '#6FA4D6', '#3A78B2', '#2B5D93', '#E59A3A', '#E26A5C', '#B24A3E'],
    }).addTo(map);
    map.attributionControl.addAttribution(cs ? 'vítr: <a href="https://www.met.no">MET Norway</a>' : 'wind: <a href="https://www.met.no">MET Norway</a>');
  }
  var fitted = false;
  var state = { boat: null, bounds: [] };

  // Map buttons (top right): boat, whole route, full screen. Inline SVG icons, no inline styles.
  var ICONS = {
    boat: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    route: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 18c3-1 3-6 7-6s3-5 7-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.5" stroke-linecap="round"/><circle cx="5" cy="18" r="2.2" fill="currentColor"/><circle cx="19" cy="6" r="2.2" fill="currentColor"/></svg>',
    full: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };
  var Buttons = L.Control.extend({
    options: { position: 'topright' },
    onAdd: function () {
      var box = L.DomUtil.create('div', 'leaflet-bar track-buttons');
      [['boat', T.toBoat, function () { if (state.boat) map.setView(state.boat, Math.max(map.getZoom(), 10)); }],
       ['route', T.toRoute, function () { if (state.bounds.length) map.fitBounds(state.bounds, { paddingTopLeft: pad(60), paddingBottomRight: pad(30), maxZoom: 12 }); }],
       ['full', T.full, function () {
         var el = document.getElementById('track-map');
         if (document.fullscreenElement) document.exitFullscreen();
         else if (el.requestFullscreen) el.requestFullscreen();
         else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
       }]].forEach(function (b) {
        var a = L.DomUtil.create('a', 'track-btn track-btn-' + b[0], box);
        a.href = '#'; a.title = b[1]; a.setAttribute('role', 'button'); a.setAttribute('aria-label', b[1]);
        a.innerHTML = ICONS[b[0]];
        L.DomEvent.on(a, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); b[2](); });
      });
      return box;
    },
  });
  new Buttons().addTo(map);
  document.addEventListener('fullscreenchange', function () { setTimeout(function () { map.invalidateSize(); }, 200); });

  function render(v) {
    $('track-title').textContent = cs ? v.titleCs : v.title;
    if (v.page && !document.getElementById('track-about')) {
      var about = document.createElement('p');
      about.id = 'track-about';
      about.className = 'voyage-card-links';
      about.innerHTML = '<a href="' + (cs ? '/cs' : '') + v.page + '">' + T.about + ' <span aria-hidden="true">&rarr;</span></a>';
      $('track-title').insertAdjacentElement('afterend', about);
    }
    layers.clearLayers();
    var bounds = [];
    if (v.route.length) {
      L.polyline(v.route, { color: ink, weight: 2, dashArray: '6 6', opacity: 0.8 }).bindTooltip(T.route).addTo(layers);
      bounds = bounds.concat(v.route);
    }
    v.marks.forEach(function (m) {
      L.circleMarker([m.lat, m.lon], { radius: 7, color: red, weight: 4, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip(m.name, { permanent: true, direction: 'top', className: 'track-label' }).addTo(layers);
      bounds.push([m.lat, m.lon]);
    });
    var pts = v.track.map(function (p) { return [p[1], p[2]]; });
    if (pts.length) {
      L.polyline(pts, { color: coral, weight: 3 }).bindTooltip(T.track).addTo(layers);
      var last = v.track[v.track.length - 1];
      L.circleMarker([last[1], last[2]], { radius: 8, color: '#fff', weight: 3, fillColor: coral, fillOpacity: 1 }).addTo(layers);
      bounds = bounds.concat(pts);
      $('stat-time').textContent = fmtTime(last[0]);
      $('stat-pos').textContent = dm(last[1], cs ? 'S' : 'N', cs ? 'J' : 'S') + ', ' + dm(last[2], cs ? 'V' : 'E', cs ? 'Z' : 'W');
      $('stat-sog').textContent = last[3] === null ? '–' : fmtNum(last[3], 1) + ' ' + T.kn;
      $('stat-cog').textContent = last[4] === null ? '–' : Math.round(last[4]) + '°';
      $('track-note').textContent = v.delayMin ? T.delay.replace('{d}', v.delayMin) : T.live;
    } else {
      $('track-note').textContent = T.wait.replace('{d}', v.delayMin);
    }
    var ref = v.wind ? v.wind[0].header.refTime : null;
    if (ref !== drawWind.ref) { drawWind.ref = ref; drawWind(v.wind); }
    // Frame the planned route and its stops; the track only when there is no route.
    var routeBounds = v.route.concat(v.marks.map(function (m) { return [m.lat, m.lon]; }));
    state.bounds = routeBounds.length ? routeBounds : bounds;
    state.boat = v.track.length ? [v.track[v.track.length - 1][1], v.track[v.track.length - 1][2]] : null;
    document.querySelector('.track-btn-boat').classList.toggle('is-off', !state.boat);
    if (!fitted && state.bounds.length) { map.fitBounds(state.bounds, { paddingTopLeft: pad(60), paddingBottomRight: pad(30), maxZoom: 12 }); fitted = true; }
  }

  function load() {
    fetch('/api/track?v=' + encodeURIComponent(slug) + (wkey ? '&w=' + wkey : ''), { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(render)
      .catch(function () { if (!fitted) $('track-note').textContent = T.none; });
  }
  load();
  setInterval(load, 120000);
})();
