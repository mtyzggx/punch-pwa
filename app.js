(function () {
  var C = window.Calc, KEY = 'xiaoqian.records.v1';
  var $ = function (id) { return document.getElementById(id); };
  function migrateKey(oldKey, newKey) {
    try {
      if (localStorage.getItem(newKey) == null) {
        var oldVal = localStorage.getItem(oldKey);
        if (oldVal != null) localStorage.setItem(newKey, oldVal);
      }
    } catch (e) {}
  }
  migrateKey('punch.records.v1', KEY);
  migrateKey('punch.sync.cfg.v1', 'xiaoqian.sync.cfg.v1');
  migrateKey('punch.sync.meta.v1', 'xiaoqian.sync.meta.v1');

  var records = load();
  var view = new Date(); view.setDate(1);
  var editing = null, editType = 'work';

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { localStorage.setItem(KEY, JSON.stringify(records)); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function hm(m) { return m == null ? '--:--' : C.fmtMin(m); }
  function hrs(m) { return C.fmtHours(m) + 'h'; }

  function updateSyncUI(st) {
    if ($('syncStatus')) $('syncStatus').textContent = st.text || '未配置';
    if ($('syncFoot')) $('syncFoot').textContent = st.kind === 'unconfigured' ? '' : ' · 云同步: ' + st.text;
  }

  var sync = window.CloudSync.create({
    cfgKey: 'xiaoqian.sync.cfg.v1',
    metaKey: 'xiaoqian.sync.meta.v1',
    defaultRepo: 'mtyzggx/pwa-data',
    defaultPath: 'punch.json',
    app: 'xiaoqian',
    getState: function () { return { records: records }; },
    applyState: function (st) { records = st.records || {}; save(); render(); },
    onStatus: updateSyncUI
  });

  /* 当前「工作日」：凌晨 05:00 前且前一日仍在上班，则仍显示前一日 */
  function activeKey() {
    var now = new Date(), p = C.resolvePunch(now, records);
    return p.field === 'out' ? p.key : C.dateKey(now);
  }

  function renderToday() {
    var now = new Date(), key = activeKey(), r = records[key] || {}, info = C.dayInfo(r);
    var h = now.getHours();
    $('hello').textContent = h < 6 ? '夜深了，注意休息' : h < 11 ? '早安，今天也要温柔地努力' : h < 14 ? '午安，记得好好吃饭' : h < 18 ? '下午好，喝口水吧' : '辛苦啦，晚上好';
    $('todayLabel').textContent = (now.getMonth() + 1) + '月' + now.getDate() + '日 周' + '日一二三四五六'[now.getDay()];
    $('clock').textContent = C.fmtMin(now.getHours() * 60 + now.getMinutes());
    $('tIn').textContent = hm(r.in); $('tOut').textContent = hm(r.out);
    var btn = $('punchBtn'), tip = $('tip'), net = 0;
    btn.className = 'punch'; tip.className = 'tip';
    if (info.status === 'leave' || info.status === 'off') {
      $('punchLabel').textContent = '今日' + (info.status === 'leave' ? '请假' : '调休');
      tip.textContent = '好好休息，打卡将恢复为上班模式'; btn.classList.add('done');
    } else if (info.status === 'none') {
      $('punchLabel').textContent = '上班打卡';
      tip.textContent = '弹性上班 08:30 – 09:30 · 午休 12:00 – 13:30';
    } else {
      var cur = r.out != null ? r.out : (now.getHours() * 60 + now.getMinutes() + (key !== C.dateKey(now) ? 1440 : 0));
      net = C.netMinutes(r.in, cur);
      if (r.out == null) {
        btn.classList.add('out'); $('punchLabel').textContent = '下班打卡';
        var left = C.MIN_WORK - net;
        tip.textContent = left > 0 ? '距 7.5 小时还差 ' + Math.floor(left / 60) + ' 小时 ' + Math.round(left % 60) + ' 分' : '今日已达标，可以安心下班啦 🌿';
        if (info.late) { tip.textContent = '今天来得稍晚一点 · ' + tip.textContent; tip.classList.add('warm'); }
      } else {
        btn.classList.add('done'); $('punchLabel').textContent = '更新下班';
        tip.textContent = info.short ? '今天不足 7.5 小时，明天再补一点点就好 ☁️' : info.ot ? '今天加班啦，辛苦了 🌙' : '今日完成，好好休息 ✨';
        if (info.short) tip.classList.add('warm');
      }
    }
    $('tNet').textContent = net ? hrs(net) : '--';
    $('bar').style.width = Math.min(100, net / C.MIN_WORK * 100) + '%';
  }

  function renderCal() {
    var y = view.getFullYear(), mo = view.getMonth(), keys = C.monthKeys(y, mo);
    $('monthLabel').textContent = y + ' 年 ' + (mo + 1) + ' 月';
    var g = $('grid'), html = '', lead = (new Date(y, mo, 1).getDay() + 6) % 7, today = C.dateKey(new Date());
    for (var i = 0; i < lead; i++) html += '<div class="day blank"></div>';
    keys.forEach(function (k, idx) {
      var info = C.dayInfo(records[k]), cls = ['day'], sub = '';
      var dow = (lead + idx) % 7; if (dow >= 5) cls.push('wkend');
      if (k === today) cls.push('today');
      if (info.status === 'done') { cls.push(info.short ? 'short' : 'ok'); sub = C.fmtHours(info.net) + 'h'; }
      else if (info.status === 'working') { cls.push('working'); sub = '进行中'; }
      else if (info.status === 'leave') { cls.push('leave'); sub = '请假'; }
      else if (info.status === 'off') { cls.push('off'); sub = '调休'; }
      html += '<button class="' + cls.join(' ') + '" data-k="' + k + '">' + (idx + 1) +
        '<small>' + (sub || '&nbsp;') + '</small>' + (info.ot ? '<i class="ot"></i>' : '') + '</button>';
    });
    g.innerHTML = html;

    var ms = C.stats(keys, records);
    $('monthStats').innerHTML =
      '<div class="stat"><b>' + (ms.days ? C.fmtHours(ms.avg) : '–') + '</b><span>平均工时 h</span></div>' +
      '<div class="stat"><b>' + ms.ot + '</b><span>加班天数</span></div>' +
      '<div class="stat"><b>' + ms.days + '</b><span>出勤天数</span></div>';

    // 每周（与本月有交集的周）
    var seen = {}, wh = '';
    keys.forEach(function (k) {
      var wk = C.weekKeys(k); if (seen[wk[0]]) return; seen[wk[0]] = 1;
      var s = C.stats(wk, records), a = wk[0].slice(5).replace('-', '/'), b = wk[6].slice(5).replace('-', '/');
      wh += '<div class="week"><span>' + a + ' – ' + b + (s.ot ? '<span class="pill">加班 ' + s.ot + ' 天</span>' : '') + '</span>' +
        '<span class="r">均 <em>' + (s.days ? C.fmtHours(s.avg) + 'h' : '–') + '</em> · ' + s.days + ' 天</span></div>';
    });
    $('weekStats').innerHTML = wh;
  }

  function render() { renderToday(); renderCal(); }

  // 打卡
  $('punchBtn').addEventListener('click', function () {
    var p = C.resolvePunch(new Date(), records), r = records[p.key];
    if (!r || (r.type && r.type !== 'work')) r = records[p.key] = { type: 'work' };
    r[p.field] = p.minutes; save(); sync.markDirty(p.key, false);
    var b = $('punchBtn'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
    if (navigator.vibrate) navigator.vibrate(15);
    if (p.field === 'in') toast(C.isLate(p.minutes) ? '已打卡 ' + C.fmtMin(p.minutes) + '，稍晚了一点，没关系～' : '上班打卡成功 ' + C.fmtMin(p.minutes) + ' ☀️');
    else {
      var i = C.dayInfo(r);
      toast('下班打卡 ' + C.fmtMin(p.minutes) + ' · 净工时 ' + hrs(i.net) + (i.ot ? ' · 加班 +1' : ''));
    }
    render();
  });

  // 编辑
  function openSheet(mask) {
    clearTimeout(mask._closeTimer);
    mask.classList.add('open');
    void mask.offsetWidth;
    mask.classList.add('show');
    document.documentElement.classList.add('sheet-open');
    document.body.classList.add('sheet-open');
  }
  function hideSheet(mask) {
    if (!mask.classList.contains('open') && !mask.classList.contains('show')) return;
    mask.classList.remove('show');
    clearTimeout(mask._closeTimer);
    var done = function () {
      clearTimeout(mask._closeTimer);
      mask.removeEventListener('transitionend', onEnd);
      if (!mask.classList.contains('show')) {
        mask.classList.remove('open');
        mask.style.cssText = '';
      }
    };
    var onEnd = function (e) { if (e.target === mask) done(); };
    mask.addEventListener('transitionend', onEnd);
    mask._closeTimer = setTimeout(done, 320);
  }
  function openEdit(k) {
    editing = k; var r = records[k] || {}, p = k.split('-');
    $('editTitle').textContent = (+p[1]) + '月' + (+p[2]) + '日';
    setType(r.type || 'work');
    $('eIn').value = r.in != null ? C.fmtMin(r.in) : '';
    $('eOut').value = r.out != null ? C.fmtMin(r.out % 1440) : '';
    $('eNext').checked = r.out != null && r.out >= 1440;
    preview(); openSheet($('editMask'));
  }
  function setType(t) {
    editType = t;
    [].forEach.call($('typeSeg').children, function (b) { b.classList.toggle('on', b.dataset.t === t); });
    $('timeFields').style.display = t === 'work' ? '' : 'none';
  }
  function readEdit() {
    var i = C.parseHM($('eIn').value), o = C.parseHM($('eOut').value);
    if (o != null && $('eNext').checked) o += 1440;
    return { in: i, out: o };
  }
  function preview() {
    var e = readEdit(), el = $('ePreview');
    if (e.in != null && e.out != null) {
      if (e.out <= e.in) { el.textContent = '下班需晚于上班（跨午夜请勾选次日）'; return; }
      var n = C.netMinutes(e.in, e.out);
      el.textContent = '净工时 ' + hrs(n) + '（午休扣 ' + C.lunchDeduct(e.in, e.out) + ' 分）' + (C.isOvertime(e.out) ? ' · 加班' : '');
    } else el.textContent = '';
  }
  function closeSheets() {
    hideSheet($('editMask')); hideSheet($('menuMask'));
    document.documentElement.classList.remove('sheet-open');
    document.body.classList.remove('sheet-open');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  $('grid').addEventListener('click', function (e) { var b = e.target.closest('.day'); if (b && b.dataset.k) openEdit(b.dataset.k); });
  $('typeSeg').addEventListener('click', function (e) { if (e.target.dataset.t) setType(e.target.dataset.t); });
  ['eIn', 'eOut', 'eNext'].forEach(function (id) { $(id).addEventListener('input', preview); $(id).addEventListener('change', preview); });
  $('eCancel').onclick = closeSheets;
  $('eClear').onclick = function () { delete records[editing]; save(); sync.markDirty(editing, true); closeSheets(); render(); toast('已清空'); };
  $('eSave').onclick = function () {
    if (editType !== 'work') records[editing] = { type: editType };
    else {
      var e = readEdit();
      if (e.in == null && e.out == null) delete records[editing];
      else {
        if (e.in == null) return toast('请填写上班时间');
        if (e.out != null && e.out <= e.in) return toast('下班需晚于上班');
        records[editing] = { type: 'work', in: e.in, out: e.out };
      }
    }
    save(); sync.markDirty(editing, !records[editing]); closeSheets(); render(); toast('已保存');
  };
  [$('editMask'), $('menuMask')].forEach(function (m) { m.addEventListener('click', function (e) { if (e.target === m) closeSheets(); }); });

  $('prevM').onclick = function () { view.setMonth(view.getMonth() - 1); renderCal(); };
  $('nextM').onclick = function () { view.setMonth(view.getMonth() + 1); renderCal(); };

  // 数据与云同步
  $('menuBtn').onclick = function () {
    var c = sync.getCfg();
    $('syncRepo').value = c.repo;
    $('syncToken').value = c.token;
    $('syncConfig').hidden = true;
    $('syncCfgToggle').textContent = sync.isConfigured() ? '修改配置' : '配置';
    updateSyncUI(sync.getStatus());
    openSheet($('menuMask'));
  };
  $('menuClose').onclick = closeSheets;
  $('syncCfgToggle').onclick = function () {
    var cfgEl = $('syncConfig');
    cfgEl.hidden = !cfgEl.hidden;
    $('syncCfgToggle').textContent = cfgEl.hidden ? (sync.isConfigured() ? '修改配置' : '配置') : '收起';
  };
  $('syncSaveBtn').onclick = function () {
    sync.saveCfg({ repo: $('syncRepo').value, token: $('syncToken').value });
    $('syncConfig').hidden = true;
    $('syncCfgToggle').textContent = sync.isConfigured() ? '修改配置' : '配置';
    toast('云同步配置已保存');
  };
  $('syncNowBtn').onclick = function () {
    var cfgEl = $('syncConfig');
    if (!cfgEl.hidden) {
      sync.saveCfg({ repo: $('syncRepo').value, token: $('syncToken').value });
      cfgEl.hidden = true;
      $('syncCfgToggle').textContent = sync.isConfigured() ? '修改配置' : '配置';
    }
    if (!sync.isConfigured()) {
      cfgEl.hidden = false;
      $('syncCfgToggle').textContent = '收起';
      return toast('请先填写仓库和 Token');
    }
    sync.sync('manual').then(function (r) { toast(r.msg); });
  };

  function download(name, text, type) {
    var blob = new Blob([text], { type: type }), file;
    try { file = new File([blob], name, { type: type }); } catch (e) {}
    // iOS 独立模式下优先调起系统分享面板（可存到「文件」）
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(function () {}); return;
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  var stamp = function () { return C.dateKey(new Date()); };
  $('csvBtn').onclick = function () {
    var rows = [['日期', '星期', '类型', '上班', '下班', '午休扣除(分)', '净工时(h)', '加班', '备注']];
    Object.keys(records).sort().forEach(function (k) {
      var r = records[k], i = C.dayInfo(r), p = k.split('-'), w = '日一二三四五六'[new Date(+p[0], p[1] - 1, +p[2]).getDay()];
      var type = r.type === 'leave' ? '请假' : r.type === 'off' ? '调休' : '上班';
      rows.push([k, '周' + w, type, r.in != null ? C.fmtMin(r.in) : '', r.out != null ? C.fmtMin(r.out) : '',
        i.status === 'done' ? C.lunchDeduct(r.in, r.out) : '', i.status === 'done' ? (i.net / 60).toFixed(2) : '',
        i.ot ? '是' : '', i.short ? '不足7.5h' : i.late ? '晚于09:30' : '']);
    });
    download('工时_' + stamp() + '.csv', '\ufeff' + rows.map(function (r) { return r.join(','); }).join('\r\n'), 'text/csv');
  };
  $('bakBtn').onclick = function () {
    download('工时备份_' + stamp() + '.json', JSON.stringify({ app: 'xiaoqian', v: 1, records: records }, null, 1), 'application/json');
  };
  $('restoreInput').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var d = JSON.parse(rd.result), recs = d.records || d;
        if (typeof recs !== 'object') throw 0;
        if (!confirm('将合并备份中的 ' + Object.keys(recs).length + ' 条记录（同日以备份为准），继续？')) return;
        Object.assign(records, recs); save(); sync.markAllDirty(Object.keys(recs)); render(); closeSheets(); toast('恢复成功');
      } catch (err) { toast('备份文件无法识别'); }
      e.target.value = '';
    };
    rd.readAsText(f);
  };

  render();
  updateSyncUI(sync.getStatus());
  setInterval(renderToday, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    var registerSW = function () {
      var hadCtrl = !!navigator.serviceWorker.controller, refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadCtrl || refreshing) return;
        refreshing = true; location.reload();
      });
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update(); });
      });
    };
    if (document.readyState === 'complete') registerSW();
    else window.addEventListener('load', registerSW);
  }
})();
