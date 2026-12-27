function renderAll() {
    syncSortControls();
    var unpaid = state.invoices.filter(function(i) { return !i.paidAt; });
    var overdue = unpaid.filter(function(i) { return i.due < iso(new Date()); }).length;
    var unbilled = state.orders.filter(function(o) { return orderStatus(o) === 'Do zafakturowania'; }).length;
    var toReceive = unpaid.reduce(function(s, i) { return s + (Number(i.value) || 0); }, 0);

    setHtml('kpiGrid', [
      { lbl: 'Do zafakturowania', val: unbilled, hint: 'Zlecenia bez faktury', bg: '#eee7fc', fg: '#6542a3', go: "navigate('case','Do zafakturowania')" },
      { lbl: 'Faktury do opłacenia', val: unpaid.length, hint: overdue + ' po terminie', bg: '#f9e8dd', fg: '#8d4c30', go: "navigate('file','Nieopłacone')" },
      { lbl: 'Do otrzymania', val: money(toReceive), hint: 'Suma nieopłaconych FV', bg: '#e4edfc', fg: '#34588e', go: "navigate('file','Nieopłacone')" },
      { lbl: 'Kontrahenci', val: state.clients.length, hint: 'W bazie kontaktów', bg: '#e1f1e8', fg: '#35654e', go: "navigate('users')" }
    ].map(function(m) {
      return '<button class="panel kpi" onclick="' + m.go + '">' +
        '<span class="kpi-ico" style="background:' + m.bg + ';color:' + m.fg + ';">✦</span>' +
        '<span class="kpi-lbl">' + m.lbl + '</span>' +
        '<span class="kpi-val">' + m.val + '</span>' +
        '<span class="kpi-hint">' + m.hint + '</span></button>';
    }).join(''));

    var recent = state.orders.slice().sort(function(a, b) { return b.date.localeCompare(a.date); }).slice(0, 5);
    setHtml('homeOrders', renderOrdersHtml(recent));

    setHtml('homeDeadlines', unpaid.slice(0, 4).map(function(i) {
      return '<button class="row-btn" style="grid-template-columns:1fr auto;border-radius:10px;padding:12px 4px;" onclick="openInvoiceModal(' + i.rowNumber + ')">' +
        '<div><strong>' + esc(i.number) + '</strong><div style="font-size:12px;color:var(--muted);">Termin: ' + esc(i.due) + '</div></div>' +
        '<div style="text-align:right;"><strong>' + money(i.value) + '</strong><div>' + badgeHtml(invStatus(i)) + '</div></div></button>';
    }).join('') || '<p style="font-size:13px;color:var(--muted);padding:8px 4px 16px;">Brak faktur do opłacenia.</p>');

    var oq = (document.getElementById('orderSearch') ? document.getElementById('orderSearch').value : '').toLowerCase();
    var of = document.getElementById('orderFilter') ? document.getElementById('orderFilter').value : 'Wszystkie';
    var fOrders = sortOrdersList(state.orders.filter(function(o) {
      var st = orderStatus(o);
      return (of === 'Wszystkie' || st === of) && ((o.name + ' ' + o.clientName).toLowerCase().indexOf(oq) >= 0);
    }));
    setHtml('ordersList', renderOrdersHtml(fOrders));

    var iq = (document.getElementById('invSearch') ? document.getElementById('invSearch').value : '').toLowerCase();
    var inf = document.getElementById('invFilter') ? document.getElementById('invFilter').value : 'Wszystkie';
    var fInv = sortInvoicesList(state.invoices.filter(function(i) {
      var st = invStatus(i);
      return (inf === 'Wszystkie' || st === inf || (inf === 'Nieopłacone' && !i.paidAt)) && i.number.toLowerCase().indexOf(iq) >= 0;
    }));
    setText('fileSub', 'Do otrzymania: ' + money(toReceive));
    setHtml('invoicesList', fInv.map(function(i) {
      var pdfBtn = i.pdfUrl
        ? '<a href="' + esc(i.pdfUrl) + '" target="_blank" rel="noopener" class="btn-subtle" style="text-decoration:none;" title="Otwórz PDF">PDF ↗</a>'
        : '';
      return '<div class="row-btn" style="grid-template-columns:1fr auto auto auto;align-items:center;">' +
        '<div onclick="openInvoiceModal(' + i.rowNumber + ')"><strong>' + esc(i.number) + '</strong><div style="font-size:12px;color:var(--muted);">Termin: ' + esc(i.due) + '</div></div>' +
        '<div style="text-align:right;"><strong>' + money(i.value) + '</strong><div>' + badgeHtml(invStatus(i)) + '</div></div>' +
        pdfBtn +
        '<button class="btn-subtle" onclick="togglePaid(' + i.rowNumber + ',\'' + (i.paidAt ? '' : iso(new Date())) + '\')">' + (i.paidAt ? 'Cofnij' : 'Opłacona') + '</button></div>';
    }).join('') || '<p style="padding:18px;font-size:13px;color:var(--muted);">Brak faktur.</p>');

    setHtml('clientDatalist', state.clients.map(function(c) { return '<option value="' + esc(c.name) + '">'; }).join(''));
    var cq = (document.getElementById('clientSearch') ? document.getElementById('clientSearch').value : '').toLowerCase();
    var enrichedClients = state.clients.filter(function(c) {
      return (c.name + ' ' + (c.officialName || '') + ' ' + c.nip + ' ' + c.email).toLowerCase().indexOf(cq) >= 0;
    }).map(function(c) {
      var cOrders = state.orders.filter(function(o) { return o.clientName.toLowerCase() === c.name.toLowerCase(); });
      var rev = cOrders.reduce(function(s, o) { return s + (Number(o.value) || 0); }, 0);
      var last = cOrders.reduce(function(m, o) { return o.date > m ? o.date : m; }, '');
      return Object.assign({}, c, { _cnt: cOrders.length, _rev: rev, _last: last });
    });

    setHtml('clientsList', sortClientsList(enrichedClients).map(function(c) {
      var ordersBtn = c._cnt > 0
        ? '<button type="button" class="btn-subtle" onclick="event.stopPropagation();showClientOrders(\'' + esc(c.name).replace(/'/g, "\\'") + '\')">Zlecenia (' + c._cnt + ') →</button>'
        : '<span style="font-size:12px;color:var(--muted);">0 zleceń</span>';
      return '<div class="row-btn" style="grid-template-columns:1fr auto auto;align-items:center;" onclick="openClientModal(' + c.rowNumber + ')">' +
        '<div><strong>' + esc(c.name) + '</strong><div style="font-size:12px;color:var(--muted);">' + esc([c.officialName, c.nip && 'NIP ' + c.nip, c.email, c.rate && c.rate + ' zł', c._rev > 0 && 'Obrót: ' + money(c._rev)].filter(Boolean).join(' · ') || 'Brak dodatkowych danych') + '</div></div>' +
        ordersBtn + '<span>›</span></div>';
    }).join('') || '<p style="padding:18px;font-size:13px;color:var(--muted);">Brak kontrahentów.</p>');

    renderCalendar();
    renderStats();
  }

  function renderOrdersHtml(list) {
    return list.map(function(o) {
      var sub = esc(o.date) + (o.travelCost ? ' · w tym dojazd ' + money(o.travelCost) : '');
      return '<button class="row-btn" onclick="openOrderModal(' + o.rowNumber + ')">' +
        '<div><strong>' + esc(o.name) + '</strong><div style="font-size:12px;color:var(--muted);">' + sub + '</div></div>' +
        '<div style="color:var(--muted);">' + esc(o.clientName) + '</div>' +
        '<div>' + badgeHtml(orderStatus(o)) + '</div>' +
        '<div style="text-align:right;font-weight:700;">' + money(o.value) + '</div></button>';
    }).join('') || '<p style="padding:18px;font-size:13px;color:var(--muted);">Brak zleceń.</p>';
  }

  function renderCalendar() {
    var d = state.calDate, y = d.getFullYear(), m = d.getMonth();
    setText('calMonthTitle', d.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' }));
    var first = new Date(y, m, 1), start = new Date(y, m, 1 - ((first.getDay() + 6) % 7));
    var html = '';
    for (var i = 0; i < 42; i++) {
      var cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var k = iso(cur);
      var dots = state.orders.filter(function(o) { return o.date === k; }).slice(0, 3).map(function(o) {
        var st = orderStatus(o);
        return '<span class="dot" style="background:' + (st === 'Opłacone' ? 'var(--paid-dot)' : st === 'Do zafakturowania' ? 'var(--todo-dot)' : 'var(--wait-dot)') + ';"></span>';
      }).join('');
      html += '<button class="cal-day' + (cur.getMonth() !== m ? ' other' : '') + (k === iso(new Date()) ? ' today' : '') + (k === state.calSelected ? ' sel' : '') + '" onclick="state.calSelected=\'' + k + '\';renderCalendar()">' +
        '<span class="cal-num">' + cur.getDate() + '</span><span class="dots">' + dots + '</span></button>';
    }
    setHtml('calGrid', html);
    setText('calSelTitle', state.calSelected);
    var dayOrders = state.orders.filter(function(o) { return o.date === state.calSelected; });
    setHtml('calAgenda', renderOrdersHtml(dayOrders));
  }

  function moveCal(dir) {
    state.calDate = new Date(state.calDate.getFullYear(), state.calDate.getMonth() + dir, 1);
    renderCalendar();
  }

  function renderStats() {
    var today = new Date();
    var since = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
    var end = iso(today);
    var ord = state.orders.filter(function(o) { return o.date >= since && o.date <= end; });
    var iss = state.invoices.filter(function(i) { return i.issued >= since && i.issued <= end; });
    var rec = state.invoices.filter(function(i) { return i.paidAt && i.paidAt >= since && i.paidAt <= end; });

    setText('statsPeriod', shortDate(since) + ' – ' + shortDate(end) + ' ' + today.getFullYear() + ' · ostatnie 30 dni, łącznie z dziś');

    setHtml('statsKpi',
      '<div class="panel kpi"><span class="kpi-lbl">Zlecenia (30 dni)</span><span class="kpi-val">' + ord.length + '</span><span class="kpi-hint">Według daty zlecenia</span></div>' +
      '<div class="panel kpi"><span class="kpi-lbl">Wystawione FV (30 dni)</span><span class="kpi-val">' + money(iss.reduce(function(s, i) { return s + (Number(i.value) || 0); }, 0)) + '</span><span class="kpi-hint">Liczba faktur: ' + iss.length + '</span></div>' +
      '<div class="panel kpi"><span class="kpi-lbl">Wpłaty (30 dni)</span><span class="kpi-val">' + money(rec.reduce(function(s, i) { return s + (Number(i.value) || 0); }, 0)) + '</span><span class="kpi-hint">Liczba wpłat: ' + rec.length + '</span></div>');

    var buckets = [];
    var maxVal = 1;
    for (var b = 0; b < 5; b++) {
      var from = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29 + b * 6));
      var to = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 24 + b * 6));
      var billed = iss.filter(function(i) { return i.issued >= from && i.issued <= to; }).reduce(function(s, i) { return s + (Number(i.value) || 0); }, 0);
      var paid = rec.filter(function(i) { return i.paidAt && i.paidAt >= from && i.paidAt <= to; }).reduce(function(s, i) { return s + (Number(i.value) || 0); }, 0);
      if (billed > maxVal) maxVal = billed;
      if (paid > maxVal) maxVal = paid;
      buckets.push({ label: shortDate(from) + ' – ' + shortDate(to), billed: billed, paid: paid });
    }

    setHtml('statsChart', buckets.map(function(bk) {
      var bw = Math.round((bk.billed / maxVal) * 100);
      var pw = Math.round((bk.paid / maxVal) * 100);
      return '<div style="display:grid;grid-template-columns:125px minmax(0,1fr);gap:12px;align-items:center;border-top:1px solid var(--border-soft);padding:10px 0;">' +
        '<strong style="font-size:13px;">' + esc(bk.label) + '</strong>' +
        '<div style="display:grid;gap:6px;">' +
          '<div style="display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:10px;align-items:center;">' +
            '<div style="height:8px;border-radius:999px;background:var(--bar-track);overflow:hidden;"><div style="height:100%;border-radius:999px;background:#764bb0;width:' + bw + '%;"></div></div>' +
            '<span style="text-align:right;font-size:13px;font-variant-numeric:tabular-nums;">' + money(bk.billed) + '</span>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:10px;align-items:center;">' +
            '<div style="height:8px;border-radius:999px;background:var(--bar-track);overflow:hidden;"><div style="height:100%;border-radius:999px;background:#34815a;width:' + pw + '%;"></div></div>' +
            '<span style="text-align:right;font-size:13px;font-variant-numeric:tabular-nums;">' + money(bk.paid) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join(''));

    setHtml('statsStatuses', ['Do zafakturowania', 'Oczekuje na płatność', 'Opłacone'].map(function(st) {
      var count = ord.filter(function(o) { return orderStatus(o) === st; }).length;
      return '<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-soft);padding:12px 0;">' +
        badgeHtml(st) + '<strong style="font-size:14px;font-variant-numeric:tabular-nums;">' + count + '</strong></div>';
    }).join(''));
  }
