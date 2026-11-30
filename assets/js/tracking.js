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
    var ref = v.wind ? v.wind[0].header.refTime : null;
    if (ref !== drawWind.ref) { drawWind.ref = ref; drawWind(v.wind); }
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
