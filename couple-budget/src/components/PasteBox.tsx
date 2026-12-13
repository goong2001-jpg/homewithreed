import React, { useState } from 'react';
import { CATEGORIES, Expense, ExpenseCategory, Person } from '../types';
import { dateLabel, won } from '../utils/format';
import { alreadyRecorded, guessCategory, parseMany, parseSms } from '../utils/smsParse';

export interface PastedExpense {
  amount: number;
  content: string;
  date: string;
  /** 짐작이 안 되면 없다 — 화면에 골라져 있던 카테고리를 그대로 둔다 */
  category?: ExpenseCategory;
}

export interface ManyExpenseInput {
  date: string; amount: number; category: ExpenseCategory; content: string; personId: string;
}

interface Props {
  /** 전에 적은 지출 — 같은 가게 이름이면 그때 고른 카테고리를 다시 쓴다. 이미 적은 것 찾기에도 쓴다 */
  history: Expense[];
  persons: Person[];
  /** 이 폰 주인 — 여러 건 저장 때 '누가'의 기본값 */
  defaultPersonId?: string;
  onFill: (item: PastedExpense) => void;
  /** 여러 건을 한 번에 저장 (v25) */
  onSaveMany: (items: ManyExpenseInput[]) => void;
}

/** 여러 건 목록의 한 줄 */
interface Row {
  key: number;
  amount: number;
  content: string;
  date: string;
  hasDate: boolean;
  category: ExpenseCategory;
  /** 가게 이름으로 카테고리를 짐작했는지 (못 했으면 '기타'로 두고 확인하라고 알린다) */
  guessed: boolean;
  checked: boolean;
  /** 체크를 꺼 둔 이유 — 이미 적은 것 / 같은 문자 두 번 / 취소된 결제 */
  why?: 'dup' | 'repeated' | 'canceled';
}

const WHY_TEXT: Record<NonNullable<Row['why']>, string> = {
  dup: '이미 적은 것 같아요',
  repeated: '같은 문자를 두 번 붙여넣었어요',
  canceled: '취소 문자가 같이 있어요',
};

/**
 * 입력 탭 — 카드 문자·알림을 붙여넣으면 금액·가게·날짜·카테고리 칸을 채워준다 (v21).
 * 채우기만 하고 저장은 사용자가 확인한 뒤 누른다. 직접 입력은 예전 그대로 된다.
 * 여러 건을 한꺼번에 붙여넣으면 목록으로 보여주고, 체크한 것만 한 번에 저장한다 (v25).
 * 이미 적은 것·두 번 붙여넣은 것·취소된 결제는 체크를 꺼 둔다 (막지는 않는다).
 * 붙여넣은 글은 이 폰 밖으로 나가지 않고 저장하지도 않는다 (utils/smsParse.ts).
 */
export default function PasteBox({
  history, persons, defaultPersonId, onFill, onSaveMany,
}: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  /** 여러 건을 붙여넣었을 때의 목록. null 이면 예전처럼 한 건 채우기 */
  const [rows, setRows] = useState<Row[] | null>(null);
  const sortedPersons = [...persons].sort((a, b) => a.order - b.order);
  const [personId, setPersonId] = useState(
    defaultPersonId && persons.some(p => p.id === defaultPersonId) ? defaultPersonId : sortedPersons[0]?.id ?? 'p1',
  );

  function apply(raw: string) {
    // 여러 건이면 목록으로 보여주고 확인 뒤 한 번에 저장한다 (v25)
    const many = parseMany(raw);
    if (many.items.length >= 2 || (many.items.length === 1 && many.cancelCount + many.failedCount > 0)) {
      setRows(many.items.map((it, i) => {
        const guess = guessCategory(it.content, history);
        const why: Row['why'] = it.canceled ? 'canceled' : it.repeated ? 'repeated'
          : alreadyRecorded(it, history) ? 'dup' : undefined;
        return {
          key: i, amount: it.amount, content: it.content, date: it.date, hasDate: it.hasDate,
          category: guess ?? '기타', guessed: guess !== null, checked: !why, why,
        };
      }));
      const skipped = [
        many.cancelCount ? `취소 문자 ${many.cancelCount}건` : '',
        many.failedCount ? `금액을 못 찾은 글 ${many.failedCount}건` : '',
      ].filter(Boolean).join(' · ');
      setNote(skipped ? { tone: 'bad', text: `${skipped}은 넣지 않았어요.` } : null);
      setText('');
      return;
    }
    setRows(null);
    const r = parseSms(raw);
    if (!r.ok) {
      setNote({
        tone: 'bad',
        text: r.reason === 'cancel' ? '취소 문자라서 채우지 않았어요.'
          : r.reason === 'noAmount' ? '금액을 찾지 못했어요. 아래에 직접 적어주세요.'
          : '문자를 붙여넣어 주세요.',
      });
      return;
    }
    const p = r.parsed;
    const category = guessCategory(p.content, history) ?? undefined;
    onFill({ amount: p.amount, content: p.content, date: p.date, category });
    setNote({
      tone: 'ok',
      text: [
        won(p.amount),
        p.content || '가게 이름은 못 찾았어요',
        p.hasDate ? dateLabel(p.date) : '날짜가 없어 오늘로',
        category ?? '카테고리는 직접 골라주세요',
      ].join(' · ') + ' — 아래에서 확인하고 저장하세요.',
    });
    setText('');
  }

  /** 클립보드를 바로 읽는다 — 브라우저가 막으면(권한·아이폰 등) 칸에 직접 붙여넣게 안내한다 */
  async function fromClipboard() {
    try {
      const raw = await navigator.clipboard.readText();
      if (raw && raw.trim()) { apply(raw); return; }
      setNote({ tone: 'bad', text: '복사한 글이 없어요. 문자를 먼저 복사해 주세요.' });
    } catch {
      setNote({ tone: 'bad', text: '바로 가져오지 못했어요. 아래 칸을 길게 눌러 붙여넣어 주세요.' });
    }
  }

  if (!open) {
    return (
      <div style={{ padding: '14px 16px 0' }}>
        <button
          onClick={() => setOpen(true)}
          style={{
            width: '100%', padding: '12px 14px', borderRadius: 14, cursor: 'pointer',
            border: '1px dashed #D1D6DB', background: '#fff', color: '#4E5968',
            fontSize: 13.5, fontWeight: 600, textAlign: 'left',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}
        >
          <span>카드 문자·알림 붙여넣어서 채우기</span>
          <span style={{ color: '#B0B8C1', fontSize: 12, fontWeight: 500 }}>열기</span>
        </button>
      </div>
    );
  }

  if (rows) {
    const picked = rows.filter(r => r.checked);
    const total = picked.reduce((s, r) => s + r.amount, 0);
    const update = (key: number, patch: Partial<Row>) =>
      setRows(rs => rs && rs.map(r => (r.key === key ? { ...r, ...patch } : r)));
    return (
      <div style={{ padding: '14px 16px 0' }}>
        <div style={{ background: '#fff', borderRadius: 14, padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#191F28' }}>
              문자 {rows.length}건을 찾았어요
            </span>
            <button
              onClick={() => { setRows(null); setNote(null); }}
              style={{ background: 'none', border: 'none', color: '#8B95A1', fontSize: 12, cursor: 'pointer', padding: 0 }}
            >
              다시 붙여넣기
            </button>
          </div>
          <div style={{ fontSize: 12, color: '#8B95A1', marginBottom: 10, lineHeight: 1.6 }}>
            맞는지 보고 저장하세요. 카테고리는 눌러서 바꿀 수 있어요.
          </div>

          {rows.map(r => (
            <div
              key={r.key}
              style={{
                display: 'flex', gap: 10, alignItems: 'flex-start',
                padding: '11px 0', borderTop: '1px solid #F2F4F6',
                opacity: r.checked ? 1 : 0.55,
              }}
            >
              <input
                type="checkbox"
                checked={r.checked}
                onChange={e => update(r.key, { checked: e.target.checked })}
                aria-label={`${r.content || '가게 이름 없음'} ${won(r.amount)} 저장`}
                style={{ width: 20, height: 20, marginTop: 2, accentColor: '#12B76A', flexShrink: 0 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{
                    fontSize: 14, fontWeight: 600, color: '#191F28',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {r.content || '가게 이름 없음'}
                  </span>
                  <span style={{ fontSize: 14.5, fontWeight: 700, color: '#191F28', flexShrink: 0 }}>
                    {won(r.amount)}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: '#8B95A1' }}>
                    {r.hasDate ? dateLabel(r.date) : '날짜 없음 → 오늘'}
                  </span>
                  <select
                    value={r.category}
                    onChange={e => update(r.key, { category: e.target.value as ExpenseCategory, guessed: true })}
                    aria-label={`${r.content || '이 줄'} 카테고리`}
                    style={{
                      fontSize: 12.5, padding: '3px 6px', borderRadius: 8, background: '#fff', color: '#4E5968',
                      border: `1px solid ${r.guessed ? '#E5E8EB' : '#F59F00'}`,
                    }}
                  >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {!r.guessed && <span style={{ fontSize: 11.5, color: '#F59F00' }}>카테고리 확인</span>}
                </div>
                {r.why && (
                  <div style={{ fontSize: 11.5, color: '#F59F00', marginTop: 4 }}>
                    {WHY_TEXT[r.why]} — 그래도 넣으려면 체크하세요
                  </div>
                )}
              </div>
            </div>
          ))}

          {sortedPersons.length > 1 && (
            <div style={{ borderTop: '1px solid #F2F4F6', paddingTop: 11 }}>
              <div style={{ fontSize: 12.5, color: '#4E5968', fontWeight: 600, marginBottom: 7 }}>누가 썼나요?</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {sortedPersons.map(p => {
                  const on = personId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setPersonId(p.id)}
                      aria-pressed={on}
                      style={{
                        padding: '7px 13px', borderRadius: 18, cursor: 'pointer', fontSize: 13,
                        border: `1.5px solid ${on ? p.color : '#E5E8EB'}`,
                        background: on ? `${p.color}14` : '#fff',
                        color: on ? p.color : '#4E5968', fontWeight: on ? 700 : 500,
                      }}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {note && (
            <div role="status" style={{
              marginTop: 10, padding: '9px 12px', borderRadius: 10, fontSize: 12.5, lineHeight: 1.6,
              background: '#FFEEF0', color: '#D22030',
            }}>
              {note.text}
            </div>
          )}

          <button
            onClick={() => {
              onSaveMany(picked.map(r => ({
                date: r.date, amount: r.amount, category: r.category,
                // 가게 이름을 못 찾았으면 한 건 저장과 같이 카테고리 이름을 내용으로
                content: r.content || r.category, personId,
              })));
              setRows(null); setNote(null); setOpen(false);
            }}
            disabled={!picked.length}
            style={{
              width: '100%', marginTop: 12, padding: 14, borderRadius: 14, border: 'none',
              cursor: picked.length ? 'pointer' : 'default',
              background: picked.length ? '#12B76A' : '#F2F4F6',
              color: picked.length ? '#fff' : '#B0B8C1', fontSize: 15, fontWeight: 700,
            }}
          >
            {picked.length ? `${picked.length}건 저장 · 합계 ${won(total)}` : '저장할 것을 골라주세요'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '14px 16px 0' }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#191F28' }}>카드 문자·알림 붙여넣기</span>
          <button
            onClick={() => { setOpen(false); setNote(null); }}
            style={{ background: 'none', border: 'none', color: '#8B95A1', fontSize: 12, cursor: 'pointer', padding: 0 }}
          >
            닫기
          </button>
        </div>
        <textarea
          id="paste-sms"
          value={text}
          onChange={e => setText(e.target.value)}
          onPaste={e => {
            // 붙여넣는 순간 바로 채운다 — 버튼을 한 번 덜 누른다
            const raw = e.clipboardData.getData('text');
            if (raw && raw.trim()) { e.preventDefault(); apply(raw); }
          }}
          placeholder="카드 결제 문자나 알림을 복사해서 여기에 붙여넣으세요. 여러 건을 한꺼번에 붙여넣어도 돼요"
          rows={3}
          style={{
            width: '100%', padding: '10px 12px', border: '1.5px solid #E5E8EB', borderRadius: 12,
            fontSize: 14, boxSizing: 'border-box', outline: 'none', resize: 'vertical',
            fontFamily: 'inherit', color: '#191F28',
          }}
        />
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button
            onClick={fromClipboard}
            style={{
              flex: 1, padding: '11px 6px', borderRadius: 12, border: 'none', cursor: 'pointer',
              background: '#E8F8F0', color: '#0E9F5B', fontSize: 13, fontWeight: 700,
            }}
          >
            복사한 글 바로 가져오기
          </button>
          <button
            onClick={() => apply(text)}
            disabled={!text.trim()}
            style={{
              flex: '0 0 84px', padding: '11px 6px', borderRadius: 12, border: 'none',
              cursor: text.trim() ? 'pointer' : 'default',
              background: text.trim() ? '#12B76A' : '#F2F4F6',
              color: text.trim() ? '#fff' : '#B0B8C1', fontSize: 13, fontWeight: 700,
            }}
          >
            채우기
          </button>
        </div>
        {note && (
          <div
            role="status"
            style={{
              marginTop: 10, padding: '9px 12px', borderRadius: 10, fontSize: 12.5, lineHeight: 1.6,
              background: note.tone === 'ok' ? '#E8F8F0' : '#FFEEF0',
              color: note.tone === 'ok' ? '#0E9F5B' : '#D22030',
            }}
          >
            {note.text}
          </div>
        )}
        <div style={{ fontSize: 11.5, color: '#B0B8C1', marginTop: 8, lineHeight: 1.6 }}>
          붙여넣은 글은 이 폰 안에서만 읽고, 어디에도 보내거나 남기지 않아요.
        </div>
      </div>
    </div>
  );
}
