// Konfiguracja połączenia z Google Apps Script API
// Zapisywana lokalnie w przeglądarce / telefonie (localStorage)
var API_CONFIG_KEY = 'rootsetpol_api_config';
var DATA_CACHE_KEY = 'rootsetpol_cached_data';

function getApiConfig() {
  try {
    return JSON.parse(localStorage.getItem(API_CONFIG_KEY)) || { url: '', token: '' };
  } catch (e) {
    return { url: '', token: '' };
  }
}

function saveApiConfig(url, token) {
  var cfg = { url: String(url || '').trim(), token: String(token || '').trim() };
  localStorage.setItem(API_CONFIG_KEY, JSON.stringify(cfg));
  return cfg;
}

function clearApiConfig() {
  localStorage.removeItem(API_CONFIG_KEY);
}

function apiCall(action, payload) {
  var cfg = getApiConfig();
  if (!cfg.url || !cfg.token) {
    openSettingsModal();
    return Promise.reject(new Error('Uzupełnij URL API oraz token w ustawieniach.'));
  }

  return fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      token: cfg.token,
      action: action,
      payload: payload || {}
    })
  })
    .then(function(res) {
      if (!res.ok) throw new Error('Błąd HTTP ' + res.status);
      return res.json();
    })
    .then(function(json) {
      if (!json || !json.ok) {
        throw new Error((json && json.error) ? json.error : 'Nieznany błąd API');
      }
      try {
        localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(json.data));
      } catch (e) {}
      return json.data;
    });
}

function loadCachedData() {
  try {
    var raw = localStorage.getItem(DATA_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function openSettingsModal() {
  var dlg = document.getElementById('settingsDlg');
  var f = document.getElementById('settingsForm');
  if (!dlg || !f) return;
  var cfg = getApiConfig();
  f.apiUrl.value = cfg.url || '';
  f.apiToken.value = cfg.token || '';
  dlg.showModal();
}
