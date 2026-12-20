(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, main = $('#main');
  const escH = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hasRepo = names => names.every(f => typeof window[f] === 'function');
  const anchored = CSS.supports('anchor-name: --a');

  const edge = () => root.toggleAttribute('data-scrolled', scrollY > 2);
  addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge); edge();

  const VT = window.verdictThumb;
  const segSync = (seg, instant, on) => { if (seg) VT.sync(seg, instant === true ? { instant } : instant || {}, on); };
  const segAll = instant => $$('.seg, .tb-tabs').forEach(s => segSync(s, instant));
  const NAV_KEY = 'verdict-nav', navSeg = () => $$('.nav-tabs, .tb-tabs').find(s => s.offsetWidth);
  delete root.dataset.navFrom;
  segAll({ soft: true });
  document.fonts.ready.then(() => segAll({ soft: true }));
  let navStart = null;
  document.addEventListener('click', e => {
    const a = e.target.closest('.nav-tabs > a[href], .tb-tabs > a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    const th = a.parentElement.querySelector(':scope > .seg-thumb');
    navStart = th && VT.pos(th) && { ...VT.pos(th), t: Date.now() }; segSync(a.parentElement, false, a);
    if (navStart) try { sessionStorage.setItem(NAV_KEY, JSON.stringify({ ...navStart, vw: innerWidth })); } catch {}
  });
  addEventListener('pagehide', () => {
    const th = navSeg()?.querySelector(':scope > .seg-thumb'); if (navStart || !th || !VT.pos(th)) return;
    try { sessionStorage.setItem(NAV_KEY, JSON.stringify({ ...VT.pos(th), t: Date.now(), rest: 1, vw: innerWidth })); } catch {}
  });
  addEventListener('pageshow', e => { if (e.persisted) { navStart = null; try { sessionStorage.removeItem(NAV_KEY); } catch {} segAll(true); } });
  document.addEventListener('touchstart', () => {}, { passive: true });
  addEventListener('resize', () => segAll(true));

  function setFilter(f, push) {
    if (!main) return;
    if (f === 'all') delete main.dataset.filterOn; else main.dataset.filterOn = f;
    $$('.seg [data-filter]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.filter === f)));
    segAll();
    if (push) { const u = new URL(location.href); if (f === 'all') u.searchParams.delete('show'); else u.searchParams.set('show', f); history.replaceState(null, '', u); }
  }
  const show = new URL(location.href).searchParams.get('show');
  if (show && $('[data-filter]') && ['active', 'pending', 'finished'].includes(show)) setFilter(show);
  document.addEventListener('click', e => {
    const b = e.target.closest('.seg > button'); if (!b || b.hasAttribute('popovertarget')) return;
    const seg = b.parentElement, attr = b.hasAttribute('aria-selected') ? 'aria-selected' : 'aria-pressed';
    seg.querySelectorAll(':scope > button').forEach(x => x.setAttribute(attr, String(x === b)));
    segSync(seg);
    if (b.dataset.filter) setFilter(b.dataset.filter, true);
    if (b.getAttribute('role') === 'tab') $$('[role="tabpanel"]', seg.closest('section')).forEach(p => { p.hidden = p.id !== b.getAttribute('aria-controls'); });
  });

  document.addEventListener('verdict:pause', e => root.classList.toggle('live-paused', e.detail.paused));
  const liveSrc = $('#live-status');
  const mirror = () => $$('[data-live-mirror]').forEach(m => { m.textContent = liveSrc.textContent; m.closest('.live-state').title = liveSrc.title || ''; });
  if (liveSrc) { new MutationObserver(mirror).observe(liveSrc, { childList: true, characterData: true, subtree: true, attributes: true }); mirror(); }

  const sInput = $('#bar-search'), pop = $('#search-pop'), sForm = sInput?.closest('form');
  if (sForm) sForm.addEventListener('click', e => { if (e.target === sForm || e.target.closest('svg')) sInput.focus(); });
  function applySearch() {
    const list = $('[data-tests]'); if (!list || !sInput) return { q: '', rows: [] };
    const q = sInput.value.trim().toLowerCase(), rows = $$('.trow', list);
    rows.forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
    $$('.tgroup', list).forEach(g => { g.hidden = !!q && !g.querySelector('.trow:not([hidden])'); });
    $$('.tsub', list).forEach(t => { let n = t.nextElementSibling, any = false; while (n && !n.matches('.tsub')) { if (!n.hidden) any = true; n = n.nextElementSibling; } t.hidden = !!q && !any; });
    return { q, rows };
  }
  document.addEventListener('verdict:updated', applySearch);
  if (sInput && pop) {
    const popOpen = () => pop.matches(':popover-open');
    const mark = (text, q) => { const i = text.toLowerCase().indexOf(q); return i < 0 ? escH(text) : escH(text.slice(0, i)) + '<mark>' + escH(text.slice(i, i + q.length)) + '</mark>' + escH(text.slice(i + q.length)); };
    const option = (r, q) => { const a = r.querySelector('.t-name'), meta = [...r.querySelector('.t-meta').children].map(c => c.textContent.trim()).join(' · ');
      return `<a role="option" href="${escH(a.getAttribute('href'))}">${r.querySelector('.st').outerHTML}<span class="pop-name"><span>${mark(a.textContent, q)}</span><small>${escH(meta)}</small></span></a>`; };
    const run = () => {
      const { q, rows } = applySearch();
      const hits = q ? rows.filter(r => r.querySelector('.t-name').textContent.toLowerCase().includes(q)).slice(0, 4) : [];
      if (!hits.length) { if (popOpen()) pop.hidePopover(); return; }
      pop.innerHTML = `<div role="group" aria-labelledby="search-pop-label"><p class="pop-label" id="search-pop-label">Tests</p>` + hits.map(r => option(r, q)).join('') + '</div>';
      if (!popOpen()) pop.showPopover();
    };
    sInput.addEventListener('input', run);
    sInput.addEventListener('keydown', e => { if (e.key === 'Escape') { sInput.value = ''; run(); } if (e.key === 'ArrowDown' && popOpen()) { e.preventDefault(); pop.querySelector('a')?.focus(); } });
    pop.addEventListener('keydown', e => { const items = $$('a', pop), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? sInput : items[i - 1]).focus(); }
      if (e.key === 'Escape') { pop.hidePopover(); sInput.focus(); } });
    document.addEventListener('pointerdown', e => { if (popOpen() && !pop.contains(e.target) && !e.target.closest('.search')) pop.hidePopover(); });
    if (!anchored) pop.addEventListener('toggle', e => { if (e.newState !== 'open') return; const r = sInput.closest('.search').getBoundingClientRect(); pop.style.top = (r.bottom + 8) + 'px'; pop.style.left = r.left + 'px'; });
  }

  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === '/') { const s = $('.search input'); if (s && s.offsetParent && !s.closest('[inert]')) { e.preventDefault(); s.focus(); } }
  });
  const menuItems = m => $$('[role="menuitem"]', m).filter(x => x.offsetParent && x.getAttribute('aria-disabled') !== 'true');
  document.addEventListener('keydown', e => {
    const m = e.target.closest?.('.menu[role="menu"]'); if (!m || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const it = menuItems(m), i = it.indexOf(document.activeElement); if (!it.length) return; e.preventDefault();
    const nx = e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length;
    it[nx].focus();
  });
  const placeMenu = m => {
    const btn = $$(`[popovertarget="${m.id}"]`).find(b => b.offsetParent); if (!btn) return;
    const r = btn.getBoundingClientRect(), fromLeft = btn.matches('.tb-account, .nav-more');
    Object.assign(m.style, { top: (r.bottom + 8) + 'px', bottom: '', left: fromLeft ? r.left + 'px' : '', right: fromLeft ? '' : (innerWidth - r.right) + 'px' });
  };
  document.addEventListener('toggle', e => {
    const m = e.target; if (e.newState !== 'open' || !m.matches?.('.menu')) return;
    if (!anchored && m.id !== 'search-pop') placeMenu(m);
    if (m.matches('[role="menu"]')) requestAnimationFrame(() => { const first = menuItems(m)[0]; if (!first && !m.hasAttribute('tabindex')) m.tabIndex = -1; (first || m).focus({ preventScroll: true }); });
  }, true);

  $$('input[data-timestamp]').forEach(i => {
    const d = new Date(+i.dataset.timestamp * 1000); if (Number.isNaN(d.getTime())) return;
    i.value = d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    i.title = d.toLocaleString();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b || !hasRepo(['copy_text_from_element'])) return;
    window.copy_text_from_element(b.dataset.copy, true); b.dataset.done = ''; setTimeout(() => delete b.dataset.done, 1400);
  });

  if (hasRepo(['start_workload_updates', 'section_request', 'workload_request', 'section_busy', 'format_cpu_name', 'llr_display_points'])) {
    const sg = v => { const t = Math.abs(v).toFixed(2); return (+t ? (v > 0 ? '+' : '−') : '') + t; };
    const n = v => Math.round(v).toLocaleString('en-US');
    const pct = v => +v.toFixed(2) + '%';
    const busy = el => window.section_busy(el);
    const pentaRow = p => { const top = Math.max(...p) || 1, label = `(${p.join(', ')})`;
      return `<div class="penta-row"><div class="c-penta sm" role="img" aria-label="${label}" title="${label}">${p.map((v, i) => `<i class="p${i}" style="height:${Math.max(8, v / top * 100).toFixed(1)}%"></i>`).join('')}</div><span class="num dim">${label}</span></div>`; };
    const cs = getComputedStyle(root), C = k => cs.getPropertyValue(k).trim();

    window.render_llr_history = function (data) {
      const host = document.getElementById('llr-history-chart'); if (!host || busy(host)) return;
      const pts = window.llr_display_points((data.points || []).filter(p => Number.isFinite(p.games) && Number.isFinite(p.llr))).map(p => [p.games, p.llr]);
      if (!pts.length) return;
      const caption = document.getElementById('llr-history-caption'), readout = document.getElementById('llr-history-readout');
      caption.textContent = data.partial ? `Recorded from game ${data.startGames.toLocaleString()}` : 'Recorded results';
      const lo = data.lowerBound, hi = data.upperBound;
      const PASS = C('--pass'), FAIL = C('--fail'), INK = C('--ink'), PR = `rgb(${C('--pass-rgb')})`, FR = `rgb(${C('--fail-rgb')})`;
      const fmtG = g => g >= 1e6 ? (g / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : g >= 1000 ? (g / 1000).toFixed(g % 1000 ? 1 : 0).replace(/\.0$/, '') + 'k' : String(g);
      const W = host.clientWidth, H = host.clientHeight, narrow = W < 500, m = { l: narrow ? 44 : 50, r: narrow ? 38 : 50, t: 12, b: 26 };
      const gx = Math.max(1, pts[pts.length - 1][0]), vals = pts.map(p => p[1]), vMin = Math.min(lo, ...vals), vMax = Math.max(hi, ...vals);
      const pad = (vMax - vMin) * .06, y0 = vMin - pad, y1 = vMax + pad;
      const X = g => m.l + g / gx * (W - m.l - m.r), Y = v => m.t + (y1 - v) / (y1 - y0) * (H - m.t - m.b), z = Y(0);
      const line = pts.map(([g, v], i) => (i ? 'L' : 'M') + X(g).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
      const area = pts.length > 1 ? `M${X(pts[0][0])} ${z}` + pts.map(([g, v]) => `L${X(g).toFixed(1)} ${Y(v).toFixed(1)}`).join('') + `L${X(gx)} ${z}Z` : '';
      const ticks = [], most = narrow ? 3 : 6, count = s => Math.ceil(gx * .97 / s) - 1;
      let step = 1000; for (let k = 0; count(step) > most; k++) step = [1, 2, 5][(k + 1) % 3] * 1000 * 10 ** Math.floor((k + 1) / 3);
      for (let g = step; g < gx * .97; g += step) ticks.push(g);
      const grid = [], gridStep = y1 - y0 > 14 ? 2 : 1;
      for (let v = Math.ceil(y0 / gridStep) * gridStep; v <= y1; v += gridStep) if (v && Math.abs(v - hi) > .4 && Math.abs(v - lo) > .4) grid.push(v);
      const lastP = pts[pts.length - 1], endC = lastP[1] > 0 ? PASS : lastP[1] < 0 ? FAIL : INK;
      const zo = ((z - Y(hi)) / (Y(lo) - Y(hi))).toFixed(3);
      host.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-describedby="llr-history-readout" aria-label="LLR history, ${pts[0][0].toLocaleString()} to ${lastP[0].toLocaleString()} games. Current LLR ${lastP[1].toFixed(2)}. Lower bound ${lo.toFixed(2)}, upper bound ${hi.toFixed(2)}. Use arrow keys to inspect recorded points.">
        <defs>
          <linearGradient id="ch-area" gradientUnits="userSpaceOnUse" x1="0" y1="${Y(hi)}" x2="0" y2="${Y(lo)}"><stop offset="0" stop-color="${PR}" stop-opacity=".28"/><stop offset="${zo}" stop-color="${PR}" stop-opacity="0"/><stop offset="${zo}" stop-color="${FR}" stop-opacity="0"/><stop offset="1" stop-color="${FR}" stop-opacity=".3"/></linearGradient>
          <linearGradient id="ch-line" gradientUnits="userSpaceOnUse" x1="0" y1="${Y(hi)}" x2="0" y2="${Y(lo)}"><stop offset="0" stop-color="${PASS}"/><stop offset="${zo}" stop-color="#ececf0"/><stop offset="1" stop-color="${FAIL}"/></linearGradient>
        </defs>
        <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${Math.max(0, Y(hi) - m.t)}" fill="${PR}" fill-opacity=".06"/>
        <rect x="${m.l}" y="${Y(lo)}" width="${W - m.l - m.r}" height="${Math.max(0, H - m.b - Y(lo))}" fill="${FR}" fill-opacity=".07"/>
        ${grid.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgb(255 255 255 / .06)"/><text x="${m.l - 9}" y="${Y(v) + 4}" text-anchor="end">${sg(v).replace('.00', '')}</text>`).join('')}
        ${ticks.map(g => `<line x1="${X(g)}" x2="${X(g)}" y1="${m.t}" y2="${H - m.b}" stroke="rgb(255 255 255 / .05)"/><text x="${X(g)}" y="${H - 7}" text-anchor="middle">${fmtG(g)}</text>`).join('')}
        <line x1="${m.l}" x2="${W - m.r}" y1="${z}" y2="${z}" stroke="rgb(255 255 255 / .3)"/>
        <line x1="${m.l}" x2="${W - m.r}" y1="${Y(hi)}" y2="${Y(hi)}" stroke="${PASS}" stroke-opacity=".75" stroke-dasharray="4 4"/>
        <line x1="${m.l}" x2="${W - m.r}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="${FAIL}" stroke-opacity=".75" stroke-dasharray="4 4"/>
        <text x="${m.l - 9}" y="${Y(hi) + 4}" text-anchor="end" fill="${PASS}">${sg(hi)}</text>
        <text x="${m.l - 9}" y="${z + 4}" text-anchor="end">0</text>
        <text x="${m.l - 9}" y="${Y(lo) + 4}" text-anchor="end" fill="${FAIL}">${sg(lo)}</text>
        <text x="${W - m.r + 8}" y="${Y(hi) + 4}" fill="${PASS}">pass</text>
        <text x="${W - m.r + 8}" y="${Y(lo) + 4}" fill="${FAIL}">fail</text>
        ${area ? `<path d="${area}" fill="url(#ch-area)"/>` : ''}
        <path d="${line}" fill="none" stroke="url(#ch-line)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${X(lastP[0])}" cy="${Y(lastP[1])}" r="8" fill="${endC}" fill-opacity=".2"/>
        <circle cx="${X(lastP[0])}" cy="${Y(lastP[1])}" r="4" fill="${endC}" stroke="#232326" stroke-width="1.5"/>
        <g class="hover" opacity="0"><line y1="${m.t}" y2="${H - m.b}" stroke="rgb(255 255 255 / .4)"/><circle r="4" fill="#fff"/></g>
      </svg>`;
      const svg = host.firstElementChild, hov = svg.querySelector('.hover'), [hovLine, hovDot] = hov.children;
      let sel = pts.length - 1;
      const describe = (i, show = true, announce = false) => {
        readout.setAttribute('aria-live', announce ? 'polite' : 'off');
        sel = Math.max(0, Math.min(pts.length - 1, i)); const [g, v] = pts[sel];
        hov.setAttribute('opacity', show ? '1' : '0');
        hovLine.setAttribute('x1', X(g)); hovLine.setAttribute('x2', X(g)); hovDot.setAttribute('cx', X(g)); hovDot.setAttribute('cy', Y(v));
        readout.textContent = `${g.toLocaleString()} games · LLR ${sg(v)}` +
          (pts.length === 1 ? (data.finished ? ' · Earlier history was not recorded.' : ' · Waiting for the next recorded result.') : ' · Hover or use ← → to inspect.');
      };
      svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), g = ((e.clientX - r.left) * W / r.width - m.l) / (W - m.l - m.r) * gx;
        let best = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - g) < Math.abs(pts[best][0] - g)) best = i; }); describe(best); });
      svg.addEventListener('pointerleave', () => { if (document.activeElement !== svg) describe(pts.length - 1, false); });
      svg.addEventListener('focus', () => describe(sel, true, true));
      svg.addEventListener('blur', () => describe(pts.length - 1, false));
      svg.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
        describe(e.key === 'Home' ? 0 : e.key === 'End' ? pts.length - 1 : sel + (e.key === 'ArrowLeft' ? -1 : 1), true, true);
      });
      describe(pts.length - 1, false);
    };

    const ELO_SPAN = 12, eloAt = v => Math.max(0, Math.min(100, (v + ELO_SPAN) / (2 * ELO_SPAN) * 100));
    const knps = v => (v / 1000).toFixed(1);
    window.fetch_summary = function (workload_id) {
      return window.section_request('summary-container', async () => {
        const data = await window.workload_request(`/api/workload/${workload_id}/summary/`);
        const box = document.getElementById('summary-container'); if (busy(box)) return;
        const on = $('[data-sum][aria-selected="true"]')?.dataset.sum || 'user';
        const panel = (rows, label, key, fmt = s => s) => { const nps = rows.some(r => r.dev_nps > 0); return `<div class="sum-panel" id="sum-${key}" role="tabpanel"${key === on ? '' : ' hidden'}>
          <table data-stack class="dtable">
            <thead><tr><th scope="col">${label}</th><th scope="col" class="w-share">%</th><th scope="col" class="r">Pairs</th><th scope="col">Elo</th><th scope="col">Penta</th>${nps ? '<th scope="col" class="r">KNPS</th><th scope="col" class="r">Scaled KNPS</th>' : ''}</tr></thead>
            <tbody>${rows.map(r => {
              const [e, c] = String(r.elo).split('±').map(parseFloat), p = String(r.penta).replace(/[()]/g, '').split(',').map(Number);
              return `
              <tr><th scope="row" data-label="${label}">${escH(fmt(r.key))}</th>
                <td data-label="%"><div class="share"><i style="width:${+r.percent}%"></i></div><span class="num share-n">${escH(r.percent)}%</span></td>
                <td class="r num" data-label="Pairs">${n(r.pairs)}</td>
                <td data-label="Elo"><div class="elo-inline"><span class="num">${sg(e)} <span class="dim">± ${c.toFixed(2)}</span></span><div class="ci"><i class="zero"></i><i class="bar" style="--lo:${pct(eloAt(e - c))};--hi:${pct(eloAt(e + c))}"></i><i class="dot" style="left:${pct(eloAt(e))}"></i></div></div></td>
                <td data-label="Penta">${pentaRow(p)}</td>${nps ? `
                <td class="r num" data-label="KNPS">${knps(r.dev_nps)} / ${knps(r.base_nps)}</td><td class="r num" data-label="Scaled KNPS">${knps(r.dev_nps_scaled)} / ${knps(r.base_nps_scaled)}</td>` : ''}</tr>`;
            }).join('')}
            </tbody>
          </table>
        </div>`; };
        box.innerHTML = panel(data.summary.user || [], 'User', 'user') + panel(data.summary.cpu_name || [], 'CPU', 'cpu', window.format_cpu_name) + panel(data.summary.isa_name || [], 'ISA', 'isa') + panel(data.summary.uarch_name || [], 'Microarch', 'uarch');
      });
    };

    window.populate_results = function (res) {
      const body = document.getElementById('results-container'); if (!body || busy(body)) return;
      if (!res.length) { body.innerHTML = '<tr class="results-empty"><td colspan="7"><div class="empty-state"><strong>No machine results yet</strong><p>Results appear here once a machine reports games for this workload.</p></div></td></tr>'; return; }
      body.innerHTML = [...res].sort((a, b) => b.games - a.games).map(m => { const p = [m.LL, m.LD, m.DD, m.DW, m.WW];
        const cls = [m.active && 'active-highlight', (m.timeloss > 0 || m.crashes > 0) && 'result-bad'].filter(Boolean).join(' ');
        return `
            <tr${cls ? ` class="${cls}"` : ''}><th scope="row" data-label="#"><a href="/machines/${+m.machine__id}/" class="mach-id"><span class="num">${+m.machine__id}</span></a></th><td data-label="User">${escH(m.machine__user__username)}</td><td class="r num" data-label="Games">${n(m.games)}</td>
              <td class="hide-sm" data-label="Penta">${pentaRow(p)}</td>
              <td class="r num hide-sm" data-label="Pairs">${n(p.reduce((a, b) => a + b, 0))}</td><td class="r num${m.timeloss ? ' warn' : ' dim'}" data-label="Time">${m.timeloss}</td><td class="r num dim" data-label="Crash">${m.crashes}</td></tr>`; }).join('');
    };
  }

  // Machines: sort by a column, and filter by any text. Both survive the live refreshes
  const machLive = $('#machines-live'), machFilter = $('#machines-filter');
  if (machLive) {
    let sortCol = null, sortDir = 1;
    const arrange = () => {
      const table = $('table', machLive); if (!table) return;
      const rows = $$('tr', table).filter(r => !r.classList.contains('table-header') && !r.querySelector('.empty-state'));
      const q = (machFilter?.value || '').trim().toLowerCase();
      rows.forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
      $$('.table-header th', table).forEach((th, i) => th.setAttribute('aria-sort', i === sortCol ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'));
      if (sortCol === null || !rows.length) return;
      const key = r => r.cells[sortCol]?.dataset.sort || r.cells[sortCol]?.textContent.trim() || '';
      rows.sort((a, b) => sortDir * key(a).localeCompare(key(b), undefined, { numeric: true })).forEach(r => r.parentNode.appendChild(r));
    };
    machLive.addEventListener('click', e => {
      const b = e.target.closest('[data-sort-col]'); if (!b) return;
      const col = +b.dataset.sortCol; sortDir = col === sortCol ? -sortDir : 1; sortCol = col; arrange();
    });
    machFilter?.addEventListener('input', arrange);
    document.addEventListener('verdict:updated', arrange);
    addEventListener('pageshow', arrange);
  }

  const presetHost = $('#test-mode-buttons'), presetCtl = $('#preset-edit-controls'), form = $('form.sheet-form');
  if (presetHost && presetCtl && form && window.engines && hasRepo(['apply_preset', 'render_presets', 'change_engine', 'set_test_type', 'get_presets', 'preset_names', 'save_preset', 'finish_preset_edit', 'get_dev_engine'])) {
    const RE = /^(\S+)(?: ([^\[].*?))?(?: \[((?:SMP )?(\d+)T)\])?$/;
    const goalName = g => g || 'Standard';
    const tcOf = k => k.split(' ')[0], tcRank = k => { const m = tcOf(k).match(/^(V*)([SML])TC$/); return m ? { S: 0, M: 1, L: 2 }[m[2]] + m[1].length : Infinity; };
    const segHTML = (name, label, items, on) => `<div class="frow"><span class="flabel" id="pl-${name}">${label}</span><div class="fctl"><div class="seg seg-content seg-fill" role="radiogroup" aria-labelledby="pl-${name}">${items.map(([v, l]) => `<label><input type="radio" form="sheet-ui" name="${name}" value="${escH(v)}"${v === on ? ' checked' : ''}><span>${escH(l)}</span></label>`).join('')}</div></div></div>`;
    const chipsHTML = (keys, label) => `<div class="chips" role="group" aria-labelledby="${label}">${keys.map(k => `<button type="button" class="chip-btn" aria-pressed="false" data-key="${escH(k)}">${escH(k)}</button>`).join('')}</div>`;
    let ownCall = false, markApplied = null, presetKeys = [], current = null;
    const repoApply = window.apply_preset;
    window.apply_preset = function (key) { const r = repoApply.apply(this, arguments); if (presetKeys.includes(key)) current = key; if (!ownCall && markApplied) markApplied(key); return r; };
    const applyOwn = key => { ownCall = true; try { window.apply_preset(key); } finally { ownCall = false; } };

    // OpenBench reads the form from #content, which this sheet is not inside
    window.collect_current_settings = () => Object.fromEntries([...form.elements]
      .filter(x => x.id && x.form === form && x.value !== 'N/A' && x.id !== 'dev_branch').map(x => [x.id, x.value]));

    // Global presets: a grid of time control, goal and threads where their names allow it, otherwise chips
    const drawGlobal = (box, keys) => {
      if (!keys.length) { box.innerHTML = ''; return () => {}; }
      const parsed = keys.map(k => { const mm = k.match(RE); return mm && { key: k, tc: mm[1], goal: mm[2] || '', thr: +(mm[4] || 1), sfx: mm[3] || '' }; });
      const uniq = f => [...new Set(parsed.map(f))];
      const grid = parsed.every(Boolean) && (() => { const t = uniq(p => p.tc), g = uniq(p => p.goal), nn = uniq(p => p.thr);
        return t.length * g.length * nn.length === keys.length && t.length > 1 ? { t, g, n: nn.sort((a, b) => a - b) } : null; })();
      if (!grid) {
        box.innerHTML = chipsHTML(keys, 's-preset');
        const chips = $$('[data-key]', box), press = k => chips.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.key === k)));
        chips.forEach(b => b.onclick = () => { applyOwn(b.dataset.key); markApplied(b.dataset.key); after(); });
        return press;
      }
      const find = (tc, goal, thr) => parsed.find(p => p.tc === tc && p.goal === goal && p.thr === thr)?.key;
      const thrName = k => k === 1 ? '1 thread' : parsed.find(p => p.thr === k)?.sfx || `${k}T`;
      const draw = (tc, goal, thr) => {
        box.innerHTML =
          segHTML('p_tc', 'Time control', grid.t.map(x => [x, x]), tc) +
          (grid.g.length > 1 ? segHTML('p_goal', 'Goal', grid.g.map(g => [g, goalName(g)]), goal) : '') +
          (grid.n.length > 1 ? segHTML('p_smp', 'Threads', grid.n.map(k => [String(k), thrName(k)]), thr === null ? null : String(thr)) : '');
        $$('.seg', box).forEach(x => segSync(x, true));
      };
      draw(null, null, null);
      box.onchange = () => {
        const v = k => box.querySelector(`[name="${k}"]:checked`)?.value;
        const tc = v('p_tc') ?? grid.t[0], goal = v('p_goal') ?? grid.g[0], thr = +(v('p_smp') ?? grid.n[0]);
        const focused = document.activeElement?.name;
        draw(tc, goal, thr);
        if (focused) box.querySelector(`[name="${focused}"]:checked`)?.focus({ preventScroll: true });
        const key = find(tc, goal, thr); if (key) { applyOwn(key); markApplied(key); after(); }
      };
      return k => { const q = parsed.find(x => x.key === k); if (q) draw(q.tc, q.goal, q.thr); else draw(null, null, null); };
    };

    // Personal presets, which only their owner sees, are always chips
    const drawPersonal = (box, keys) => {
      if (!keys.length) { box.innerHTML = ''; return () => {}; }
      box.innerHTML = `<div class="frow"><span class="flabel" id="pl-mine">Personal</span><div class="fctl">${chipsHTML(keys, 'pl-mine')}</div></div>`;
      const chips = $$('[data-key]', box), press = k => chips.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.key === k)));
      chips.forEach(b => b.onclick = () => { applyOwn(b.dataset.key); markApplied(b.dataset.key); after(); });
      return press;
    };

    // While editing, the presets of one scope are listed to be moved or deleted
    const drawEditor = () => {
      const edit = window.preset_edit, scope = edit.scope === 'global' ? 'global' : 'personal';
      presetHost.innerHTML = edit.order.length
        ? `<ol class="preset-edit" aria-label="Edit ${scope} presets">${edit.order.map((k, i) => `<li><span class="pe-name">${escH(k)}</span><span class="pe-acts">` +
            `<button type="button" class="icon-btn" data-move="-1" data-i="${i}" aria-label="Move ${escH(k)} up"${i ? '' : ' disabled'}>↑</button>` +
            `<button type="button" class="icon-btn" data-move="1" data-i="${i}" aria-label="Move ${escH(k)} down"${i < edit.order.length - 1 ? '' : ' disabled'}>↓</button>` +
            `<button type="button" class="icon-btn pe-del" data-del="${i}" aria-label="Delete ${escH(k)}">×</button></span></li>`).join('')}</ol>`
        : `<p class="preset-empty">Every ${scope} preset will be deleted.</p>`;
      presetHost.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.move) { const i = +b.dataset.i, j = i + +b.dataset.move; [edit.order[i], edit.order[j]] = [edit.order[j], edit.order[i]]; }
        else if (b.dataset.del) edit.deleted.push(...edit.order.splice(+b.dataset.del, 1));
        else return;
        window.render_presets();
        presetHost.querySelector(`[data-i="${b.dataset.i}"][data-move="${b.dataset.move}"]:not([disabled])`)?.focus();
      };
    };

    const drawControls = canGlobal => {
      const edit = window.preset_edit, global = window.preset_scope === 'global';
      const scopeSeg = canGlobal ? `<div class="seg seg-content seg-sm" role="radiogroup" aria-label="Preset scope">${[['user', 'Personal'], ['global', 'Global']].map(([v, l]) =>
        `<label><input type="radio" form="sheet-ui" name="preset_scope_ui" value="${v}"${window.preset_scope === v ? ' checked' : ''}${edit ? ' disabled' : ''}><span>${l}</span></label>`).join('')}</div>` : '';
      presetCtl.innerHTML = scopeSeg + (edit
        ? '<span class="pe-gap"></span><button type="button" class="btn btn-quiet" data-act="cancel">Cancel</button><button type="button" class="btn" data-act="done">Done</button>'
        : `<span class="pe-gap"></span><button type="button" class="btn btn-quiet" data-act="edit"${window.preset_names(window.preset_scope).length ? '' : ' disabled'}>Edit</button>` +
          `<button type="button" class="btn" data-act="save">Save ${global ? 'global' : 'personal'} preset</button>`);
      $$('.seg', presetCtl).forEach(x => segSync(x, true));
      presetCtl.onchange = e => { if (e.target.name === 'preset_scope_ui') { window.preset_scope = e.target.value; window.render_presets(); } };
      presetCtl.onclick = e => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'save') window.save_preset(window.preset_scope);
        else if (act === 'edit') { window.preset_edit = { scope: window.preset_scope, order: window.preset_names(window.preset_scope), deleted: [] }; window.render_presets(); }
        else if (act === 'cancel') { window.preset_edit = null; window.render_presets(); }
        else if (act === 'done') window.finish_preset_edit();
      };
    };

    window.render_presets = function () {
      markApplied = null; presetHost.onchange = presetHost.onclick = null;
      const canGlobal = !!window.engines[window.get_dev_engine()].can_edit_global;
      if (!canGlobal) window.preset_scope = 'user';
      const globals = window.preset_names('global'), mine = window.preset_names('user');
      presetKeys = [...globals, ...mine];
      if (!presetKeys.includes(current)) current = null;
      if (window.preset_edit) drawEditor();
      else {
        presetHost.innerHTML = '<div class="preset-global"></div><div class="preset-mine"></div>';
        const marks = [drawGlobal(presetHost.firstChild, [...globals].sort((a, b) => tcRank(a) - tcRank(b))), drawPersonal(presetHost.lastChild, mine)];
        markApplied = k => { marks.forEach(f => f(k)); after(); };
        if (current) markApplied(current);
      }
      drawControls(canGlobal);
      setTimeout(after);
    };

    // Changing the Dev Engine keeps the same preset if it has one, or starts from its first
    const repoChangeEngine = window.change_engine;
    window.change_engine = function (engine, target, type) {
      const keep = current, r = repoChangeEngine.apply(this, arguments);
      if (target === 'base' && keep) window.apply_preset(keep);
      if (target === 'dev') { const names = [...window.preset_names('global'), ...window.preset_names('user')]; const next = names.includes(keep) ? keep : names[0]; if (next) window.apply_preset(next); }
      return r;
    };

    const repoSetTestType = window.set_test_type;
    window.set_test_type = function () {
      const r = repoSetTestType.apply(this, arguments);
      const settings = current && window.get_presets()[current];
      if (settings && $('#test_mode')?.value === 'SPRT') for (const id of ['test_bounds', 'test_confidence']) if (settings[id]) document.getElementById(id).value = settings[id];
      return r;
    };

    function syncProxies(fromUI) {
      for (const id of ['test_mode', 'upload_pgns']) {
        const s = document.getElementById(id), radios = $$(`[name="${id}_ui"]`); if (!s || !radios.length) continue;
        if (fromUI) { const r = radios.find(x => x.checked); if (r && s.value !== r.value) { s.value = r.value; s.dispatchEvent(new Event('change')); } }
        else radios.forEach(r => { r.checked = r.value === s.value; });
        segSync(radios[0].closest('.seg'));
      }
      const tm = $('#test_mode'); if (tm) form.dataset.mode = tm.value;
    }
    const after = () => syncProxies();
    $$('[name="test_mode_ui"], [name="upload_pgns_ui"]').forEach(r => r.addEventListener('change', () => syncProxies(true)));
    form.addEventListener('change', e => { if (e.target.id === 'test_mode') syncProxies(); });
    form.addEventListener('toggle', e => { if (e.target.matches('details') && e.target.open) $$('.seg', e.target).forEach(x => segSync(x, true)); }, true);

    const sheetEl = form.closest('.sheet');
    sheetEl.addEventListener('scroll', e => { if (e.target.matches?.('.sheet-body')) sheetEl.toggleAttribute('data-scrolled', e.target.scrollTop > 2); }, true);

    const snap = () => [...new FormData(form)].filter(([k]) => k !== 'csrfmiddlewaretoken').map(([k, v]) => k + '=' + v).join('&');
    let base = null;
    document.addEventListener('DOMContentLoaded', () => setTimeout(() => { base = snap(); }));
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || base === null || document.querySelector(':popover-open') || snap() !== base) return;
      const cancel = $('.sheet-foot .btn[href]'); if (cancel) location.href = cancel.href;
    });
  }
})();
