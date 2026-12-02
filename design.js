/* Look and feel helpers: light/dark switch (shell, login and Manual Prechecking), avatar letters, summary tiles. */
(function () {
  'use strict';
  var root = document.documentElement;
  function paintBtn() {
    var b = document.getElementById('theme-btn');
    if (!b) return;
    var dark = root.getAttribute('data-theme') === 'dark';
    b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    b.classList.toggle('is-dark', dark);
  }
  function setTheme(t) {
    if (t === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('rsTheme', t); } catch (e) { /* ignore */ }
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#0B1220' : '#2F5BEA');
    paintBtn();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#theme-btn');
    if (b) setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });
  paintBtn();

  // first letters of the signed-in name in the round avatar
  function paintAvatar() {
    var n = document.getElementById('current-user'), a = document.getElementById('user-avatar');
    if (!n || !a) return;
    var t = (n.textContent || '').trim();
    a.textContent = t ? t.split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('') : '';
  }
  var cu = document.getElementById('current-user');
  if (cu && window.MutationObserver) new MutationObserver(paintAvatar).observe(cu, { childList: true, characterData: true, subtree: true });
  paintAvatar();

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- top progress line + spinning sync button while something is loading
  var bar = document.createElement('div');
  bar.id = 'top-progress'; bar.innerHTML = '<i></i>'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  var busyN = 0, showT = 0, shownAt = 0, hideT = 0;
  function sync(on) {
    if (on) {
      busyN++;
      if (busyN === 1) {
        clearTimeout(hideT);
        showT = setTimeout(function () { shownAt = Date.now(); bar.classList.add('on'); root.classList.add('is-syncing'); }, 250);
      }
    } else if (busyN > 0) {
      busyN--;
      if (busyN === 0) {
        clearTimeout(showT);
        if (bar.classList.contains('on')) {
          hideT = setTimeout(function () { bar.classList.remove('on'); root.classList.remove('is-syncing'); }, Math.max(0, 600 - (Date.now() - shownAt)));
        }
      }
    }
  }

  // ---- screens and tabs fade in when they appear
  var FADE = '.content-panel, .qr-card, [id$="-tab"]:not(button)';
  function fadeIn(el) {
    if (reduced) return;
    el.classList.remove('ds-in'); void el.offsetWidth; el.classList.add('ds-in');
    el.addEventListener('animationend', function done(e) { if (e.target !== el) return; el.classList.remove('ds-in'); el.removeEventListener('animationend', done); });
  }
  var app = document.getElementById('app-screen') || document.body;
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var el = m.target;
      if (el.nodeType !== 1 || !el.matches(FADE)) return;
      if ((m.oldValue || '').split(/\s+/).indexOf('hidden') >= 0 && !el.classList.contains('hidden')) fadeIn(el);
    });
  }).observe(app, { attributes: true, attributeFilter: ['class'], attributeOldValue: true, subtree: true });

  // ---- the highlight glides between the sidebar tabs
  var nav = document.querySelector('.sidebar');
  if (nav) {
    var pill = document.createElement('span'); pill.className = 'nav-pill'; pill.setAttribute('aria-hidden', 'true'); nav.appendChild(pill);
    var lastActive = nav.querySelector('.sidebar-tab.active'), moveT = 0;
    var place = function (el) { pill.style.left = el.offsetLeft + 'px'; pill.style.top = el.offsetTop + 'px'; pill.style.width = el.offsetWidth + 'px'; pill.style.height = el.offsetHeight + 'px'; };
    new MutationObserver(function () {
      var now = nav.querySelector('.sidebar-tab.active');
      if (!now || now === lastActive) return;
      var from = lastActive; lastActive = now;
      if (reduced || !from) return;
      var cs = getComputedStyle(now);
      pill.style.backgroundColor = cs.backgroundColor; pill.style.borderRadius = cs.borderRadius; pill.style.boxShadow = cs.boxShadow;
      pill.style.transition = 'none'; place(from); pill.style.opacity = '1'; nav.classList.add('moving');
      void pill.offsetWidth;
      pill.style.transition = ''; place(now);
      clearTimeout(moveT);
      moveT = setTimeout(function () { nav.classList.remove('moving'); pill.style.transition = 'none'; pill.style.opacity = '0'; }, 300);
    }).observe(nav, { attributes: true, attributeFilter: ['class'], subtree: true });
  }

  // ---- table rows: ease in when a list first shows; flash green when a row is new after a data change
  var seen = new WeakMap(), pending = new Set(), raf = 0, dataAt = 0;
  function flush() {
    raf = 0;
    pending.forEach(function (c) {
      if (!c.isConnected) return;
      var rows = c.tagName === 'TBODY' ? Array.prototype.filter.call(c.children, function (r) { return r.tagName === 'TR'; }) : Array.prototype.slice.call(c.querySelectorAll('tbody tr'));
      if (!rows.length) { seen.delete(c); return; }
      var big = rows.length > 600, prev = seen.get(c), cur = null;
      if (!big) { cur = new Set(); rows.forEach(function (r) { cur.add(r.textContent.replace(/\s+/g, ' ').trim()); }); }
      if (!reduced) {
        if (prev === undefined) {
          rows.slice(0, 14).forEach(function (r, i) { r.style.setProperty('--i', i); r.classList.add('ds-row-in'); });
        } else if (prev && cur && Date.now() - dataAt < 600 && rows.length - prev.size < 40) {
          rows.forEach(function (r) { if (!prev.has(r.textContent.replace(/\s+/g, ' ').trim())) r.classList.add('ds-row-new'); });
        }
      }
      seen.set(c, cur);
    });
    pending.clear();
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var t = m.target; if (t.nodeType !== 1) return;
      if (t.tagName === 'TBODY') pending.add(t); else if (t.id && /-table-wrap$/.test(t.id)) pending.add(t);
    });
    if (pending.size && !raf) raf = requestAnimationFrame(flush);
  }).observe(app, { childList: true, subtree: true });

  // ---- summary tiles: reuse the tiles and count the number up when it changes
  function num(t) { var n = parseInt(String(t).replace(/[^0-9-]/g, ''), 10); return isNaN(n) ? null : n; }
  function countTo(el, from, to) {
    if (reduced || from === null || to === null || from === to) { el.textContent = to === null ? el.textContent : fmt(to, el); return; }
    var t0 = performance.now(), dur = 520;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e), el);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function fmt(n, el) { return el.getAttribute('data-comma') ? n.toLocaleString('en-US') : String(n); }

  // tiles: [{label, value, tone}]  tone = amber | blue | violet | red | green
  // ---- data loading: text blurs and empty lists show placeholder rows until the data is in
  var loadN = 0, loadStart = 0, loadT = 0;
  function skeletons(on) {
    document.querySelectorAll('tbody').forEach(function (tb) {
      if (on && !tb.children.length && tb.closest('#app-screen')) {
        var cols = (tb.closest('table').querySelectorAll('thead th').length) || 5;
        for (var i = 0; i < 6; i++) { var tr = document.createElement('tr'); tr.className = 'ds-skel-row'; tr.innerHTML = '<td colspan="' + cols + '"><div class="sk" style="height:18px;width:' + (60 + (i * 7) % 35) + '%"></div></td>'; tb.appendChild(tr); }
      } else if (!on) { tb.querySelectorAll('.ds-skel-row').forEach(function (r) { r.remove(); }); }
    });
    document.querySelectorAll('#app-screen [id$="-table-wrap"]').forEach(function (w) {
      if (on && !w.children.length) { var d = document.createElement('div'); d.className = 'ds-skel-block'; for (var i = 0; i < 6; i++) d.innerHTML += '<div class="sk" style="height:18px;margin:12px 0;width:' + (55 + (i * 9) % 40) + '%"></div>'; w.appendChild(d); }
      else if (!on) { w.querySelectorAll('.ds-skel-block').forEach(function (r) { r.remove(); }); }
    });
  }
  function loading(on) {
    if (on) {
      loadN++; loadStart = Date.now(); clearTimeout(loadT);
      root.classList.add('data-loading'); skeletons(true);
      setTimeout(function () { if (root.classList.contains('data-loading')) skeletons(true); }, 150);
    } else if (loadN > 0) {
      loadN = 0;
      loadT = setTimeout(function () { root.classList.remove('data-loading'); skeletons(false); }, Math.max(0, 900 - (Date.now() - loadStart)));
    }
  }

  window.Design = {
    sync: sync, loading: loading,
    dataChanged: function () { dataAt = Date.now(); },
    stats: function (id, tiles) {
      var el = document.getElementById(id);
      if (!el) return;
      var key = tiles.map(function (t) { return t.label + ':' + t.value; }).join('|');
      if (el.getAttribute('data-key') === key) return;
      var same = el.children.length === tiles.length && tiles.every(function (t, i) { return el.children[i].getAttribute('data-label') === t.label; });
      el.setAttribute('data-key', key);
      if (same) {
        tiles.forEach(function (t, i) {
          var d = el.children[i], v = d.querySelector('.dash-value'), a = num(v.textContent), b = num(t.value);
          if (String(t.value) === v.textContent) return;
          if (String(t.value).indexOf(',') >= 0) v.setAttribute('data-comma', '1');
          if (a !== null && b !== null && String(b) === String(t.value).replace(/,/g, '')) countTo(v, a, b); else v.textContent = t.value;
          if (!reduced) { d.classList.remove('dash-flash'); void d.offsetWidth; d.classList.add('dash-flash'); }
        });
        return;
      }
      el.innerHTML = '';
      tiles.forEach(function (t) {
        var d = document.createElement('div');
        d.className = 'dash-tile tone-' + t.tone; d.setAttribute('data-label', t.label);
        var l = document.createElement('div'); l.className = 'dash-label'; l.textContent = t.label;
        var v = document.createElement('div'); v.className = 'dash-value'; v.textContent = t.value;
        if (String(t.value).indexOf(',') >= 0) v.setAttribute('data-comma', '1');
        d.appendChild(l); d.appendChild(v); el.appendChild(d);
      });
    }
  };
})();
