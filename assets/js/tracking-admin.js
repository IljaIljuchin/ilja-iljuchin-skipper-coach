// Voyage admin (/admin, English only, for the owner). Talks to /api/voyage with the
// admin key kept in this browser (localStorage). Voyages: name, time window, delay, one device,
// planned route from a GPX file and named marks. Devices: list with Traccar identifiers, add, remove.
(function () {
  'use strict';
  var KEY = 'iljuchinTrackAdminKey';
  var $ = function (id) { return document.getElementById(id); };
  var css = getComputedStyle(document.documentElement);
  var ink = css.getPropertyValue('--ink').trim() || '#234B78';
  var red = css.getPropertyValue('--action-text').trim() || '#B24A3E';
  var state = { slug: null, route: [], marks: [], map: null, layers: null, devices: [], weatherKey: null, crewKey: null };
  var LABELS = { phone: 'Phone', android: 'Backup Android' };
  var label = function (name) {
    var d = state.devices.filter(function (x) { return x.name === name; })[0];
    return (d && d.label) || LABELS[name] || name;
  };

  function key() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function setKey(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }

  function api(method, query, body) {
    return fetch('/api/voyage' + (query || ''), {
      method: method,
      headers: { Authorization: 'Bearer ' + key(), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      if (r.status === 401) { setKey(''); showLogin('Wrong key. Please enter it again.'); throw new Error('401'); }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || r.status); });
      return r.json();
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function linkButton(text, onClick) {
    var b = el('button', 'admin-link', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function copy(text, btn) {
    var done = function () { var t = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = t; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { window.prompt('Copy:', text); });
    else window.prompt('Copy:', text);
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
  $('logout').addEventListener('click', function () { setKey(''); showLogin('Logged out.'); });

  // ---------- Lists ----------
  // Dates as 27.12.2026 10:00 (local time), no slashes.
  function fmt(iso) {
    var d = new Date(iso);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function status(v) {
    var now = Date.now();
    if (now < Date.parse(v.from)) return 'planned';
    if (now <= Date.parse(v.to)) return 'underway';
    return 'finished';
  }
  function row(cells) {
    var tr = el('tr');
    cells.forEach(function (c) {
      var td = el('td');
      if (typeof c === 'string') td.textContent = c; else td.appendChild(c);
      tr.appendChild(td);
    });
    return tr;
  }
  function stack(items) {
    var box = el('div', 'admin-stack');
    items.forEach(function (i) { if (i) box.appendChild(i); });
    return box;
  }
  function actions(items) {
    var box = el('div', 'admin-row');
    items.forEach(function (i) { box.appendChild(i); });
    return box;
  }

  function loadList() {
    return api('GET').then(function (data) {
      $('admin-login').hidden = true;
      $('admin-app').hidden = false;
      state.devices = data.devices;
      var voyages = data.voyages.filter(function (v) { return v.slug !== 'ci-test'; });
      var tbody = $('voyage-list');
      tbody.textContent = '';
      if (!voyages.length) $('list-msg').textContent = 'No voyages yet.';
      document.querySelector('.admin-table-wrap').hidden = !voyages.length;
      voyages.forEach(function (v) {
        var url = location.origin + '/tracking/' + v.slug;
        var open = el('a', 'admin-link', 'Tracking');
        open.href = '/tracking/' + v.slug; open.target = '_blank'; open.rel = 'noopener';
        var copyBtn = linkButton('Copy link', function () { copy(url, copyBtn); });
        var wxBtn = v.weather && v.weatherKey ? linkButton('Weather link', function () { copy(url + '?w=' + v.weatherKey, wxBtn); }) : null;
        var crewBtn = v.crew && v.crewKey ? linkButton('Crew link', function () { copy(location.origin + '/crew/' + v.slug + '#' + v.crewKey, crewBtn); }) : null;
        tbody.appendChild(row([
          stack([el('strong', null, v.title || v.titleCs), v.boat ? el('span', 'admin-hint', v.boat) : null]),
          stack([el('span', 'admin-nowrap', fmt(v.from) + ' –'), el('span', 'admin-nowrap', fmt(v.to))]),
          status(v),
          stack([v.devices.length ? el('span', null, v.devices.map(label).join(', ')) : el('span', 'admin-hint', 'no device'),
                 el('span', 'admin-hint', (v.delayMin ? v.delayMin + ' min' : 'no delay') + ' · weather ' + (v.weather ? 'on' : 'off') + ' · crew page ' + (v.crew ? 'on' : 'off'))]),
          stack([v.page ? (function () { var a = el('a', 'admin-link', v.page.replace('/voyages/', '')); a.href = v.page; a.target = '_blank'; a.rel = 'noopener'; return a; })()
                        : el('span', 'admin-hint', 'no voyage page'),
                 el('span', 'admin-hint', '(' + v.slug + ')')]),
          actions([copyBtn].concat(wxBtn ? [wxBtn] : [], crewBtn ? [crewBtn] : []).concat([open,
            linkButton('Edit', function () { edit(v.slug); }),
            linkButton('GPX', function () { api('GET', '?v=' + encodeURIComponent(v.slug)).then(downloadGpx); }),
            linkButton('Delete', function () {
              if (!window.confirm('Delete the voyage "' + (v.title || v.titleCs) + '"? Its link will stop working.')) return;
              api('DELETE', '?v=' + encodeURIComponent(v.slug)).then(loadList);
            })])),
        ]));
      });
      renderDevices();
    }).catch(function (e) { if (e.message !== '401') $('list-msg').textContent = 'Error: ' + e.message; });
  }

  // Export: the stored route as a GPX route (rtept) and the stops as named waypoints (wpt),
  // so the file can be opened in OpenSeaMap or a chart plotter, or uploaded here again.
  function downloadGpx(v) {
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var name = esc(v.title || v.titleCs || v.slug);
    var lines = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx version="1.1" creator="iljuchin.com" xmlns="http://www.topografix.com/GPX/1/1">',
      '  <metadata><name>' + name + '</name></metadata>'];
    v.marks.forEach(function (m) { lines.push('  <wpt lat="' + m.lat + '" lon="' + m.lon + '"><name>' + esc(m.name) + '</name></wpt>'); });
    lines.push('  <rte>', '    <name>' + name + '</name>');
    v.route.forEach(function (p) { lines.push('    <rtept lat="' + p[0] + '" lon="' + p[1] + '"></rtept>'); });
    lines.push('  </rte>', '</gpx>', '');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'application/gpx+xml' }));
    // File name from the public page name (baltic-seal-2027.gpx), never the voyage ID with its random ending.
    var base = v.page ? v.page.replace('/voyages/', '') : String(v.title || v.titleCs || 'voyage').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    a.download = (base || 'voyage') + '.gpx';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function renderDevices() {
    var tbody = $('device-list');
    tbody.textContent = '';
    state.devices.forEach(function (d) {
      var code = el('code', null, d.id);
      var copyBtn = linkButton('Copy', function () { copy(d.id, copyBtn); });
      var items = [copyBtn];
      if (d.voyages && d.voyages.length) {
        var note = el('span', 'admin-info', 'ⓘ');
        note.title = 'Cannot be removed, used by: ' + d.voyages.join(', ');
        note.setAttribute('aria-label', note.title);
        note.tabIndex = 0;
        items.push(note);
      } else {
        items.push(linkButton('Remove', function () {
          if (!window.confirm('Remove the device "' + label(d.name) + '"?')) return;
          api('DELETE', '?device=' + encodeURIComponent(d.name)).then(loadList)
            .catch(function (err) { if (err.message !== '401') $('device-msg').textContent = err.message; });
        }));
      }
      tbody.appendChild(row([label(d.name), code, actions(items)]));
    });
  }
  $('device-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('d-name').value.trim();
    api('POST', '?device=' + encodeURIComponent(name)).then(function (d) {
      $('d-name').value = '';
      $('device-msg').textContent = 'Added: ' + d.label + ', identifier ' + d.id;
      loadList();
    }).catch(function (err) { if (err.message !== '401') $('device-msg').textContent = 'Error: ' + err.message; });
  });

  // ---------- Voyage form ----------
  function localInput(iso) {
    var d = new Date(iso);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function renderDeviceSelect(selected) {
    var sel = $('f-device');
    sel.textContent = '';
    var none = el('option', null, 'No device');
    none.value = '';
    none.selected = !selected;
    sel.appendChild(none);
    state.devices.forEach(function (d) {
      var o = el('option', null, label(d.name) + ' (' + d.id + ')');
      o.value = d.name;
      o.selected = d.name === selected;
      sel.appendChild(o);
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
      var name = window.prompt('Place name (e.g. Flensburg, Malmö):');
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
      var li = el('li', null, m.name + ' ');
      li.appendChild(linkButton('Remove', function () { state.marks.splice(i, 1); draw(false); }));
      list.appendChild(li);
    });
    if (fit && bounds.length) state.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 11 });
  }
  function openForm(v) {
    state.slug = v ? v.slug : null;
    state.route = v ? v.route : [];
    state.marks = v ? v.marks.slice() : [];
    $('form-title').textContent = v ? 'Edit voyage' : 'New voyage';
    $('f-title').value = v ? (v.title || v.titleCs) : '';
    $('f-from').value = v ? localInput(v.from) : '';
    $('f-to').value = v ? localInput(v.to) : '';
    $('f-delay').value = v ? v.delayMin : 60;
    $('f-boat').value = v && v.boat ? v.boat : '';
    $('f-page').value = v && v.page ? v.page : '';
    $('f-weather').checked = Boolean(v && v.weather);
    state.weatherKey = v ? v.weatherKey : null;
    state.crewKey = v ? v.crewKey : null;
    $('f-crew').checked = Boolean(v && v.crew);
    $('f-crew-links').value = v && v.crewLinks ? v.crewLinks.map(function (l) {
      return l.label + ' | ' + (l.url ? (l.text && l.text !== l.url ? l.text + ' | ' : '') + l.url : l.text);
    }).join('\n') : '';
    $('f-crew-plan').value = v && v.crewPlan ? v.crewPlan.map(function (p) { return p.when + ' | ' + p.text; }).join('\n') : '';
    $('f-crew-fields').hidden = !$('f-crew').checked;
    $('f-gpx').value = '';
    $('gpx-msg').textContent = v && v.route.length ? 'Route: ' + v.route.length + ' points. A new file replaces it.' : '';
    $('form-msg').textContent = '';
    renderDeviceSelect(v ? v.devices[0] || '' : 'phone');
    $('f-slug').textContent = v ? v.slug : 'assigned when you save';
    $('voyage-form').hidden = false;
    ensureMap();
    state.map.invalidateSize();
    draw(true);
    $('voyage-form').scrollIntoView({ behavior: 'smooth' });
  }
  // Crew page lines: "Label | text", "Label | https://…" or "Label | text | https://…"; timeline "When | What".
  function lines(id) {
    return $(id).value.split('\n').map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); })
      .filter(function (parts) { return parts.length >= 2 && parts[0] && parts[1]; });
  }
  function crewLinks() {
    return lines('f-crew-links').map(function (p) {
      var last = p[p.length - 1];
      var url = /^https:\/\//.test(last) ? last : undefined;
      var text = url ? (p.length > 2 ? p.slice(1, -1).join(' | ') : '') : p.slice(1).join(' | ');
      return { label: p[0], text: text, url: url };
    });
  }
  $('f-crew').addEventListener('change', function () { $('f-crew-fields').hidden = !this.checked; });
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
        return Array.prototype.map.call(doc.getElementsByTagName(tag), function (e) {
          var n = e.getElementsByTagName('name')[0];
          return { lat: +e.getAttribute('lat'), lon: +e.getAttribute('lon'), name: n ? n.textContent.trim() : '' };
        }).filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
      };
      var rte = pts('rtept');
      var line = rte.length ? rte : pts('trkpt');
      if (!line.length) { $('gpx-msg').textContent = 'No route found in this file.'; return; }
      state.route = line.map(function (p) { return [+p.lat.toFixed(5), +p.lon.toFixed(5)]; });
      pts('wpt').concat(rte).filter(function (p) { return p.name; }).forEach(function (p) {
        state.marks.push({ name: p.name.slice(0, 60), lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) });
      });
      $('gpx-msg').textContent = 'Route loaded: ' + state.route.length + ' points.';
      draw(true);
    });
  });

  $('voyage-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var from = new Date($('f-from').value), to = new Date($('f-to').value);
    if (!(to > from)) { $('form-msg').textContent = 'The end must be after the start.'; return; }
    var title = $('f-title').value.trim();
    api('PUT', '', {
      slug: state.slug || undefined, title: title, titleCs: title,
      from: from.toISOString(), to: to.toISOString(), delayMin: Number($('f-delay').value),
      devices: $('f-device').value ? [$('f-device').value] : [], route: state.route, marks: state.marks,
      page: $('f-page').value.trim() || undefined,
      boat: $('f-boat').value.trim() || undefined,
      weather: $('f-weather').checked, weatherKey: state.weatherKey || undefined,
      crew: $('f-crew').checked, crewKey: state.crewKey || undefined,
      crewLinks: crewLinks(),
      crewPlan: lines('f-crew-plan').map(function (p) { return { when: p[0], text: p.slice(1).join(' | ') }; }),
    }).then(function (r) {
      $('voyage-form').hidden = true;
      $('list-msg').textContent = 'Saved. Link: ' + location.origin + '/tracking/' + r.slug;
      loadList();
    }).catch(function (err) { if (err.message !== '401') $('form-msg').textContent = 'Error: ' + err.message; });
  });

  if (key()) loadList(); else showLogin();
})();
