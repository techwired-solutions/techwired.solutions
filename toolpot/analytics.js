const measurementId = 'G-WLCTMBNMB8';
const preferenceKey = 'toolpot-analytics';
const toggle = document.querySelector('#analytics');
let choice = document.querySelector('#analytics-choice');
const debug = new URLSearchParams(location.search).get('ga_debug') === '1';
let allowed = false;
let preference;

try { preference = localStorage.getItem(preferenceKey); } catch {}

function record(event, parameters) {
  if (allowed) window.gtag('event', event, parameters);
}

function start() {
  window['ga-disable-' + measurementId] = false;
  if (window.gtag) {
    record('page_view', {});
    return;
  }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  const settings = { allow_google_signals: false, allow_ad_personalization_signals: false };
  if (debug) settings.debug_mode = true;
  window.gtag('config', measurementId, settings);
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
}

function setPreference(value) {
  allowed = value === 'yes';
  if (allowed) start();
  else window['ga-disable-' + measurementId] = true;
  try { localStorage.setItem(preferenceKey, value); } catch {}
  if (choice) choice.hidden = true;
  if (toggle) toggle.textContent = allowed ? 'Disable analytics' : 'Enable analytics';
}

if (!choice && toggle && preference !== 'yes' && preference !== 'no') {
  choice = document.createElement('aside');
  choice.id = 'analytics-choice';
  choice.setAttribute('aria-label', 'Analytics preference');
  choice.innerHTML = '<p>Allow anonymous usage measurement to help us improve ToolPot?</p><button type="button" data-choice="yes">Allow analytics</button><button type="button" data-choice="no">Skip</button>';
  document.body.append(choice);
}

if (preference === 'yes') setPreference('yes');
else if (choice && preference !== 'no') choice.hidden = false;

toggle?.addEventListener('click', () => setPreference(allowed ? 'no' : 'yes'));
choice?.querySelectorAll('[data-choice]').forEach((button) => {
  button.addEventListener('click', () => setPreference(button.dataset.choice));
});

export function trackCompression() {
  record('image_compressed', { tool: 'image_compressor' });
}

export function trackTool(tool) {
  record('image_processed', { tool });
}

export function trackDownload(tool, outputFormat, count = 1) {
  record('tool_download', {
    tool,
    output_format: outputFormat,
    file_count: count,
    ...(debug ? { traffic_type: 'toolpot_qa', debug_mode: true } : {})
  });
}

document.addEventListener('click', event => {
  const link = event.target.closest?.('a[data-toolpot-download][download][href]');
  if (!link || link.getAttribute('aria-disabled') === 'true') return;
  const { toolpotDownload, outputFormat } = link.dataset;
  if (toolpotDownload && outputFormat) trackDownload(toolpotDownload, outputFormat);
});
