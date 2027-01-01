import React, { useState } from 'react';
import { CATEGORIES, Expense, ExpenseCategory, Person } from '../types';
import { dateLabel, won } from '../utils/format';
import { Learned, alreadyRecorded, learnFromHistory, parseMany, parseSms } from '../utils/smsParse';

export interface PastedExpense {
  amount: number;
  content: string;
  date: string;
  /** 짐작이 안 되면 없다 — 화면에 골라져 있던 카테고리를 그대로 둔다 */
  category?: ExpenseCategory;
  /** 이 가게에서 지난번에 쓴 사람 (v26 — 기록으로 배운 것만) */
  personId?: string;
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
  personId: string;
  /** 카테고리를 어떻게 골랐나 — 지난 기록(same·similar)·가게 이름 글자(keyword)·못 함(null) */
  how: Learned['how'];
  /** 사용자가 이 줄을 직접 고쳤다 (그러면 '지난번처럼' 표시를 뗀다) */
  touched?: boolean;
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
  const ownerId = defaultPersonId && persons.some(p => p.id === defaultPersonId)
    ? defaultPersonId : sortedPersons[0]?.id ?? 'p1';
  /** 체크 안 한 줄이 있을 때 '저장하지 않고 넘어갈까요?'를 묻는 중 (v26) */
  const [askSkip, setAskSkip] = useState(false);
  /** '다시 붙여넣기'를 한 번 누른 상태 — 목록을 지우기 전에 한 번 더 묻는다 */
  const [askReset, setAskReset] = useState(false);
  const known = (id?: string) => !!id && persons.some(p => p.id === id);

  function apply(raw: string) {
    // 여러 건이면 목록으로 보여주고 확인 뒤 한 번에 저장한다 (v25)
    const many = parseMany(raw);
    if (many.items.length >= 2 || (many.items.length === 1 && many.cancelCount + many.failedCount > 0)) {
      setRows(many.items.map((it, i) => {
        // 지난 기록에서 배운다 — 같은 가게(다른 지점 포함)면 그때 카테고리·쓴 사람 (v26)
        const learned = learnFromHistory(it.content, history);
        const why: Row['why'] = it.canceled ? 'canceled' : it.repeated ? 'repeated'
          : alreadyRecorded(it, history) ? 'dup' : undefined;
        return {
          key: i, amount: it.amount, content: it.content, date: it.date, hasDate: it.hasDate,
          category: learned.category ?? '기타',
          personId: known(learned.personId) ? learned.personId! : ownerId,
          how: learned.how, checked: !why, why,
        };
      }));
      setAskSkip(false);
      setAskReset(false);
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
    const learned = learnFromHistory(p.content, history);
    const category = learned.category ?? undefined;
    onFill({
      amount: p.amount, content: p.content, date: p.date, category,
      ...(known(learned.personId) ? { personId: learned.personId } : {}),
    });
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
    const skipped = rows.length - picked.length;
    const total = picked.reduce((s, r) => s + r.amount, 0);
    const update = (key: number, patch: Partial<Row>) => {
      setAskSkip(false);
      setRows(rs => rs && rs.map(r => (r.key === key ? { ...r, ...patch } : r)));
    };
    const save = () => {
      onSaveMany(picked.map(r => ({
        date: r.date, amount: r.amount, category: r.category,
        // 가게 이름을 못 찾았으면 한 건 저장과 같이 카테고리 이름을 내용으로
        content: r.content || r.category, personId: r.personId,
      })));
      setRows(null); setNote(null); setOpen(false); setAskSkip(false);
    };
    const field: React.CSSProperties = {
      fontSize: 12.5, padding: '6px 4px 6px 7px', borderRadius: 8, background: '#fff', color: '#4E5968',
      border: '1px solid #E5E8EB', fontFamily: 'inherit', minWidth: 0, boxSizing: 'border-box', width: '100%',
    };
    return (
      <div style={{ padding: '14px 16px 0' }}>
        <div style={{ background: '#fff', borderRadius: 14, padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#191F28' }}>
              문자 {rows.length}건을 찾았어요
            </span>
            {/* 목록을 버리는 버튼이라 한 번 더 묻는다 (v26) */}
            <button
              onClick={() => {
                if (!askReset) { setAskReset(true); setTimeout(() => setAskReset(false), 3000); return; }
                setRows(null); setNote(null); setAskReset(false); setAskSkip(false);
              }}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: 12,
                color: askReset ? '#F04452' : '#8B95A1', fontWeight: askReset ? 700 : 400,
              }}
            >
              {askReset ? '목록을 지울까요? 한 번 더' : '다시 붙여넣기'}
            </button>
          </div>
          <div style={{ fontSize: 12, color: '#8B95A1', marginBottom: 10, lineHeight: 1.6 }}>
            맞는지 보고 저장하세요. 날짜·카테고리·쓴 사람은 줄마다 바꿀 수 있어요.
          </div>

          {rows.map(r => {
            const label = r.content || '이 줄';
            const learnedNote = !r.touched && (r.how === 'same' || r.how === 'similar')
              ? (r.how === 'same' ? '지난번처럼 골랐어요' : '같은 가게 다른 지점 기록대로 골랐어요') : '';
            return (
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
                  {/* 줄마다 날짜·카테고리·쓴 사람 (v26) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) minmax(0,1fr)', gap: 6, marginTop: 7 }}>
                    {/* 날짜는 짧은 한글로 보여주고, 누르면 폰의 날짜 고르기가 뜬다 (투명한 date 칸을 위에 덮음) */}
                    <label style={{ ...field, position: 'relative', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>
                      {dateLabel(r.date)}
                      <input
                        type="date"
                        value={r.date}
                        onChange={e => e.target.value && update(r.key, { date: e.target.value, hasDate: true, touched: true })}
                        aria-label={`${label} 날짜`}
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
                      />
                    </label>
                    <select
                      value={r.category}
                      onChange={e => update(r.key, { category: e.target.value as ExpenseCategory, how: 'keyword', touched: true })}
                      aria-label={`${label} 카테고리`}
                      style={{ ...field, borderColor: r.how === null ? '#F59F00' : '#E5E8EB' }}
                    >
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select
                      value={r.personId}
                      onChange={e => update(r.key, { personId: e.target.value, touched: true })}
                      aria-label={`${label} 쓴 사람`}
                      style={field}
                    >
                      {sortedPersons.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  {(r.how === null || learnedNote || !r.hasDate) && (
                    <div style={{ fontSize: 11.5, marginTop: 4, color: r.how === null ? '#F59F00' : '#8B95A1' }}>
                      {[
                        r.how === null ? '카테고리를 못 짐작해서 기타로 — 확인해 주세요' : learnedNote,
                        !r.hasDate ? '문자에 날짜가 없어 오늘로' : '',
                      ].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {r.why && (
                    <div style={{ fontSize: 11.5, color: '#F59F00', marginTop: 4 }}>
                      {WHY_TEXT[r.why]} — 그래도 넣으려면 체크하세요
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sortedPersons.length > 1 && (
            <div style={{ borderTop: '1px solid #F2F4F6', paddingTop: 11 }}>
              <div style={{ fontSize: 12.5, color: '#4E5968', fontWeight: 600, marginBottom: 7 }}>
                쓴 사람 한꺼번에 바꾸기
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {sortedPersons.map(p => {
                  const on = rows.every(r => r.personId === p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => { setAskSkip(false); setRows(rs => rs && rs.map(r => ({ ...r, personId: p.id }))); }}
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

          {askSkip ? (
            // 체크 안 한 줄을 말없이 버리지 않는다 — 한 번 묻는다 (v26)
            <div role="alertdialog" aria-label="체크 안 한 문자" style={{
              marginTop: 12, padding: 12, borderRadius: 14, background: '#FFF8E6',
            }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#191F28', lineHeight: 1.6 }}>
                체크 안 한 {skipped}건은 저장하지 않고 넘어갈까요?
              </div>
              <div style={{ fontSize: 12, color: '#4E5968', margin: '4px 0 10px', lineHeight: 1.6 }}>
                {rows.filter(r => !r.checked).map(r => `${r.content || '가게 이름 없음'} ${won(r.amount)}`).join(' · ')}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => setAskSkip(false)}
                  style={{
                    flex: 1, padding: 12, borderRadius: 12, border: '1px solid #E5E8EB', cursor: 'pointer',
                    background: '#fff', color: '#4E5968', fontSize: 13.5, fontWeight: 600,
                  }}
                >
                  돌아가서 고르기
                </button>
                <button
                  onClick={save}
                  aria-label={`${picked.length}건만 저장하고 넘어가기`}
                  style={{
                    flex: 1.4, padding: 12, borderRadius: 12, border: 'none', cursor: 'pointer',
                    background: '#12B76A', color: '#fff', fontSize: 13.5, fontWeight: 700,
                  }}
                >
                  {picked.length}건만 저장
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => (skipped > 0 ? setAskSkip(true) : save())}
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
          )}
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
