function updateOrderTotalPreview() {
    var f = document.getElementById('orderForm');
    var el = document.getElementById('orderTotalPreview');
    if (!f || !el) return;
    var base = Number(f.value.value) || 0;
    var travel = Number(f.travelCost.value) || 0;
    el.textContent = money(base + travel);
  }

  function openOrderModal(rowNum, presetDate) {
    var f = document.getElementById('orderForm');
    state.editOrderRow = rowNum || null;
    var o = rowNum ? state.orders.find(function(x) { return x.rowNumber === rowNum; }) : null;
    setText('orderDlgTitle', o ? 'Edytuj zlecenie' : 'Nowe zlecenie');
    f.name.value = o ? o.name : '';
    f.clientName.value = o ? o.clientName : '';
    f.date.value = o ? o.date : (presetDate || iso(new Date()));
    var baseVal = o ? ((Number(o.qty) || 1) * (Number(o.rate) || 0)) : '';
    f.value.value = o ? (baseVal || o.value) : '';
    f.travelCost.value = o && o.travelCost ? o.travelCost : '';
    updateOrderTotalPreview();
    f.unit.value = o ? o.unit : 'dniówka';
    f.billingType.value = o ? o.billingType : 'Faktura';
    f.notes.value = o ? (o.notes || '') : '';
    document.getElementById('orderDelBtn').style.display = o ? 'inline-flex' : 'none';
    document.getElementById('orderDupBtn').style.display = o ? 'inline-flex' : 'none';

    setHtml('orderAutoStatus', badgeHtml(o ? orderStatus(o) : 'Do zafakturowania'));

    if (o) {
      var linked = state.invoices.filter(function(inv) { return String(inv.order) === String(o.rowNumber); });
      setHtml('orderLinkedInvoices', linked.map(function(inv) {
        var pdf = inv.pdfUrl
          ? '<a href="' + esc(inv.pdfUrl) + '" target="_blank" rel="noopener" style="color:var(--primary);font-weight:700;text-decoration:none;margin-right:8px;" onclick="event.stopPropagation()">PDF ↗</a>'
          : '';
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #ebe4f4;border-radius:10px;padding:8px 10px;font-size:13px;cursor:pointer;" onclick="openLinkedInvoice(' + inv.rowNumber + ')">' +
          '<div><strong>' + esc(inv.number) + '</strong><div style="font-size:12px;color:var(--muted);">' + money(inv.value) + ' · ' + esc(invStatus(inv)) + '</div></div>' +
          '<div style="display:flex;align-items:center;">' + pdf + '<span>›</span></div></div>';
      }).join('') || '<div style="font-size:12px;color:var(--muted);">Brak powiązanej faktury.</div>');
    } else {
      setHtml('orderLinkedInvoices', '<div style="font-size:12px;color:var(--muted);">Kliknij poniżej, aby zapisać zlecenie i od razu wystawić do niego fakturę.</div>');
    }
    history.pushState({ modal: true }, '');
    document.getElementById('orderDlg').showModal();
  }

  function openInvoiceModal(rowNum, presetOrderRow) {
    var f = document.getElementById('invForm');
    state.editInvRow = rowNum || null;
    var i = rowNum ? state.invoices.find(function(x) { return x.rowNumber === rowNum; }) : null;
    setHtml('invOrderSel', state.orders.map(function(o) {
      return '<option value="' + o.rowNumber + '">' + esc(o.name) + ' (' + esc(o.clientName) + ')</option>';
    }).join(''));
    setText('invDlgTitle', i ? 'Edytuj fakturę' : 'Dodaj fakturę');
    f.number.value = i ? i.number : '';
    if (i) {
      f.order.value = i.order;
      f.value.value = i.value;
    } else if (presetOrderRow) {
      f.order.value = String(presetOrderRow);
      var ord = state.orders.find(function(o) { return String(o.rowNumber) === String(presetOrderRow); });
      f.value.value = ord ? ord.value : '';
    } else {
      f.value.value = '';
    }
    f.issued.value = i ? i.issued : iso(new Date());
    f.due.value = i ? i.due : iso(new Date(Date.now() + 14 * 86400000));
    f.paidAt.value = i ? i.paidAt : '';
    document.getElementById('invDelBtn').style.display = i ? 'inline-flex' : 'none';

    document.getElementById('invPdfInput').value = '';
    document.getElementById('invPdfRemove').checked = false;
    var existingBox = document.getElementById('invPdfExisting');
    if (i && i.pdfUrl) {
      existingBox.style.display = 'flex';
      document.getElementById('invPdfLink').href = i.pdfUrl;
    } else {
      existingBox.style.display = 'none';
      document.getElementById('invPdfLink').href = '#';
    }
    history.pushState({ modal: true }, '');
    document.getElementById('invDlg').showModal();
  }

  function openLinkedInvoice(invRow) {
    document.getElementById('orderDlg').close();
    openInvoiceModal(invRow);
  }

  function openClientModal(rowNum) {
    var f = document.getElementById('clientForm');
    state.editClientRow = rowNum || null;
    var c = rowNum ? state.clients.find(function(x) { return x.rowNumber === rowNum; }) : null;
    setText('clientDlgTitle', c ? 'Edytuj kontrahenta' : 'Dodaj kontrahenta');
    f.name.value = c ? c.name : '';
    f.officialName.value = c ? (c.officialName || '') : '';
    f.nip.value = c ? c.nip : '';
    f.rate.value = c ? c.rate : '';
    f.travelCost.value = c && c.travelCost ? c.travelCost : '';
    f.email.value = c ? c.email : '';
    f.phone.value = c ? c.phone : '';
    f.address.value = c ? c.address : '';
    document.getElementById('clientDelBtn').style.display = c ? 'inline-flex' : 'none';

    var box = document.getElementById('clientOrdersBox');
    if (c) {
      var cOrders = state.orders.filter(function(o) { return o.clientName.toLowerCase() === c.name.toLowerCase(); });
      var cSum = cOrders.reduce(function(s, o) { return s + (Number(o.value) || 0); }, 0);
      setText('clientOrdersCount', 'Zleceń: ' + cOrders.length);
      setText('clientOrdersSum', 'Łącznie: ' + money(cSum));
      document.getElementById('clientShowOrdersBtn').onclick = function() { showClientOrders(c.name); };
      box.style.display = 'flex';
    } else {
      box.style.display = 'none';
    }
    history.pushState({ modal: true }, '');
    document.getElementById('clientDlg').showModal();
  }

  function togglePaid(row, dt) {
    apiCall('toggleInvoicePaid', { rowNumber: row, paidDateIso: dt })
      .then(function(r) {
        applyData(r);
        toast(dt ? 'Oznaczono jako opłaconą' : 'Cofnięto płatność');
      })
      .catch(function(err) {
        toast('Błąd: ' + err.message);
      });
  }
