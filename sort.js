function cmpStr(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'pl', { numeric: true, sensitivity: 'base' });
  }

  function sortOrdersList(list) {
    var s = state.sorts.orders;
    var mult = s.dir === 'asc' ? 1 : -1;
    var rankMap = { 'Do zafakturowania': 1, 'Oczekuje na płatność': 2, 'Opłacone': 3 };
    return list.slice().sort(function(a, b) {
      if (s.field === 'value') return ((Number(a.value) || 0) - (Number(b.value) || 0)) * mult;
      if (s.field === 'name') return cmpStr(a.name, b.name) * mult;
      if (s.field === 'clientName') return cmpStr(a.clientName, b.clientName) * mult;
      if (s.field === 'status') {
        var rA = rankMap[orderStatus(a)] || 99;
        var rB = rankMap[orderStatus(b)] || 99;
        return (rA - rB) * mult || cmpStr(b.date, a.date);
      }
      return cmpStr(a.date, b.date) * mult;
    });
  }

  function sortInvoicesList(list) {
    var s = state.sorts.invoices;
    var mult = s.dir === 'asc' ? 1 : -1;
    var rankMap = { 'Po terminie': 1, 'Oczekuje': 2, 'Opłacona': 3 };
    return list.slice().sort(function(a, b) {
      if (s.field === 'value') return ((Number(a.value) || 0) - (Number(b.value) || 0)) * mult;
      if (s.field === 'number') return cmpStr(a.number, b.number) * mult;
      if (s.field === 'due') {
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return cmpStr(a.due, b.due) * mult;
      }
      if (s.field === 'status') {
        var rA = rankMap[invStatus(a)] || 99;
        var rB = rankMap[invStatus(b)] || 99;
        return (rA - rB) * mult || cmpStr(a.due, b.due);
      }
      return cmpStr(a.issued, b.issued) * mult;
    });
  }

  function sortClientsList(list) {
    var s = state.sorts.clients;
    var mult = s.dir === 'asc' ? 1 : -1;
    return list.slice().sort(function(a, b) {
      if (s.field === 'totalRevenue') return (a._rev - b._rev) * mult;
      if (s.field === 'orderCount') return (a._cnt - b._cnt) * mult;
      if (s.field === 'rate') return ((Number(a.rate) || 0) - (Number(b.rate) || 0)) * mult;
      if (s.field === 'lastOrder') {
        if (!a._last && !b._last) return 0;
        if (!a._last) return 1;
        if (!b._last) return -1;
        return cmpStr(a._last, b._last) * mult;
      }
      return cmpStr(a.name, b.name) * mult;
    });
  }

  function syncSortControls() {
    var map = [
      { key: 'orders', sel: 'orderSort', btn: 'orderSortDir' },
      { key: 'invoices', sel: 'invSort', btn: 'invSortDir' },
      { key: 'clients', sel: 'clientSort', btn: 'clientSortDir' }
    ];
    map.forEach(function(m) {
      var sel = document.getElementById(m.sel);
      var btn = document.getElementById(m.btn);
      if (!sel || !btn) return;
      sel.value = state.sorts[m.key].field;
      btn.textContent = state.sorts[m.key].dir === 'asc' ? '↑' : '↓';
      btn.title = state.sorts[m.key].dir === 'asc' ? 'Rosnąco' : 'Malejąco';
    });
  }

  function bindSort(key, selId, btnId, ascFields) {
    var sel = document.getElementById(selId);
    var btn = document.getElementById(btnId);
    if (!sel || !btn) return;
    sel.onchange = function() {
      state.sorts[key].field = sel.value;
      state.sorts[key].dir = ascFields.indexOf(sel.value) >= 0 ? 'asc' : 'desc';
      saveSort(key, state.sorts[key]);
      renderAll();
    };
    btn.onclick = function() {
      state.sorts[key].dir = state.sorts[key].dir === 'asc' ? 'desc' : 'asc';
      saveSort(key, state.sorts[key]);
      renderAll();
    };
  }
