/* 纯计算逻辑：无 DOM 依赖，浏览器与测试共用。
 * 时间统一用「相对工作日 00:00 的分钟数」表示；跨午夜下班 > 1440。 */
(function (g) {
  var LUNCH_S = 12 * 60, LUNCH_E = 13 * 60 + 30;
  var FLEX_S = 8 * 60 + 30, FLEX_E = 9 * 60 + 30;
  var MIN_WORK = 7.5 * 60, OT_AFTER = 20 * 60 + 30;
  var CUTOFF = 5 * 60; // 凌晨 05:00 前的打卡归属前一工作日

  function overlap(a1, a2, b1, b2) { return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1)); }

  function lunchDeduct(inM, outM) {
    // 跨天时第二天的午休也考虑（极端情况）
    return overlap(inM, outM, LUNCH_S, LUNCH_E) + overlap(inM, outM, LUNCH_S + 1440, LUNCH_E + 1440);
  }

  function netMinutes(inM, outM) {
    if (inM == null || outM == null || outM <= inM) return 0;
    return outM - inM - lunchDeduct(inM, outM);
  }

  function isOvertime(outM) { return outM != null && outM >= OT_AFTER; }
  function isLate(inM) { return inM != null && inM > FLEX_E; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(key, n) {
    var p = key.split('-'); var d = new Date(+p[0], p[1] - 1, +p[2] + n); return dateKey(d);
  }
  function fmtMin(m) { // 分钟 -> "HH:MM"，跨天显示 "次日 HH:MM"
    if (m == null) return '--:--';
    var nd = m >= 1440; m = m % 1440;
    return (nd ? '次日 ' : '') + pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function parseHM(s) { var p = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return p ? (+p[1]) * 60 + (+p[2]) : null; }
  function fmtHours(m) { return (m / 60).toFixed(2).replace(/\.?0+$/, '') ; }

  /* 打卡：给定当前时间与记录表，返回 {key, field, minutes}
   * 规则：凌晨 05:00 前，若前一工作日已上班，则视为前一日下班（+1440）。
   * 否则今天：未上班->上班；已上班->下班（可重复覆盖为最新）。 */
  function resolvePunch(now, records) {
    var today = dateKey(now), m = now.getHours() * 60 + now.getMinutes();
    if (m < CUTOFF) {
      var y = addDays(today, -1), yr = records[y];
      if (yr && yr.in != null && (yr.out == null || yr.out >= OT_AFTER) && (!yr.type || yr.type === 'work')) {
        return { key: y, field: 'out', minutes: m + 1440 };
      }
    }
    var r = records[today];
    if (!r || r.in == null || (r.type && r.type !== 'work')) return { key: today, field: 'in', minutes: m };
    return { key: today, field: 'out', minutes: m };
  }

  function dayInfo(r) {
    if (!r) return { status: 'none' };
    if (r.type === 'leave' || r.type === 'off') return { status: r.type };
    if (r.in == null) return { status: 'none' };
    if (r.out == null) return { status: 'working', late: isLate(r.in) };
    var net = netMinutes(r.in, r.out);
    return { status: 'done', net: net, ot: isOvertime(r.out), short: net < MIN_WORK, late: isLate(r.in) };
  }

  /* 统计一组日期 key：平均工时只计完成的工作日（请假/调休不入分母） */
  function stats(keys, records) {
    var sum = 0, n = 0, ot = 0, leave = 0;
    keys.forEach(function (k) {
      var i = dayInfo(records[k]);
      if (i.status === 'done') { sum += i.net; n++; if (i.ot) ot++; }
      else if (i.status === 'leave' || i.status === 'off') leave++;
    });
    return { days: n, avg: n ? sum / n : 0, total: sum, ot: ot, leave: leave };
  }

  function weekKeys(key) { // 周一为一周开始
    var p = key.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]);
    var mon = addDays(key, -((d.getDay() + 6) % 7)), out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(mon, i));
    return out;
  }
  function monthKeys(y, mo) { // mo: 0-11
    var n = new Date(y, mo + 1, 0).getDate(), out = [];
    for (var i = 1; i <= n; i++) out.push(y + '-' + pad(mo + 1) + '-' + pad(i));
    return out;
  }

  g.Calc = {
    LUNCH_S: LUNCH_S, LUNCH_E: LUNCH_E, FLEX_S: FLEX_S, FLEX_E: FLEX_E, MIN_WORK: MIN_WORK, OT_AFTER: OT_AFTER,
    overlap: overlap, lunchDeduct: lunchDeduct, netMinutes: netMinutes, isOvertime: isOvertime, isLate: isLate,
    dateKey: dateKey, addDays: addDays, fmtMin: fmtMin, parseHM: parseHM, fmtHours: fmtHours,
    resolvePunch: resolvePunch, dayInfo: dayInfo, stats: stats, weekKeys: weekKeys, monthKeys: monthKeys
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
