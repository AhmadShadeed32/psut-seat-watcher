/*
 * Seat Sniper
 * Run on https://portal.psut.edu.jo:5050/StudentServices/StudentRegistration.aspx while signed in.
 * Asks for a course number and section (blank = any section), then re-runs the portal's own Search every few seconds
 * and clicks "Add Course" as soon as a matching section has a free seat.
 */
(function () {
  if (window.__psutWatcher) { alert('Seat Sniper is already running in this tab.'); return; }
  if (!/StudentRegistration\.aspx/i.test(location.href)) {
    alert('Open the PSUT Registration page first (portal.psut.edu.jo → Registration), sign in, then click this bookmark again.');
    return;
  }

  var course = (prompt('Course number (e.g. 12348):') || '').trim();
  if (!/^\d{4,6}$/.test(course)) { if (course) alert('That does not look like a course number.'); return; }
  var section = prompt('Section number (e.g. 2). Leave blank for ANY section:', '');
  if (section === null) return;
  section = section.trim();
  if (/^any$/i.test(section)) section = '';
  if (section && !/^\d{1,2}$/.test(section)) { alert('That does not look like a section number.'); return; }
  var ANY = !section;
  var RETRY = 60000; // any-section mode: wait this long before retrying a section the portal refused
  var refused = {};
  var secs = parseFloat(prompt('Check every how many seconds? (minimum 3)', '3')) || 3;
  var DELAY = Math.max(3, secs) * 1000;

  var URL0 = location.href.split('#')[0];
  var W = window.__psutWatcher = { course: course, section: section, checks: 0, done: false, stop: false };

  // ---------- panel ----------
  var panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;width:340px;background:#1F2A5A;color:#fff;' +
    'font:14px system-ui,sans-serif;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.35);padding:14px';
  panel.innerHTML =
    '<div style="font-weight:700;font-size:15px;margin-bottom:6px">Seat Sniper</div>' +
    '<div>Course <b>' + course + '</b>, Section <b>' + (section || 'any') + '</b></div>' +
    '<div id="psw-st" style="margin:8px 0;padding:8px;background:#0F8B8D;border-radius:6px">Starting…</div>' +
    '<div id="psw-log" style="font:11px monospace;max-height:120px;overflow:auto;white-space:pre-wrap;opacity:.85"></div>' +
    '<button id="psw-stop" style="margin-top:8px;background:#E8A33D;color:#1F2A5A;border:0;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer">Stop</button>' +
    '<div style="font-size:11px;opacity:.7;margin-top:6px">Keep this tab open and the computer awake.</div>';
  document.body.appendChild(panel);
  var st = panel.querySelector('#psw-st'), lg = panel.querySelector('#psw-log');
  panel.querySelector('#psw-stop').onclick = function () { W.stop = true; st.textContent = 'Stopped.'; st.style.background = '#6B7280'; };
  function log(m) { lg.textContent = new Date().toLocaleTimeString() + '  ' + m + '\n' + lg.textContent.slice(0, 4000); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---------- hidden copy of the page that we drive ----------
  var fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;width:1px;height:1px;left:-9999px;top:0;border:0';
  fr.src = URL0;
  document.body.appendChild(fr);

  function postAndWait(fn, ms) {
    ms = ms || 30000;
    return new Promise(function (res) {
      var w = fr.contentWindow, done = false, prm = null, h = null, oldDoc = fr.contentDocument;
      function fin(v) { if (done) return; done = true; try { prm.remove_endRequest(h); } catch (e) {} clearInterval(iv); res(v); }
      try { prm = w.Sys.WebForms.PageRequestManager.getInstance(); h = function () { fin('ajax'); }; prm.add_endRequest(h); } catch (e) {}
      var iv = setInterval(function () {
        try { if (fr.contentDocument !== oldDoc && fr.contentDocument.readyState === 'complete') fin('nav'); } catch (e) {}
      }, 200);
      setTimeout(function () { fin('timeout'); }, ms);
      try { fn(w); } catch (e) { fin('err'); }
    });
  }

  function cells(row) { return Array.prototype.map.call(row.querySelectorAll('td'), function (td) { return td.innerText.trim(); }); }

  // Returns the matching row under "Courses registered", if there is one.
  function isRegistered(doc) {
    return Array.prototype.find.call(doc.querySelectorAll('tr'), function (r) {
      var c = cells(r);
      return c.length > 4 && c[0] === course && (ANY || c[3] === section) && /Delete/.test(r.innerText);
    });
  }

  function findSection(doc) {
    return Array.prototype.find.call(doc.querySelectorAll('tr'), function (r) {
      var c = cells(r);
      return c.length >= 10 && c[0] === course && c[3] === section && !/Delete/.test(r.innerText);
    });
  }

  function findSections(doc) {
    return Array.prototype.filter.call(doc.querySelectorAll('tr'), function (r) {
      var c = cells(r);
      return c.length >= 10 && c[0] === course && /^\d+$/.test(c[3]) && !/Delete/.test(r.innerText);
    });
  }

  function addLink(row) {
    return row.querySelector('a[href*="AddCourse"], a[href*="lbtnAdd"]') || Array.prototype.find.call(row.querySelectorAll('a'), function (x) { return /Add/i.test(x.innerText); });
  }

  // Any-section mode: first section with a free seat that the portal has not just refused.
  function pickOpen(rows) {
    return rows.find(function (r) {
      var c = cells(r);
      return +c[9] < +c[8] && addLink(r) && !(Date.now() - refused[c[3]] < RETRY);
    });
  }

  function waitFrame() {
    return new Promise(function (res) {
      var t0 = Date.now(), iv = setInterval(function () {
        try {
          var d = fr.contentDocument;
          if ((d && d.readyState === 'complete' && d.getElementById('ContentPlaceHolder1_TxtCourseNo')) || Date.now() - t0 > 30000) { clearInterval(iv); res(); }
        } catch (e) {}
      }, 300);
    });
  }

  (async function loop() {
    await waitFrame();
    while (!W.stop && !W.done) {
      try {
        var d = fr.contentDocument;
        var box = d && d.getElementById('ContentPlaceHolder1_TxtCourseNo');
        if (!box) { log('Page not ready (signed out?). Reloading…'); fr.src = URL0; await sleep(8000); await waitFrame(); continue; }
        var reg = isRegistered(d);
        if (reg) {
          var got = cells(reg)[3];
          W.done = true; st.textContent = '✅ Registered ' + course + ' section ' + got + '!'; st.style.background = '#2E7D32';
          document.title = '✅ Registered ' + course; log('REGISTERED'); alert('✅ Registered ' + course + ' section ' + got + '!'); break;
        }
        box.value = course;
        await postAndWait(function (w) { w.__doPostBack('ctl00$ContentPlaceHolder1$btnSearch', ''); });
        W.checks++;
        if (W.stop) break;
        var row;
        if (ANY) {
          if (isRegistered(fr.contentDocument)) continue; // never add a second section
          var rows = findSections(fr.contentDocument);
          row = pickOpen(rows);
          if (!row) {
            st.textContent = 'Check #' + W.checks + ': ' + (rows.length ? rows.map(function (r) { var c = cells(r); return 'S' + c[3] + ' ' + c[9] + '/' + c[8]; }).join(', ') + ' taken' : 'no sections found') + ' (' + new Date().toLocaleTimeString() + ')';
            await sleep(DELAY); continue;
          }
        } else row = findSection(fr.contentDocument);
        if (!row) { st.textContent = 'Check #' + W.checks + ': section ' + section + ' not found'; }
        else {
          var c = cells(row), cap = +c[8], n = +c[9];
          st.textContent = 'Check #' + W.checks + ': ' + n + '/' + cap + ' seats taken (' + new Date().toLocaleTimeString() + ')';
          var a = addLink(row);
          if (n < cap && a) {
            log('Section ' + c[3] + ' seat open (' + n + '/' + cap + '), clicking Add Course');
            if (ANY) refused[c[3]] = Date.now(); // ignored if the add goes through
            var href = a.getAttribute('href').replace(/^javascript:/, '');
            await postAndWait(function (w) { w.eval(href); });
            var m = (fr.contentDocument.body.innerText.match(/Error:[^\n]*/) || [''])[0];
            log(m ? m : 'Add clicked, checking…');
            continue;
          }
        }
      } catch (e) { log('Error: ' + e.message + ', retrying'); try { fr.src = URL0; } catch (_) {} await sleep(8000); await waitFrame(); }
      await sleep(DELAY);
    }
  })();
})();
