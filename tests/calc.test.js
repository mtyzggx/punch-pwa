/* 运行方式：
 *  1) macOS 终端：sh tests/run.sh   （使用系统自带 JavaScriptCore，无需 Node）
 *  2) 浏览器打开 tests/test.html */
(function (g) {
  var C = g.Calc, pass = 0, fail = 0, logs = [];
  function H(h, m) { return h * 60 + (m || 0); }
  function eq(name, got, exp) {
    if (JSON.stringify(got) === JSON.stringify(exp)) { pass++; logs.push('✓ ' + name); }
    else { fail++; logs.push('✗ ' + name + '  期望 ' + JSON.stringify(exp) + ' 实际 ' + JSON.stringify(got)); }
  }

  // 午休重叠
  eq('全天覆盖午休扣 90 分钟', C.lunchDeduct(H(9), H(18)), 90);
  eq('上午下班不扣', C.lunchDeduct(H(8, 30), H(11, 50)), 0);
  eq('12:30 下班扣 30', C.lunchDeduct(H(9), H(12, 30)), 30);
  eq('13:00 上班扣 30', C.lunchDeduct(H(13), H(18)), 30);
  eq('午休内打卡全部扣', C.lunchDeduct(H(12, 10), H(13, 20)), 70);
  eq('13:30 后上班不扣', C.lunchDeduct(H(13, 30), H(20)), 0);
  eq('边界 12:00 下班不扣', C.lunchDeduct(H(9), H(12)), 0);

  // 净工时
  eq('09:00-18:00 = 7.5h', C.netMinutes(H(9), H(18)), 450);
  eq('08:30-17:30 = 7.5h', C.netMinutes(H(8, 30), H(17, 30)), 450);
  eq('09:30-18:00 = 7h', C.netMinutes(H(9, 30), H(18)), 420);
  eq('缺下班 = 0', C.netMinutes(H(9), null), 0);
  eq('下班早于上班 = 0', C.netMinutes(H(18), H(9)), 0);
  eq('跨午夜 09:00-次日01:00', C.netMinutes(H(9), H(25)), 16 * 60 - 90);

  // 加班
  eq('20:30 整不算加班', C.isOvertime(H(20, 30)), false);
  eq('20:31 算加班', C.isOvertime(H(20, 31)), true);
  eq('次日 00:30 算加班', C.isOvertime(H(24, 30)), true);
  eq('09:31 迟到提示', C.isLate(H(9, 31)), true);
  eq('09:30 不提示', C.isLate(H(9, 30)), false);

  // 打卡归属
  var recs = {};
  eq('早上首次打卡=上班', C.resolvePunch(new Date(2026, 11, 10, 9, 5), recs), { key: '2026-12-10', field: 'in', minutes: 545 });
  recs['2026-12-10'] = { in: 545 };
  eq('晚上再打卡=下班', C.resolvePunch(new Date(2026, 11, 10, 19, 0), recs), { key: '2026-12-10', field: 'out', minutes: 1140 });
  eq('凌晨 01:20 归属前一日下班', C.resolvePunch(new Date(2026, 11, 11, 1, 20), recs), { key: '2026-12-10', field: 'out', minutes: 1440 + 80 });
  eq('跨月凌晨归属上月末', C.resolvePunch(new Date(2027, 0, 1, 2, 0), { '2026-12-31': { in: 540 } }), { key: '2026-12-31', field: 'out', minutes: 1560 });
  eq('凌晨但前日未上班=今日上班', C.resolvePunch(new Date(2026, 11, 12, 4, 0), {}), { key: '2026-12-12', field: 'in', minutes: 240 });
  eq('05:00 后不再归属前日', C.resolvePunch(new Date(2026, 11, 11, 5, 0), recs).key, '2026-12-11');

  // 统计
  var r2 = {
    '2026-12-07': { in: H(9), out: H(18) },          // 7.5
    '2026-12-08': { in: H(9), out: H(21) },          // 10.5 加班
    '2026-12-09': { type: 'leave' },
    '2026-12-10': { in: H(9), out: H(25) },          // 14.5 加班
    '2026-12-11': { in: H(9) }                       // 未完成
  };
  var s = C.stats(C.weekKeys('2026-12-09'), r2);
  eq('周统计天数(请假不入分母)', s.days, 3);
  eq('周平均工时', s.avg, (450 + 630 + 870) / 3);
  eq('周加班天数', s.ot, 2);
  eq('周请假/调休', s.leave, 1);
  eq('周从周一开始', C.weekKeys('2026-12-13')[0], '2026-12-07');
  eq('月天数', C.monthKeys(2026, 1).length, 28);

  var summary = '\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '  ❌ 有失败' : '  ✅ 全部通过');
  g.__testResult = { pass: pass, fail: fail, text: logs.join('\n') + summary };
})(typeof globalThis !== 'undefined' ? globalThis : this);
