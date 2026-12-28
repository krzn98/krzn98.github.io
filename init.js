document.addEventListener('DOMContentLoaded', function() {
  // Ustawienie początkowego stanu historii
  history.replaceState({ view: 'home', filterVal: null }, '', '#home');

  // Obsługa gestu / przycisku Wstecz na telefonie
  window.addEventListener('popstate', function(e) {
    // 1. Jeśli jakieś okienko (dialog) jest otwarte — najpierw je zamknij
    var openDlg = document.querySelector('dialog[open]');
    if (openDlg) {
      openDlg.close();
      return;
    }
    // 2. W przeciwnym razie cofnij do poprzedniej zakładki
    var s = e.state;
    if (s && s.view) {
      navigate(s.view, s.filterVal, true);
    } else if (state.view !== 'home') {
      navigate('home', null, true);
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function() {});
  }

  renderNav();
  setText('todayLabel', window.innerWidth < 640
    ? new Date().toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })
    : new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

  var heroBtn = document.getElementById('heroAddBtn');
  if (heroBtn) heroBtn.onclick = function() { openOrderModal(); };

  var settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) settingsBtn.onclick = openSettingsModal;

  var themeBtn = document.getElementById('themeBtn');
  var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(theme) {
    var isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    if (themeBtn) {
      themeBtn.setAttribute('aria-checked', String(isDark));
      themeBtn.title = isDark ? 'Przełącz na tryb jasny' : 'Przełącz na tryb ciemny';
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#181620' : '#6339a9');
  }

  // Start i live-nasłuchiwanie zmian w systemie
  if (mqDark) {
    applyTheme(mqDark.matches ? 'dark' : 'light');
    mqDark.addEventListener('change', function(e) {
      applyTheme(e.matches ? 'dark' : 'light');
    });
  }

  // Ręczne kliknięcie przełącznika działa tymczasowo (do odświeżenia / kolejnej zmiany w systemie)
  if (themeBtn) {
    themeBtn.onclick = function() {
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      applyTheme(isDark ? 'light' : 'dark');
    };
  }


  var settingsForm = document.getElementById('settingsForm');
  if (settingsForm) {
    settingsForm.onsubmit = function(e) {
      e.preventDefault();
      saveApiConfig(settingsForm.apiUrl.value, settingsForm.apiToken.value);
      document.getElementById('settingsDlg').close();
      toast('Zapisano połączenie — pobieranie danych…');
      apiCall('getDashboardData')
        .then(function(data) {
          applyData(data);
          toast('Połączono z arkuszem');
        })
        .catch(function(err) {
          toast('Błąd połączenia: ' + err.message);
        });
    };
  }

  ['orderSearch', 'invSearch', 'clientSearch'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.oninput = renderAll;
  });
  ['orderFilter', 'invFilter'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.onchange = renderAll;
  });

  var orderForm = document.getElementById('orderForm');
  if (orderForm) {
    orderForm.value.oninput = updateOrderTotalPreview;
    orderForm.travelCost.oninput = updateOrderTotalPreview;

    // Auto-uzupełnianie domyślnej dniówki i dojazdu po wybraniu kontrahenta
    function applyClientDefaults() {
      if (state.editOrderRow) return; // nie nadpisuj przy edycji istniejącego zlecenia
      var name = (orderForm.clientName.value || '').trim().toLowerCase();
      var c = state.clients.find(function(x) {
        return (x.name || '').trim().toLowerCase() === name;
      });
      if (c) {
        if (c.rate !== undefined && c.rate !== '') orderForm.value.value = c.rate;
        if (c.travelCost !== undefined && c.travelCost !== '') orderForm.travelCost.value = c.travelCost;
        updateOrderTotalPreview();
      }
    }
    orderForm.clientName.addEventListener('change', applyClientDefaults);
    orderForm.clientName.addEventListener('input', applyClientDefaults);
  }

  bindSort('orders', 'orderSort', 'orderSortDir', ['name', 'clientName', 'status']);
  bindSort('invoices', 'invSort', 'invSortDir', ['number', 'due', 'status']);
  bindSort('clients', 'clientSort', 'clientSortDir', ['name']);

  function submitOrderForm(openInvoiceAfter) {
    var f = document.getElementById('orderForm');
    if (!f.reportValidity()) return;
    var saveBtn = document.getElementById('orderSaveBtn');
    var addInvBtn = document.getElementById('orderAddInvBtn');
    saveBtn.disabled = true;
    addInvBtn.disabled = true;
    saveBtn.textContent = 'Zapisywanie…';

    apiCall('saveOrder', {
      rowNumber: state.editOrderRow,
      name: f.name.value,
      clientName: f.clientName.value,
      date: f.date.value,
      value: f.value.value,
      travelCost: f.travelCost.value,
      unit: f.unit.value,
      billingType: f.billingType.value,
      notes: f.notes.value
    })
      .then(function(parsed) {
        saveBtn.disabled = false;
        addInvBtn.disabled = false;
        saveBtn.textContent = 'Zapisz';
        document.getElementById('orderDlg').close();
        applyData(parsed);
        if (openInvoiceAfter && parsed.savedRow) {
          toast('Zapisano zlecenie — dodaj fakturę');
          openInvoiceModal(null, parsed.savedRow);
        } else {
          toast('Zapisano zlecenie');
        }
      })
      .catch(function(err) {
        saveBtn.disabled = false;
        addInvBtn.disabled = false;
        saveBtn.textContent = 'Zapisz';
        toast('Błąd zapisu: ' + err.message);
      });
  }

  orderForm.onsubmit = function(e) {
    e.preventDefault();
    submitOrderForm(false);
  };
  document.getElementById('orderAddInvBtn').onclick = function() {
    submitOrderForm(true);
  };
  document.getElementById('orderDupBtn').onclick = function() {
    var f = document.getElementById('orderForm');
    state.editOrderRow = null;
    setText('orderDlgTitle', 'Duplikuj zlecenie (nowe)');
    f.date.value = iso(new Date());
    document.getElementById('orderDelBtn').style.display = 'none';
    document.getElementById('orderDupBtn').style.display = 'none';
    setHtml('orderAutoStatus', badgeHtml('Do zafakturowania'));
    setHtml('orderLinkedInvoices', '<div style="font-size:12px;color:var(--muted);">Zapisujesz kopię jako nowe zlecenie — faktura nie jest kopiowana.</div>');
    toast('Utworzono kopię — sprawdź datę i zapisz');
  };
  document.getElementById('orderDelBtn').onclick = function() {
    if (!state.editOrderRow || !confirm('Usunąć to zlecenie?')) return;
    document.getElementById('orderDlg').close();
    apiCall('deleteOrder', { rowNumber: state.editOrderRow })
      .then(function(r) { applyData(r); toast('Usunięto zlecenie'); })
      .catch(function(err) { toast('Błąd: ' + err.message); });
  };

  document.getElementById('invForm').onsubmit = function(e) {
    e.preventDefault();
    var f = e.target;
    var fileInput = document.getElementById('invPdfInput');
    var file = fileInput.files && fileInput.files[0];
    var saveBtn = document.getElementById('invSaveBtn');

    function sendPayload(pdfFile) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Zapisywanie…';
      var payload = {
        rowNumber: state.editInvRow,
        number: f.number.value,
        order: f.order.value,
        value: f.value.value,
        issued: f.issued.value,
        due: f.due.value,
        paidAt: f.paidAt.value,
        removePdf: document.getElementById('invPdfRemove').checked,
        pdfFile: pdfFile || null
      };
      apiCall('saveInvoice', payload)
        .then(function(r) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Zapisz';
          document.getElementById('invDlg').close();
          applyData(r);
          toast(pdfFile ? 'Zapisano fakturę i plik PDF' : 'Zapisano fakturę');
        })
        .catch(function(err) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Zapisz';
          toast('Błąd zapisu: ' + err.message);
        });
    }

    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        toast('Plik PDF jest za duży (max 8 MB)');
        return;
      }
      var reader = new FileReader();
      reader.onload = function(ev) {
        var base64 = String(ev.target.result || '').split(',')[1];
        sendPayload({ base64: base64, mimeType: file.type || 'application/pdf', name: file.name });
      };
      reader.readAsDataURL(file);
    } else {
      sendPayload(null);
    }
  };
  document.getElementById('invDelBtn').onclick = function() {
    if (!state.editInvRow || !confirm('Usunąć tę fakturę?')) return;
    document.getElementById('invDlg').close();
    apiCall('deleteInvoice', { rowNumber: state.editInvRow })
      .then(function(r) { applyData(r); toast('Usunięto fakturę'); })
      .catch(function(err) { toast('Błąd: ' + err.message); });
  };

  document.getElementById('clientForm').onsubmit = function(e) {
    e.preventDefault();
    var f = e.target;
    document.getElementById('clientDlg').close();
    apiCall('saveClient', {
      rowNumber: state.editClientRow, name: f.name.value, officialName: f.officialName.value,
      nip: f.nip.value, rate: f.rate.value, travelCost: f.travelCost.value,
      email: f.email.value, phone: f.phone.value, address: f.address.value
    })
      .then(function(r) { applyData(r); toast('Zapisano kontrahenta'); })
      .catch(function(err) { toast('Błąd: ' + err.message); });
  };

  document.getElementById('clientDelBtn').onclick = function() {
    if (!state.editClientRow || !confirm('Usunąć tego kontrahenta? (Istniejące zlecenia i faktury zostaną w arkuszu.)')) return;
    document.getElementById('clientDlg').close();
    apiCall('deleteClient', { rowNumber: state.editClientRow })
      .then(function(r) { applyData(r); toast('Usunięto kontrahenta'); })
      .catch(function(err) { toast('Błąd: ' + err.message); });
  };

  // Natychmiastowe wyświetlenie danych z pamięci telefonu (cache)
  var cached = loadCachedData();
  if (cached) applyData(cached);

  // Pobranie świeżych danych z arkusza
  var cfg = getApiConfig();
  if (cfg.url && cfg.token) {
    apiCall('getDashboardData')
      .then(applyData)
      .catch(function(err) {
        toast('Błąd synchronizacji: ' + err.message);
      });
  } else {
    openSettingsModal();
  }
});
