import React, { useCallback, useEffect, useState } from 'react';
import {
  RemindStatus, disableRemind, enableRemind, isRemindOn, previewRemind,
  readRemindState, remindStatus,
} from '../utils/remind';

interface Props {
  cardStyle: React.CSSProperties;
}

/** 켤 수 없을 때 무엇을 하면 되는지 — 사용자 말로 */
const HELP: Record<Exclude<RemindStatus, 'ready'>, string> = {
  'needs-install':
    "크롬에서 앱으로 설치해야 켤 수 있어요. 크롬 오른쪽 위 ⋮ → '앱 설치'(또는 '홈 화면에 추가') → 홈 화면의 '하루수입' 아이콘으로 열고 다시 눌러 주세요.",
  blocked:
    '알림이 막혀 있어요. 폰 설정 → 애플리케이션 → 하루수입(또는 Chrome) → 알림을 켠 뒤 다시 눌러 주세요.',
  'no-worker': '앱을 한 번 새로고침한 뒤 다시 눌러 주세요.',
  unsupported: '이 브라우저에서는 안 돼요. 안드로이드 크롬으로 열어 주세요.',
};

function when(ms?: number): string {
  if (!ms) return '아직 없음';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${hh}:${mm}`;
}

/**
 * 설정 — 이 폰에서 하루 넘게 기록이 없으면 알림 (v24).
 * 이 폰에만 적용된다. 계산은 public/remind-rule.js, 켜고 끄기는 utils/remind.ts.
 */
export default function RemindCard({ cardStyle }: Props) {
  const [on, setOn] = useState(false);
  const [status, setStatus] = useState<RemindStatus | null>(null);
  const [last, setLast] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const refresh = useCallback(async () => {
    const [isOn, st, state] = await Promise.all([isRemindOn(), remindStatus(), readRemindState()]);
    setOn(isOn);
    setStatus(st);
    setLast(state.lastActivityAt);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function toggle() {
    setBusy(true);
    setNote('');
    try {
      if (on) {
        await disableRemind();
      } else {
        const r = await enableRemind();
        if (r !== 'on') setNote(r === 'ready' ? '알림을 허락해야 켤 수 있어요.' : HELP[r]);
      }
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function preview() {
    setNote(await previewRemind() ? '알림이 떴는지 위쪽을 확인해 보세요.' : '알림을 띄우지 못했어요.');
  }

  const help = !on && status && status !== 'ready' ? HELP[status] : '';

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: 15, color: '#191F28' }}>기록 없을 때 알림</h3>
          <div style={{ fontSize: 12.5, color: '#8B95A1', marginTop: 4, lineHeight: 1.6 }}>
            이 폰에서 하루 넘게 기록이 없으면 낮(오전 9시~밤 9시)에 한 번 알려줘요.
          </div>
        </div>
        <button
          role="switch"
          aria-checked={on}
          aria-label="기록 없을 때 알림"
          onClick={toggle}
          disabled={busy || status === 'unsupported'}
          style={{
            width: 52, height: 30, borderRadius: 15, border: 'none', flexShrink: 0,
            background: on ? '#12B76A' : '#E5E8EB', position: 'relative',
            cursor: busy ? 'wait' : 'pointer', opacity: status === 'unsupported' ? 0.5 : 1,
            transition: 'background 150ms',
          }}
        >
          <span style={{
            position: 'absolute', top: 3, left: on ? 25 : 3, width: 24, height: 24,
            borderRadius: '50%', background: '#fff', transition: 'left 150ms',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
          }} />
        </button>
      </div>

      {on && (
        <div style={{
          marginTop: 12, background: '#E8F8F0', borderRadius: 14, padding: '11px 12px',
          fontSize: 12.5, color: '#0E9F5B', lineHeight: 1.7,
        }}>
          켜져 있어요 · 이 폰 마지막 기록 <b>{when(last)}</b>
          <div style={{ color: '#4E5968', fontSize: 11.5, marginTop: 2 }}>
            언제 확인할지는 크롬이 정해서 몇 시간 늦게 올 수 있어요.
            배터리 절약 모드에서는 안 올 수도 있어요.
          </div>
          <button
            onClick={preview}
            style={{
              marginTop: 8, padding: '7px 12px', borderRadius: 14, cursor: 'pointer',
              border: '1px solid #12B76A', background: '#fff', color: '#0E9F5B',
              fontSize: 12.5, fontWeight: 600,
            }}
          >
            알림 미리 보기
          </button>
        </div>
      )}

      {(note || help) && (
        <div style={{
          marginTop: 12, background: '#F9FAFB', borderRadius: 14, padding: '11px 12px',
          fontSize: 12.5, color: '#4E5968', lineHeight: 1.7,
        }}>
          {note || help}
        </div>
      )}

      <div style={{ fontSize: 11.5, color: '#B0B8C1', marginTop: 10, lineHeight: 1.6 }}>
        이 폰에만 적용돼요. 배우자 폰은 그 폰에서 따로 켜야 해요. 기록 내용은 폰 밖으로 나가지 않아요.
      </div>
    </div>
  );
}
