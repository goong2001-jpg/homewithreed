// '기록 없을 때 알림' 규칙 테스트.  실행: node --test couple-budget/dev/remind-rule.test.mjs
// 규칙 파일은 서비스워커가 그대로 읽는 public/remind-rule.js 다 (복사본이 아니다).
// 시각은 모두 이 기계의 현지 시간으로 만든다 — 규칙도 폰의 현지 시간으로 판단하기 때문.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../public/remind-rule.js');

const HOUR = 3600e3;
/** 2026-12-{d} {h}:{m} (현지 시간) */
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const on = last => ({ enabled: true, lastActivityAt: last });

test('꺼져 있으면 보내지 않는다', () => {
  assert.deepEqual(R.decide({ enabled: false, lastActivityAt: at(1, 9) }, {}, at(4, 12)),
    { send: false, reason: 'off' });
  assert.equal(R.decide(undefined, undefined, at(4, 12)).reason, 'off');
});

test('이 폰에서 한 번도 기록한 적이 없으면 보내지 않는다', () => {
  assert.equal(R.decide({ enabled: true }, {}, at(4, 12)).reason, 'never');
});

test('마지막 기록 뒤 24시간이 안 됐으면 보내지 않는다', () => {
  assert.equal(R.decide(on(at(3, 20)), {}, at(4, 19, 59)).reason, 'recent');
});

test('24시간이 지나면 보낸다 — 하루 넘게', () => {
  const d = R.decide(on(at(3, 10)), {}, at(4, 10));
  assert.equal(d.send, true);
  assert.equal(d.title, '하루 넘게 가계부 기록이 없어요');
  assert.match(d.body, /안 썼어요/);
});

test('달력으로 이틀 이상이면 며칠째인지 말한다', () => {
  assert.equal(R.decide(on(at(1, 20)), {}, at(3, 12)).title, '2일째 가계부 기록이 없어요');
  assert.equal(R.decide(on(at(1, 20)), {}, at(5, 12)).title, '4일째 가계부 기록이 없어요');
});

test('낮(9시 이상 21시 미만)에만 보낸다 — 크롬이 새벽에 깨워도 조용히', () => {
  const last = at(1, 12);
  assert.equal(R.decide(on(last), {}, at(3, 8, 59)).reason, 'quiet');
  assert.equal(R.decide(on(last), {}, at(3, 9)).send, true);
  assert.equal(R.decide(on(last), {}, at(3, 20, 59)).send, true);
  assert.equal(R.decide(on(last), {}, at(3, 21)).reason, 'quiet');
  assert.equal(R.decide(on(last), {}, at(3, 3)).reason, 'quiet');
});

test('하루에 한 번만 — 오늘 이미 보냈으면 다시 안 보낸다', () => {
  const last = at(1, 12);
  assert.equal(R.decide(on(last), { lastNotifiedAt: at(3, 10) }, at(3, 18)).reason, 'today');
  // 다음 날에는 다시 보낸다
  assert.equal(R.decide(on(last), { lastNotifiedAt: at(3, 10) }, at(4, 10)).send, true);
});

test('기록하면 바로 멈춘다 — 알림 받은 뒤 적으면 다음 날 안 온다', () => {
  const notified = { lastNotifiedAt: at(3, 10) };
  assert.equal(R.decide(on(at(3, 11)), notified, at(4, 10)).reason, 'recent');
});

test('7일 넘게 비면 그만 조른다', () => {
  assert.equal(R.decide(on(at(1, 12)), {}, at(8, 12)).send, true);          // 딱 7일
  assert.equal(R.decide(on(at(1, 12)), {}, at(8, 12) + HOUR).reason, 'gave-up');
});

test('시계가 뒤로 가도 터지지 않는다', () => {
  assert.equal(R.decide(on(at(5, 12)), {}, at(4, 12)).reason, 'recent');
});

test('깨진 값이 들어와도 보내지 않는다', () => {
  assert.equal(R.decide({ enabled: true, lastActivityAt: 'abc' }, {}, at(4, 12)).reason, 'never');
  assert.equal(R.decide(on(at(1, 12)), { lastNotifiedAt: 'x' }, at(4, 12)).send, true);
});

test('서비스워커·앱과 맞춰야 하는 이름', () => {
  // src/utils/remind.ts 의 REMIND_TAG 와 같아야 한다
  assert.equal(R.TAG, 'couple-budget-remind');
});
