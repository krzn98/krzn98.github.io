var NAV = [
    { id: 'home', label: 'Pulpit', short: 'Pulpit', ico: '⊞' },
    { id: 'case', label: 'Zlecenia', short: 'Zlecenia', ico: '▣' },
    { id: 'file', label: 'Faktury', short: 'Faktury', ico: '▤' },
    { id: 'calendar', label: 'Kalendarz', short: 'Terminy', ico: '◷' },
    { id: 'chart', label: 'Statystyki', short: 'Raport', ico: '◫' },
    { id: 'users', label: 'Kontrahenci', short: 'Firmy', ico: '◎' }
  ];

  var DEFAULT_SORTS = {
    orders: { field: 'date', dir: 'desc' },
    invoices: { field: 'issued', dir: 'desc' },
    clients: { field: 'name', dir: 'asc' }
  };

  function loadSort(key) {
    try {
      var saved = JSON.parse(localStorage.getItem('sort_' + key));
      if (saved && saved.field && (saved.dir === 'asc' || saved.dir === 'desc')) return saved;
    } catch (e) {}
    return { field: DEFAULT_SORTS[key].field, dir: DEFAULT_SORTS[key].dir };
  }

  function saveSort(key, sortObj) {
    try {
      localStorage.setItem('sort_' + key, JSON.stringify(sortObj));
    } catch (e) {}
  }

  var state = {
    view: 'home',
    orders: [],
    clients: [],
    invoices: [],
    sorts: {
      orders: loadSort('orders'),
      invoices: loadSort('invoices'),
      clients: loadSort('clients')
    },
    calDate: new Date(),
    calSelected: iso(new Date()),
    editOrderRow: null,
    editInvRow: null,
    editClientRow: null
  };

  function iso(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function shortDate(isoStr) {
    if (!isoStr) return '';
    return new Date(isoStr + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  }
  function money(v) {
    return new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 }).format(Number(v) || 0);
  }
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(function() { t.classList.remove('show'); }, 2600);
  }
  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
    else console.warn('Brak elementu w HTML:', id);
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
    else console.warn('Brak elementu w HTML:', id);
  }

  function orderStatus(o) {
    var linked = state.invoices.filter(function(i) { return String(i.order) === String(o.rowNumber); });
    if (!linked.length) return o.paid === 'Tak' ? 'Opłacone' : 'Do zafakturowania';
    return linked.some(function(i) { return !i.paidAt; }) ? 'Oczekuje na płatność' : 'Opłacone';
  }

  function invStatus(i) {
    if (i.paidAt) return 'Opłacona';
    return i.due < iso(new Date()) ? 'Po terminie' : 'Oczekuje';
  }

  function badgeHtml(text) {
    var cls = text === 'Opłacone' || text === 'Opłacona' ? 'b-paid' : (text === 'Do zafakturowania' || text === 'Po terminie' ? 'b-todo' : 'b-wait');
    return '<span class="badge ' + cls + '"><span class="badge-dot"></span>' + esc(text) + '</span>';
  }

function navigate(id, filterVal, fromHistory) {
  if (!fromHistory && state.view !== id) {
    history.pushState({ view: id, filterVal: filterVal || null }, '', '#' + id);
  }
  state.view = id;
  document.querySelectorAll('.view').forEach(function(v) { v.classList.toggle('active', v.id === 'view-' + id); });
  document.querySelectorAll('.nav-btn').forEach(function(b) { b.classList.toggle('active', b.getAttribute('data-id') === id); });
  if (id === 'case') {
    var ofEl = document.getElementById('orderFilter');
    var osEl = document.getElementById('orderSearch');
    if (ofEl) ofEl.value = filterVal || 'Wszystkie';
    if (osEl && !filterVal) osEl.value = '';
  }
  if (id === 'file') {
    var infEl = document.getElementById('invFilter');
    if (infEl) infEl.value = filterVal || 'Wszystkie';
  }
  renderAll();
  window.scrollTo(0, 0);
}


  function showClientOrders(clientName) {
    document.getElementById('clientDlg').close();
    navigate('case', 'Wszystkie');
    var search = document.getElementById('orderSearch');
    if (search) search.value = clientName || '';
    renderAll();
  }

  function renderNav() {
    setHtml('sideNav', NAV.map(function(n) {
      return '<button class="nav-btn' + (state.view === n.id ? ' active' : '') + '" data-id="' + n.id + '" onclick="navigate(\'' + n.id + '\')">' +
        '<span>' + n.ico + '</span><span>' + n.label + '</span></button>';
    }).join(''));
    setHtml('mobNav', NAV.map(function(n) {
      return '<button class="nav-btn' + (state.view === n.id ? ' active' : '') + '" data-id="' + n.id + '" onclick="navigate(\'' + n.id + '\')">' +
        '<span style="font-size:16px;">' + n.ico + '</span><span>' + n.short + '</span></button>';
    }).join(''));
  }

  function applyData(jsonStr) {
    var d = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    state.orders = d.orders || [];
    state.clients = d.clients || [];
    state.invoices = d.invoices || [];
    renderAll();
  }
