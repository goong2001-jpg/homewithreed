/*
 * '기록 없을 때 알림' 규칙 (v24) — 보낼지 말지를 정하는 순수 함수.
 *
 * 서비스워커(sw.js)가 importScripts 로 읽고, dev/remind-rule.test.mjs 가 node 에서 시험한다.
 * 빌드(webpack)를 거치지 않는 파일이라 옛 문법(var·function)으로 쓴다.
 *
 * 규칙:
 *   - 켜져 있고, 이 폰에서 한 번이라도 기록한 적이 있을 때만
 *   - 마지막 기록 뒤 24시간이 지났으면
 *   - 낮(9시 이상 21시 미만)에만 — 크롬이 새벽에 깨워도 보내지 않는다
 *   - 하루에 한 번만
 *   - 7일 넘게 비면 그만 조른다 (안 쓰기로 한 걸 수도 있다)
 * '기록' = 이 폰에서 쓴 돈·수입·경조사를 저장했거나 '안 썼어요'를 누른 것.
 * 상대 폰에서 넘어온 기록은 세지 않는다 (이 폰 주인이 적었는지가 궁금한 것이라서).
 */
(function (root) {
  'use strict';

  var HOUR = 60 * 60 * 1000;
  var DAY = 24 * HOUR;

  var R = {
    TAG: 'couple-budget-remind',
    AFTER_MS: DAY,
    FROM_HOUR: 9,
    TO_HOUR: 21,
    GIVE_UP_DAYS: 7,
  };

  function dayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  /** 달력으로 며칠 차이인지 (시각은 무시) */
  function calendarDays(fromMs, toMs) {
    var a = new Date(fromMs); a.setHours(0, 0, 0, 0);
    var b = new Date(toMs); b.setHours(0, 0, 0, 0);
    return Math.round((b.getTime() - a.getTime()) / DAY);
  }

  /**
   * @param state    앱이 쓰는 값 { enabled, lastActivityAt }
   * @param notified 서비스워커가 쓰는 값 { lastNotifiedAt }
   * @param now      지금 (ms)
   * @returns { send: false, reason } 또는 { send: true, title, body }
   */
  R.decide = function (state, notified, now) {
    state = state || {};
    notified = notified || {};
    if (!state.enabled) return { send: false, reason: 'off' };

    var last = Number(state.lastActivityAt) || 0;
    if (!last) return { send: false, reason: 'never' };

    var gap = now - last;
    if (gap < R.AFTER_MS) return { send: false, reason: 'recent' };
    if (gap > R.GIVE_UP_DAYS * DAY) return { send: false, reason: 'gave-up' };

    var hour = new Date(now).getHours();
    if (hour < R.FROM_HOUR || hour >= R.TO_HOUR) return { send: false, reason: 'quiet' };

    var sent = Number(notified.lastNotifiedAt) || 0;
    if (sent && dayKey(sent) === dayKey(now)) return { send: false, reason: 'today' };

    var days = calendarDays(last, now);
    return {
      send: true,
      title: days >= 2 ? days + '일째 가계부 기록이 없어요' : '하루 넘게 가계부 기록이 없어요',
      body: "쓴 돈이 있으면 적어 주세요. 안 쓴 날이면 '안 썼어요'만 눌러도 돼요.",
    };
  };

  root.CB_REMIND = R;
  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof self !== 'undefined' ? self : globalThis);
