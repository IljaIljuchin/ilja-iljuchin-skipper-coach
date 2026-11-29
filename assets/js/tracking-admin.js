// Voyage admin (/tracking/admin, Czech only, for the owner). Talks to /api/voyage with the
// admin key kept in this browser (localStorage). Creates, edits and deletes voyages:
// titles, time window, delay, devices, planned route from a GPX file and named marks.
(function () {
  'use strict';
  var KEY = 'iljuchinTrackAdminKey';
  var $ = function (id) { return document.getElementById(id); };
  var css = getComputedStyle(document.documentElement);
  var ink = css.getPropertyValue('--ink').trim() || '#234B78';
  var red = css.getPropertyValue('--action-text').trim() || '#B24A3E';
  var state = { slug: null, route: [], marks: [], map: null, layers: null };

  function key() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function setKey(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }

  function api(method, query, body) {
    return fetch('/api/voyage' + (query || ''), {
      method: method,
      headers: { Authorization: 'Bearer ' + key(), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      if (r.status === 401) { setKey(''); showLogin('Klíč nesedí. Zadejte ho prosím znovu.'); throw new Error('401'); }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || r.status); });
      return r.json();
    });
  }

  // ---------- Login ----------
  function showLogin(msg) {
    $('admin-app').hidden = true;
    $('admin-login').hidden = false;
    $('login-msg').textContent = msg || '';
  }
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('list-msg').textContent = '';
    setKey($('admin-key').value.trim());
    loadList();
  });
  $('logout').addEventListener('click', function () { setKey(''); showLogin('Odhlášeno.'); });

  // ---------- List ----------
  function fmt(iso) {
    return new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  }
  function status(v) {
    var now = Date.now();
    if (now < Date.parse(v.from)) return 'Připravená';
    if (now <= Date.parse(v.to)) return 'Probíhá';
    return 'Skončená';
  }
  function button(text, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'admin-btn'; b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }
  function copyLink(path, btn) {
    var url = location.origin + path;
    var done = function () { var t = btn.textContent; btn.textContent = 'Zkopírováno'; setTimeout(function () { btn.textContent = t; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Odkaz:', url); });
    else window.prompt('Odkaz:', url);
  }

  var knownDevices = [];
  function loadList() {
    return api('GET').then(function (data) {
      $('admin-login').hidden = true;
      $('admin-app').hidden = false;
      knownDevices = data.devices;
      var tbody = $('voyage-list');
      tbody.textContent = '';
      var voyages = data.voyages.filter(function (v) { return v.slug !== 'ci-test'; });
      if (!voyages.length) $('list-msg').textContent = 'Zatím žádná plavba.';
      document.querySelector('.admin-table-wrap').hidden = !voyages.length;
      voyages.forEach(function (v) {
        var tr = document.createElement('tr');
        var td = function (content) { var c = document.createElement('td'); if (typeof content === 'string') c.textContent = content; else c.appendChild(content); tr.appendChild(c); return c; };
        td((v.titleCs || v.title) + (v.titleCs && v.titleCs !== v.title ? ' / ' + v.title : ''));
        td(fmt(v.from) + ' – ' + fmt(v.to));
        td(status(v));
        var links = document.createElement('div');
        links.className = 'admin-row';
        var cs = button('Česky', function () { copyLink('/cs/tracking/' + v.slug, cs); });
        var en = button('Anglicky', function () { copyLink('/tracking/' + v.slug, en); });
        var open = document.createElement('a');
        open.href = '/cs/tracking/' + v.slug; open.target = '_blank'; open.rel = 'noopener'; open.textContent = 'Otevřít';
        links.append(cs, en, open);
        td(links);
        var actions = document.createElement('div');
        actions.className = 'admin-row';
        actions.append(
          button('Upravit', function () { edit(v.slug); }),
          button('Smazat', function () {
            if (!window.confirm('Smazat plavbu „' + (v.titleCs || v.title) + '“? Odkaz přestane fungovat.')) return;
            api('DELETE', '?v=' + encodeURIComponent(v.slug)).then(loadList);
          })
        );
        td(actions);
        tbody.appendChild(tr);
      });
    }).catch(function (e) { if (e.message !== '401') $('list-msg').textContent = 'Chyba: ' + e.message; });
  }

  // ---------- Form ----------
  function localInput(iso) {
    var d = new Date(iso);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function renderDevices(selected) {
    var box = $('f-devices');
    box.textContent = '';
    var names = ['phone', 'android'].concat(knownDevices).filter(function (d, i, a) { return a.indexOf(d) === i; });
    var labels = { phone: 'Mobil', android: 'Záložní Android' };
    names.forEach(function (d) {
      var l = document.createElement('label');
      var c = document.createElement('input');
      c.type = 'checkbox'; c.value = d; c.checked = selected.indexOf(d) >= 0;
      l.append(c, ' ' + (labels[d] || d));
      box.appendChild(l);
    });
  }
  function ensureMap() {
    if (state.map) return;
    state.map = L.map('admin-map', { scrollWheelZoom: false });
    state.map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(state.map);
    L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>' }).addTo(state.map);
    state.layers = L.layerGroup().addTo(state.map);
    state.map.setView([55, 12], 5);
    state.map.on('click', function (e) {
      var name = window.prompt('Název místa (např. Flensburg, Malmö):');
      if (!name) return;
      state.marks.push({ name: name.trim().slice(0, 60), lat: +e.latlng.lat.toFixed(5), lon: +e.latlng.lng.toFixed(5) });
      draw(false);
    });
  }
  function draw(fit) {
    state.layers.clearLayers();
    var bounds = state.route.slice();
    if (state.route.length) L.polyline(state.route, { color: ink, weight: 2, dashArray: '6 6' }).addTo(state.layers);
    var list = $('f-marks');
    list.textContent = '';
    state.marks.forEach(function (m, i) {
      L.circleMarker([m.lat, m.lon], { radius: 7, color: red, weight: 4, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip(m.name, { permanent: true, direction: 'top', className: 'track-label' }).addTo(state.layers);
      bounds.push([m.lat, m.lon]);
      var li = document.createElement('li');
      li.append(m.name + ' ', button('Odebrat', function () { state.marks.splice(i, 1); draw(false); }));
      list.appendChild(li);
    });
    if (fit && bounds.length) state.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 11 });
  }
  function openForm(v) {
    state.slug = v ? v.slug : null;
    state.route = v ? v.route : [];
    state.marks = v ? v.marks.slice() : [];
    $('form-title').textContent = v ? 'Upravit plavbu' : 'Nová plavba';
    $('f-title-cs').value = v ? (v.titleCs || '') : '';
    $('f-title').value = v ? v.title : '';
    $('f-from').value = v ? localInput(v.from) : '';
    $('f-to').value = v ? localInput(v.to) : '';
    $('f-delay').value = v ? v.delayMin : 60;
    $('f-gpx').value = '';
    $('gpx-msg').textContent = v && v.route.length ? 'Trasa: ' + v.route.length + ' bodů. Nový soubor ji nahradí.' : '';
    $('form-msg').textContent = '';
    renderDevices(v ? v.devices : ['phone', 'android']);
    $('voyage-form').hidden = false;
    ensureMap();
    state.map.invalidateSize();
    draw(true);
    $('voyage-form').scrollIntoView({ behavior: 'smooth' });
  }
  function edit(slug) { api('GET', '?v=' + encodeURIComponent(slug)).then(openForm); }
  $('new-voyage').addEventListener('click', function () { openForm(null); });
  $('cancel-form').addEventListener('click', function () { $('voyage-form').hidden = true; });

  // GPX from OpenSeaMap: route points (or a track) become the planned route; named points become marks.
  $('f-gpx').addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;
    file.text().then(function (text) {
      var doc = new DOMParser().parseFromString(text, 'application/xml');
      var pts = function (tag) {
        return Array.prototype.map.call(doc.getElementsByTagName(tag), function (el) {
          var n = el.getElementsByTagName('name')[0];
          return { lat: +el.getAttribute('lat'), lon: +el.getAttribute('lon'), name: n ? n.textContent.trim() : '' };
        }).filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
      };
      var rte = pts('rtept');
      var line = rte.length ? rte : pts('trkpt');
      if (!line.length) { $('gpx-msg').textContent = 'V souboru jsem nenašel žádnou trasu.'; return; }
      state.route = line.map(function (p) { return [+p.lat.toFixed(5), +p.lon.toFixed(5)]; });
      pts('wpt').concat(rte).filter(function (p) { return p.name; }).forEach(function (p) {
        state.marks.push({ name: p.name.slice(0, 60), lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) });
      });
      $('gpx-msg').textContent = 'Trasa načtena: ' + state.route.length + ' bodů.';
      draw(true);
    });
  });

  $('voyage-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var devices = Array.prototype.filter.call($('f-devices').querySelectorAll('input'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    var from = new Date($('f-from').value), to = new Date($('f-to').value);
    if (!devices.length) { $('form-msg').textContent = 'Vyberte aspoň jedno zařízení.'; return; }
    if (!(to > from)) { $('form-msg').textContent = 'Konec musí být po začátku.'; return; }
    api('PUT', '', {
      slug: state.slug || undefined, title: $('f-title').value.trim(), titleCs: $('f-title-cs').value.trim(),
      from: from.toISOString(), to: to.toISOString(), delayMin: Number($('f-delay').value),
      devices: devices, route: state.route, marks: state.marks,
    }).then(function (r) {
      $('voyage-form').hidden = true;
      $('list-msg').textContent = 'Uloženo. Odkaz: ' + location.origin + '/cs/tracking/' + r.slug;
      loadList();
    }).catch(function (err) { if (err.message !== '401') $('form-msg').textContent = 'Chyba: ' + err.message; });
  });

  if (key()) loadList(); else showLogin();
})();
