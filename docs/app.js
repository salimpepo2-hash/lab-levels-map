// lab-levels-map front end, old Labs-Equipments-Map design. Data: data/built.json (made by scripts/build.mjs).
const COL = { 1: '#2e9e5b', 2: '#f2b705', 3: '#d9534f' }; // level 1 green, level 2 yellow, level 3 red (same as before)
const HCOL = '#1565c0'; // accredited hospitals
const LVSHORT = { 1: 'مستوى 1', 2: 'مستوى 2', 3: 'مستوى 3' };
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const S = { gov: '', admin: '', level: 0, layers: { centers: true, links: true, labels: false } };
let D, govName = {};
const markers = {};

const map = L.map('map', { zoomControl: false }).setView([30.05, 31.24], 10);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '&copy; Esri, Maxar, Earthstar Geographics' }).addTo(map);
L.control.zoom({ position: 'bottomright' }).addTo(map);
const links = L.layerGroup().addTo(map), pins = L.layerGroup().addTo(map), labels = L.layerGroup(), hospitals = L.layerGroup().addTo(map);

const key = c => c.gov + ':' + c.id;
const inScope = c => (!S.gov || c.gov === S.gov) && (!S.admin || c.admin === S.admin);
const scopeList = () => D.centers.filter(inScope);
const visibleList = () => scopeList().filter(c => !S.level || c.level === S.level);
const target = c => (c.level === 1 ? (c.to.l2 || c.to.l3 || c.to.hospital) : c.level === 2 ? (c.to.l3 || c.to.hospital) : c.to.hospital) || null;
const targetLabel = c => c.level === 3 ? 'أقرب مستشفى معتمد' : 'أقرب ' + LVSHORT[c.level + 1];

function popup(c) {
  const t = target(c);
  let rows = '<div class="popup-row"><span class="k">الإدارة الصحية</span><span class="v">' + esc(c.admin) + '</span></div>' +
    '<div class="popup-row"><span class="k">المستوى</span><span class="v">' + c.level + '</span></div>';
  if (t) rows += '<div class="popup-row"><span class="k">' + targetLabel(c) + '</span><span class="v">' + esc(t.name) + '</span></div>' +
    '<div class="popup-row"><span class="k">المسافة / الوقت</span><span class="v">' + t.km + ' كم — ' + t.min + ' دقيقة</span></div>';
  let h = '<div class="popup-content"><h3>' + esc(c.name) + '<span class="tag">' + LVSHORT[c.level] + '</span></h3>' + rows;
  if (c.deviceList && D.deviceNames) {
    const n = c.deviceList.filter(v => v > 0).length;
    h += '<details class="dev-matrix"><summary>الأجهزة: ' + n + ' من ' + D.deviceNames.length + '</summary><div>' +
      D.deviceNames.map((nm, i) => '<span class="dev-chip ' + (c.deviceList[i] > 0 ? 'on' : 'off') + '">' + (c.deviceList[i] > 0 ? '✓' : '✕') + ' ' + esc(nm) + (c.deviceList[i] > 1 ? ' (' + c.deviceList[i] + ')' : '') + '</span>').join('') + '</div></details>';
  }
  h += '<a class="gmaps-link" style="width:auto;padding:5px 9px;gap:6px;font-size:11.5px;font-weight:700;text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + c.lat + ',' + c.lon + '">↗ خرائط جوجل</a></div>';
  return h;
}

function avg(a) { return a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null; }
function scopeLabel() {
  if (S.admin) return (D.governorates.length > 1 && S.gov ? govName[S.gov] + ' - ' : '') + S.admin;
  if (S.gov) return govName[S.gov];
  return D.governorates.length === 1 ? D.governorates[0].name : 'كل المحافظات';
}

function renderStats() {
  const list = scopeList(); // stats follow the governorate/admin scope, not the level selector
  const n = l => list.filter(c => c.level === l).length;
  const m = (l, k) => avg(list.filter(c => c.level === l && c.to[k]).map(c => c.to[k].min));
  $('ms-title').textContent = 'إحصائيات: ' + scopeLabel();
  $('ms-total').textContent = list.length;
  $('ms-n1').textContent = n(1); $('ms-n2').textContent = n(2); $('ms-n3').textContent = n(3);
  $('ms-a12').textContent = m(1, 'l2') == null ? '—' : m(1, 'l2') + ' د';
  $('ms-a13').textContent = m(1, 'l3') == null ? '—' : m(1, 'l3') + ' د';
  $('ms-a23').textContent = m(2, 'l3') == null ? '—' : m(2, 'l3') + ' د';
  $('ms-a3h').textContent = m(3, 'hospital') == null ? '—' : m(3, 'hospital') + ' د';
  $('lgn1').textContent = n(1); $('lgn2').textContent = n(2); $('lgn3').textContent = n(3);
  $('lgnh').textContent = D.hospitals.filter(h => !S.gov || h.gov === S.gov).length;
  $('status').textContent = list.length + ' مركز — ' + scopeLabel();
}

function renderTable() {
  const rows = visibleList().slice().sort((a, b) => a.level - b.level || String(a.name).localeCompare(String(b.name), 'ar'));
  $('tp-title').textContent = 'المراكز (' + rows.length + ')';
  $('tp-body').innerHTML = rows.map(c => {
    const t = target(c);
    return '<tr class="row-facility" data-k="' + esc(key(c)) + '"><td><div class="cell-name">' + esc(c.name) + '</div><div class="cell-type">' + esc(c.admin) + '</div></td>' +
      '<td style="text-align:center"><span class="dev-badge ' + (c.level === 3 ? 'have' : 'miss') + '">' + c.level + '</span></td>' +
      '<td class="cell-lab">' + (t ? '<div class="lb-name">' + esc(t.name) + '</div><div class="lb-dist">' + t.min + ' دقيقة</div>' : '<div class="lb-none">—</div>') + '</td></tr>';
  }).join('');
  [...$('tp-body').rows].forEach(tr => tr.onclick = () => {
    const mk = markers[tr.dataset.k]; if (!mk) return;
    if (innerWidth <= 820) { $('table-panel').classList.remove('open'); document.body.classList.remove('tp-open'); }
    map.setView(mk.getLatLng(), Math.max(map.getZoom(), 15)); mk.openPopup();
  });
}

function draw(fit) {
  links.clearLayers(); pins.clearLayers(); labels.clearLayers();
  for (const k in markers) delete markers[k];
  const list = visibleList(), pts = [];
  list.forEach(c => {
    const t = target(c);
    if (t && t.line) L.polyline(t.line, { color: COL[c.level], weight: 2, opacity: .55 }).addTo(links);
    const size = 18;
    const html = '<span class="shape shape-circle" style="width:' + size + 'px;height:' + size + 'px;background:' + COL[c.level] + ';border:2px solid #fff;display:block"><span class="pin-num">' + c.level + '</span></span>';
    const ic = L.divIcon({ className: 'marker-facility', html: html, iconSize: [size + 4, size + 4], iconAnchor: [(size + 4) / 2, (size + 4) / 2], popupAnchor: [0, -(size / 2) - 2] });
    const mk = L.marker([c.lat, c.lon], { title: c.name, icon: ic }).bindPopup(() => popup(c), { maxWidth: 320 });
    pins.addLayer(mk); markers[key(c)] = mk; pts.push([c.lat, c.lon]);
    L.marker([c.lat, c.lon], { interactive: false, icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }) }).bindTooltip(c.name, { permanent: true, direction: 'top', offset: [0, -14], className: 'name-label' }).addTo(labels);
  });
  hospitals.clearLayers();
  D.hospitals.filter(h => !S.gov || h.gov === S.gov).forEach(h =>
    L.marker([h.lat, h.lon], { title: h.name, icon: L.divIcon({ className: '', html: '<div class=hs>H</div>', iconSize: [22, 22] }), zIndexOffset: 500 })
      .bindPopup('<div class="popup-content"><h3>' + esc(h.name) + '<span class="tag">مستشفى معتمدة</span></h3></div>').addTo(hospitals));
  if (fit && pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.05));
  renderStats(); renderTable();
}

function fillAdmins() {
  const counts = {};
  D.centers.filter(c => !S.gov || c.gov === S.gov).forEach(c => { if (c.admin) counts[c.admin] = (counts[c.admin] || 0) + 1; });
  const names = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'ar'));
  $('admin-select').innerHTML = '<option value="">— الكل —</option>' + names.map(nm => '<option value="' + esc(nm) + '">' + esc(nm) + ' (' + counts[nm] + ')</option>').join('');
  S.admin = '';
}

const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
function exportCsv() {
  const head = ['المحافظة', 'الإدارة', 'المنشأة', 'المستوى', 'أجهزة متوفرة من ' + (D.deviceNames ? D.deviceNames.length : 0), 'دقايق لأقرب تاني', 'دقايق لأقرب تالت', 'دقايق لأقرب مستشفى معتمدة'];
  const rows = [head].concat(visibleList().map(c => [
    govName[c.gov], c.admin, c.name, LVSHORT[c.level],
    c.deviceList ? c.deviceList.filter(n => n > 0).length : '',
    c.to.l2 ? c.to.l2.min : '', c.to.l3 ? c.to.l3.min : '', c.to.hospital ? c.to.hospital.min : ''
  ]));
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'lab-levels.csv';
  document.body.appendChild(a); a.click(); a.remove();
}

fetch('data/built.json').then(r => r.json()).then(d => {
  D = d; d.governorates.forEach(g => govName[g.id] = g.name);
  $('gov-select').innerHTML = (d.governorates.length > 1 ? '<option value="">كل المحافظات</option>' : '') + d.governorates.map(g => '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>').join('');
  fillAdmins();
  $('gov-select').onchange = e => { S.gov = e.target.value; fillAdmins(); draw(true); };
  $('admin-select').onchange = e => { S.admin = e.target.value; draw(true); };
  $('level-select').onchange = e => { S.level = +e.target.value; draw(false); };
  document.querySelectorAll('.vis-item input').forEach(cb => cb.onchange = () => {
    S.layers[cb.dataset.layer] = cb.checked;
    if (cb.dataset.layer === 'centers') { if (cb.checked) pins.addTo(map); else map.removeLayer(pins); }
    if (cb.dataset.layer === 'links') { if (cb.checked) links.addTo(map); else map.removeLayer(links); }
    if (cb.dataset.layer === 'labels') { if (cb.checked) labels.addTo(map); else map.removeLayer(labels); }
  });
  $('reload-btn').onclick = () => location.reload();
  $('reset-btn').onclick = () => draw(true);
  $('csv-btn').onclick = exportCsv;
  $('tp-toggle').onclick = () => { $('table-panel').classList.toggle('open'); document.body.classList.toggle('tp-open'); };
  $('tp-close').onclick = () => { $('table-panel').classList.remove('open'); document.body.classList.remove('tp-open'); };
  draw(true);
});
