/**
 * '기록 없을 때 알림' 앱 쪽 (v24). 보낼지 말지는 public/remind-rule.js, 띄우는 건 public/sw.js.
 *
 * 서버가 없다. 크롬이 설치된 앱의 서비스워커를 하루 한두 번 깨우면(Periodic Background Sync)
 * 서비스워커가 '이 폰에서 마지막으로 기록한 시각'을 보고 알림을 띄운다.
 * 여기서는 그 시각을 적어 두고, 켜고 끄고, 지금 이 폰에서 되는지를 알려준다.
 *
 * ⚠️ 이 폰에만 있는 값이다. 동기화·백업 파일에 넣지 않는다 (device.ts 와 같은 이유).
 *    값은 localStorage 가 아니라 캐시에 둔다 — 서비스워커는 localStorage 를 못 읽는다.
 *    이름·주소는 sw.js 의 REMIND_* 와 반드시 같아야 한다.
 */

export const REMIND_TAG = 'couple-budget-remind';
const REMIND_CACHE = 'couple-budget-remind';
/** 크롬이 이보다 자주 깨우지는 않는다 (실제 간격은 크롬이 정한다) */
const MIN_INTERVAL_MS = 12 * 60 * 60 * 1000;

export interface RemindState {
  enabled?: boolean;
  /** 이 폰에서 마지막으로 기록한 시각 (ms) */
  lastActivityAt?: number;
}

/**
 * 지금 이 폰에서 켤 수 있는지.
 * - ready: 켤 수 있다 (또는 이미 켜져 있다)
 * - needs-install: 크롬에서 앱으로 설치하고 그 아이콘으로 열어야 한다 (크롬이 설치된 앱만 깨운다)
 * - blocked: 알림이 막혀 있다 (폰 설정에서 풀어야 한다)
 * - no-worker: 서비스워커가 아직 없다 (처음 연 직후·개발 서버) — 새로고침하면 된다
 * - unsupported: 이 브라우저는 안 된다 (아이폰·일부 브라우저)
 */
export type RemindStatus = 'ready' | 'needs-install' | 'blocked' | 'no-worker' | 'unsupported';

interface PeriodicSyncManager {
  register(tag: string, opts: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
  getTags(): Promise<string[]>;
}
type RegWithSync = ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager };

const scopeUrl = () => new URL(`${process.env.PUBLIC_URL}/`, window.location.origin).href;
const stateUrl = () => `${scopeUrl()}__remind/state`;

function hasCaches(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

export async function readRemindState(): Promise<RemindState> {
  if (!hasCaches()) return {};
  try {
    const res = await (await caches.open(REMIND_CACHE)).match(stateUrl());
    return res ? ((await res.json()) as RemindState) : {};
  } catch {
    return {};
  }
}

async function writeRemindState(patch: Partial<RemindState>): Promise<RemindState> {
  const next = { ...(await readRemindState()), ...patch };
  if (hasCaches()) {
    const cache = await caches.open(REMIND_CACHE);
    await cache.put(stateUrl(), new Response(JSON.stringify(next), {
      headers: { 'content-type': 'application/json' },
    }));
  }
  return next;
}

/**
 * 이 폰에서 기록했다고 적어 둔다. 꺼져 있어도 적는다 — 나중에 켰을 때 기준이 맞도록.
 * 저장을 기다리지 않는다 (실패해도 기록 저장에는 아무 영향이 없다).
 */
export function markActivity(now: number = Date.now()): void {
  if (!hasCaches()) return;
  writeRemindState({ lastActivityAt: now }).catch(() => {});
}

function supported(): boolean {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'Notification' in window
    && typeof ServiceWorkerRegistration !== 'undefined'
    && 'periodicSync' in ServiceWorkerRegistration.prototype;
}

async function registration(): Promise<RegWithSync | undefined> {
  if (!('serviceWorker' in navigator)) return undefined;
  return (await navigator.serviceWorker.getRegistration(scopeUrl())) as RegWithSync | undefined;
}

async function periodicPermission(): Promise<PermissionState | 'unknown'> {
  try {
    const p = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName });
    return p.state;
  } catch {
    return 'unknown';
  }
}

export async function remindStatus(): Promise<RemindStatus> {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (!(await registration())) return 'no-worker';
  if ((await periodicPermission()) !== 'granted') return 'needs-install';
  return 'ready';
}

/** 켜져 있고 크롬에도 등록돼 있는지 */
export async function isRemindOn(): Promise<boolean> {
  const state = await readRemindState();
  if (!state.enabled) return false;
  const reg = await registration();
  try {
    return !!(await reg?.periodicSync?.getTags())?.includes(REMIND_TAG);
  } catch {
    return false;
  }
}

/**
 * 켠다. 버튼을 누른 그 자리에서 불러야 한다 — 알림 허락 창은 사용자가 누른 직후에만 뜬다.
 * 되면 'on', 안 되면 왜 안 되는지(RemindStatus)를 돌려준다.
 */
export async function enableRemind(now: number = Date.now()): Promise<'on' | RemindStatus> {
  if (!supported()) return 'unsupported';
  // 허락 창부터 띄운다 (다른 await 뒤로 미루면 크롬이 '사용자가 누른 게 아니'라고 막을 수 있다)
  const perm = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'blocked' : 'ready';

  const reg = await registration();
  if (!reg?.periodicSync) return 'no-worker';
  if ((await periodicPermission()) !== 'granted') return 'needs-install';
  try {
    await reg.periodicSync.register(REMIND_TAG, { minInterval: MIN_INTERVAL_MS });
  } catch {
    return 'needs-install';
  }
  const state = await readRemindState();
  // 처음 켤 때 기록한 적이 없으면 지금부터 센다 (켜자마자 '기록 없어요'가 오지 않게)
  await writeRemindState({ enabled: true, lastActivityAt: state.lastActivityAt ?? now });
  return 'on';
}

export async function disableRemind(): Promise<void> {
  await writeRemindState({ enabled: false });
  try { await (await registration())?.periodicSync?.unregister(REMIND_TAG); } catch { /* 이미 없음 */ }
}

/**
 * 앱을 열 때 한 번. 켜 둔 상태인데 크롬 쪽 등록이 사라졌으면(앱 재설치·데이터 정리 등) 다시 건다.
 * 허락이 없으면 아무것도 하지 않는다 (허락 창은 여기서 띄우지 않는다).
 */
export async function ensureRemind(): Promise<void> {
  try {
    const state = await readRemindState();
    if (!state.enabled || !supported() || Notification.permission !== 'granted') return;
    const reg = await registration();
    if (!reg?.periodicSync || (await periodicPermission()) !== 'granted') return;
    const tags = await reg.periodicSync.getTags();
    if (!tags.includes(REMIND_TAG)) {
      await reg.periodicSync.register(REMIND_TAG, { minInterval: MIN_INTERVAL_MS });
    }
  } catch { /* 알림이 안 걸려도 앱은 그대로 */ }
}

/** '미리 보기' — 지금 알림이 실제로 뜨는지 확인 (설정 화면 버튼) */
export async function previewRemind(): Promise<boolean> {
  try {
    const reg = await registration();
    if (!reg || Notification.permission !== 'granted') return false;
    await reg.showNotification('하루 넘게 가계부 기록이 없어요', {
      body: '이런 모양으로 알려드려요. (미리 보기)',
      tag: REMIND_TAG,
      icon: `${scopeUrl()}icon-192.png`,
      data: { url: scopeUrl() },
    });
    return true;
  } catch {
    return false;
  }
}
