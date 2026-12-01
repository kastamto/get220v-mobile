// Build ThingsBoard widgets bundle JSON dari widget.html + widget.js
//   node build_bundle.js   ->  nismara_water_bundle.json
const fs = require('fs');
const { templateHtml: html, controllerScript: js } = require('./lib_build').prepare();   // CSS keluar dari template -> disuntik JS (lihat lib_build.js)
const ALIAS = 'nismara_water';

const num = (title, def) => ({ type: 'number', title, default: def });
const settingsSchema = JSON.stringify({
  schema: {
    type: 'object', title: 'NISMARA Water Settings',
    properties: {
      view: { type: 'string', title: 'View', default: 'full' },
      systemName: { type: 'string', title: 'Judul sistem', default: 'NISMARA Water System' },
      dataMode: { type: 'string', title: 'Sumber data', default: 'live' },
      showDemoLabel: { type: 'boolean', title: "Tampilkan label 'DEMO DATA' saat Sumber data = Demo", default: true },
      siteName: { type: 'string', title: 'Nama site (header SCADA)', default: 'Gedung Utama' },
      siteSub: { type: 'string', title: 'Sub-judul site', default: 'Site 01 · Water & Irrigation' },
      userRole: { type: 'string', title: 'Peran tampilan (viewer menonaktifkan kontrol)', default: 'operator' },
      theme: { type: 'string', title: 'Tema awal', default: 'dark' },
      irrigControl: { type: 'boolean', title: 'Aktifkan kontrol irigasi (kirim shared attribute)', default: true },
      gwtT1CapacityL: num('Kapasitas GWT Tank 1 (L)', 2500),
      gwtT2CapacityL: num('Kapasitas GWT Tank 2 (L)', 2500),
      rwCapacityL: num('Kapasitas tangki hujan (L)', 1000),
      roofTankCapacityL: num('Kapasitas roof tank (L)', 9000),
      soilDryPct: num('Soil dry < (%)', 30),
      soilWetPct: num('Soil wet > (%)', 70),
      zoneFlowLpm: num('Debit solenoid utk estimasi air (L/min)', 6),
      offlineMs: num('Device dianggap offline setelah (ms)', 90000)
    }
  },
  form: [
    { key: 'view', type: 'rc-select', multiple: false, items: [
      { value: 'full', label: 'Full (navigator + SCADA)' }, { value: 'scada', label: 'SCADA saja (1 frame)' }, { value: 'water', label: 'Water only' }, { value: 'irrigation', label: 'Irrigation only' } ] },
    { key: 'dataMode', type: 'rc-select', multiple: false, items: [ { value: 'live', label: 'Live (data device ThingsBoard)' }, { value: 'demo', label: 'Demo (data simulasi bawaan widget)' } ] },
    { key: 'userRole', type: 'rc-select', multiple: false, items: [ { value: 'viewer', label: 'Viewer' }, { value: 'operator', label: 'Operator' }, { value: 'admin', label: 'Admin' } ] },
    { key: 'theme', type: 'rc-select', multiple: false, items: [ { value: 'dark', label: 'Gelap' }, { value: 'light', label: 'Terang' } ] },
    'showDemoLabel', 'siteName', 'siteSub',
    'systemName', 'irrigControl', 'gwtT1CapacityL', 'gwtT2CapacityL', 'rwCapacityL', 'roofTankCapacityL',
    'soilDryPct', 'soilWetPct', 'zoneFlowLpm', 'offlineMs'
  ]
});

const defaultConfig = (title, view, sx, sy) => JSON.stringify({
  timewindow: { realtime: { timewindowMs: 86400000 } },
  showTitle: false, backgroundColor: 'transparent', color: 'rgba(0, 0, 0, 0.87)', padding: '0px',
  settings: { view }, title, dropShadow: false, enableFullscreen: true, enableDataExport: false,
  widgetStyle: {}, titleStyle: { fontSize: '16px', fontWeight: 400 }, useDashboardTimewindow: false, showLegend: false,
  datasources: [{ type: 'function', name: 'function', dataKeys: [
    { name: 'f(x)', type: 'function', label: 'placeholder', color: '#2196f3', settings: {}, _hash: 0.5, funcBody: 'return 0;' } ] }],
  actions: {}
});

const mk = (slug, name, desc, view, sx, sy) => ({
  name, fqn: `${ALIAS}.${slug}`, alias: slug, bundleAlias: ALIAS, deprecated: false, scada: false, image: null, description: desc, tags: ['nismara', 'water', 'irrigation', 'siaga'],
  descriptor: {
    type: 'timeseries', sizeX: sx, sizeY: sy, resources: [],
    templateHtml: html, templateCss: '', controllerScript: js,
    settingsSchema, dataKeySettingsSchema: '{}', settingsDirective: '', dataKeySettingsDirective: '', latestDataKeySettingsDirective: '',
    hasBasicMode: false, defaultConfig: defaultConfig(name, view)
  }
});

const widgetTypes = [
  mk('water_system_overview', 'NISMARA Water System Overview', 'Navigator + SCADA 1 frame + Overview, Water, Irrigation, Analytics, Events', 'full', 24, 26),
  mk('scada_single_frame', 'NISMARA SCADA (Single Frame)', 'Plant mimic lengkap dalam 1 frame: alarm ISA, faceplate kontrol, tren, status komunikasi', 'scada', 24, 20),
  mk('water_system', 'NISMARA Water System', 'GWT, Rain Water, Transfer Pump, Roof Tank (tanpa irigasi)', 'water', 24, 22),
  mk('smart_irrigation', 'NISMARA Smart Irrigation', '3 zona irigasi: gauge soil, kontrol auto/manual, threshold, tren', 'irrigation', 24, 20)
];

const bundle = {
  widgetsBundle: { alias: ALIAS, title: 'NISMARA Water & Irrigation', image: null, scada: false, description: 'SIAGA Nextgen water system + smart irrigation by get220v', order: 9000, name: 'NISMARA Water & Irrigation' },
  widgetTypeFqns: widgetTypes.map(w => w.fqn),
  widgetTypes
};
fs.writeFileSync(__dirname + '/nismara_water_bundle.json', JSON.stringify(bundle, null, 2));
console.log('OK', widgetTypes.length, 'widgets,', (fs.statSync(__dirname + '/nismara_water_bundle.json').size / 1024).toFixed(0) + ' KB');
