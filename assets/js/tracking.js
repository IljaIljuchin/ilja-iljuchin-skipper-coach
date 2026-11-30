// Voyage tracking page: /tracking/<voyage> (EN) and /cs/tracking/<voyage> (CZ).
// Map: OpenStreetMap + OpenSeaMap seamarks (Leaflet, served from /assets/vendor).
// Data: /api/track?v=<voyage> - planned route, marks and the delayed track.
(function () {
  'use strict';
  var cs = document.documentElement.lang === 'cs';
  var T = cs
    ? { none: 'Plavba nenalezena. Zkontrolujte odkaz.', wait: 'Zatím žádná poloha. Zobrazuje se se zpožděním {d} min.',
        delay: 'Poloha se zobrazuje se zpožděním {d} min.', live: 'Poloha se zobrazuje bez zpoždění.', from: 'z', gust: 'nárazy', wx: 'předpověď MET Norway na', wxStart: 'Vítr na startu', kn: 'uzlu', route: 'Plánovaná trasa', track: 'Skutečná trasa' }
    : { none: 'Voyage not found. Please check the link.', wait: 'No position yet. Positions are shown with a {d}-minute delay.',
        delay: 'Positions are shown with a {d}-minute delay.', live: 'Positions are shown live.', from: 'from', gust: 'gusts', wx: 'MET Norway forecast for', wxStart: 'Wind at the start', kn: 'kn', route: 'Planned route', track: 'Track sailed' };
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
  function fmtTime(t) {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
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

  var map = L.map('track-map', { scrollWheelZoom: false, worldCopyJump: true });
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>',
  }).addTo(map);
  map.setView([45, 10], 4);

  var layers = L.layerGroup().addTo(map);
  var windLayer = L.layerGroup().addTo(map);

  // Wind arrows (direction the wind blows to), coloured by strength. SVG attributes only (strict CSP).
  function windColour(kn) { return kn < 10 ? '#8FB8DE' : kn < 20 ? '#3A78B2' : kn < 30 ? '#E59A3A' : '#C0392B'; }
  function drawWind(grid) {
    windLayer.clearLayers();
    if (!grid) return;
    grid.points.forEach(function (p) {
      var to = (p[3] + 180) % 360;
      var html = '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><g transform="rotate(' + to + ' 17 17)">' +
        '<path d="M17 30 L17 8" stroke="' + windColour(p[2]) + '" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M11 13 L17 5 L23 13 Z" fill="' + windColour(p[2]) + '"/></g></svg>';
      L.marker([p[0], p[1]], { icon: L.divIcon({ html: html, className: 'wind-arrow', iconSize: [34, 34], iconAnchor: [17, 17] }), interactive: true, keyboard: false })
        .bindTooltip(p[2] + ' ' + T.kn + ' ' + T.from + ' ' + Math.round(p[3]) + '°', { direction: 'top' })
        .addTo(windLayer);
    });
  }
  var fitted = false;

  function render(v) {
    $('track-title').textContent = cs ? v.titleCs : v.title;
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
    drawWind(v.windGrid);
    if (v.weather) {
      var w = v.weather;
      var dirs = cs ? ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      var dir = w.fromDeg === null ? '' : ' ' + T.from + ' ' + dirs[Math.round(w.fromDeg / 45) % 8] + ' (' + Math.round(w.fromDeg) + '°)';
      $('stat-wind').textContent = w.windKn === null ? '–' : w.windKn + ' ' + T.kn + dir;
      $('stat-wx').textContent = [w.gustKn !== null ? T.gust + ' ' + w.gustKn + ' ' + T.kn : '', w.tempC !== null ? fmtNum(w.tempC, 0) + ' °C' : '', T.wx + ' ' + fmtTime(w.time)].filter(Boolean).join(' · ');
      if (w.at === 'start') $('stat-wx-title').textContent = T.wxStart;
      $('stat-wx-card').hidden = false;
      document.querySelector('.track-stats').classList.add('has-wx');
    }
    if (!fitted && bounds.length) { map.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 }); fitted = true; }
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
