import React, { useState } from 'react';
import {
  AppSettings, CategoryBudget, Expense, FixedExpense, GiftEntry, IncomeEntry, MonthBudget,
  MonthKey, Person, SyncSettings, SyncStatus,
} from '../types';
import { monthLabel } from '../utils/format';
import { exportMonthToExcel } from '../utils/excelExport';
import { WeeklyReport, weekRangeLabel } from '../utils/weekly';
import MonthHeader from './MonthHeader';
import IncomeCard from './IncomeCard';
import FixedExpenseCard from './FixedExpenseCard';
import PersonsCard from './PersonsCard';
import SyncCard from './SyncCard';
import ExchangeCard from './ExchangeCard';
import VersionLine from './VersionLine';
import CategoryBudgetCard from './CategoryBudgetCard';
import WeeklyReportCard from './WeeklyReportCard';
import RemindCard from './RemindCard';

interface Props {
  month: MonthKey;
  budget: MonthBudget;
  settings: AppSettings;
  incomes: IncomeEntry[];
  fixed: FixedExpense[];
  expenses: Expense[];
  gifts: GiftEntry[];
  budgets: CategoryBudget[];
  onSetBudget: React.ComponentProps<typeof CategoryBudgetCard>['onSet'];
  /** 언제나 열어볼 수 있는 주간 리포트 (오늘 기준) */
  weeklyReport: WeeklyReport;
  syncStatus: SyncStatus;
  syncError: string;
  counts: { persons: number; incomes: number; fixed: number; expenses: number; gifts: number };
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onAddIncome: () => void;
  onEditIncome: React.ComponentProps<typeof IncomeCard>['onEdit'];
  onDeleteIncome: (id: string) => void;
  onCopyPrevIncome: () => number;
  onSaveFixed: React.ComponentProps<typeof FixedExpenseCard>['onSave'];
  onDeleteFixed: (id: string) => void;
  persons: Person[];
  onSavePerson: React.ComponentProps<typeof PersonsCard>['onSave'];
  onDeletePerson: (id: string) => void;
  onSetSync: (patch: Partial<SyncSettings>) => void;
  onImport: React.ComponentProps<typeof ExchangeCard>['onImport'];
  ownerId?: string;
  onSetOwner: (id: string) => void;
  onUploadAll: () => number;
  onClearLocal: () => void;
}

const cardStyle: React.CSSProperties = {
  background: '#fff', borderRadius: 20, padding: 18,
  boxShadow: 'none',
};

export default function SettingsView(props: Props) {
  const {
    month, budget, settings, persons, incomes, fixed, expenses, gifts,
    budgets, onSetBudget, weeklyReport,
    syncStatus, syncError, counts,
    onPrev, onNext, onToday, onAddIncome, onEditIncome, onDeleteIncome, onCopyPrevIncome,
    onSaveFixed, onDeleteFixed,
    onSavePerson, onDeletePerson, onSetSync, onImport, onUploadAll, onClearLocal,
    ownerId, onSetOwner,
  } = props;

  const [confirmClear, setConfirmClear] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showWeekly, setShowWeekly] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      await exportMonthToExcel(month, budget, incomes, fixed, expenses, persons, gifts);
    } catch (e) {
      console.warn('Excel 내보내기 실패:', e);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <MonthHeader
        month={month}
        phase={budget.phase}
        onPrev={onPrev}
        onNext={onNext}
        onToday={onToday}
        syncStatus={syncStatus}
      />

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <IncomeCard
          month={month}
          persons={persons}
          incomes={incomes}
          totalFixed={budget.totalFixed}
          onAdd={onAddIncome}
          onEdit={onEditIncome}
          onDelete={onDeleteIncome}
          onCopyPrev={onCopyPrevIncome}
          cardStyle={cardStyle}
        />

        <FixedExpenseCard
          month={month}
          persons={persons}
          fixed={fixed}
          onSave={onSaveFixed}
          onDelete={onDeleteFixed}
          cardStyle={cardStyle}
        />

        <CategoryBudgetCard
          budgets={budgets}
          onSet={onSetBudget}
          cardStyle={cardStyle}
        />

        {/* 주간 리포트 — 홈에는 일·월요일에만 뜨지만 여기서는 언제든 */}
        {showWeekly ? (
          <WeeklyReportCard report={weeklyReport} />
        ) : (
          <button
            onClick={() => setShowWeekly(true)}
            style={{
              ...cardStyle, cursor: 'pointer', border: 'none', textAlign: 'left',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <span>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#191F28' }}>📊 주간 리포트 보기</span>
              <span style={{ display: 'block', fontSize: 12, color: '#8B95A1', marginTop: 3 }}>
                {weekRangeLabel(weeklyReport)} · 카톡으로 공유할 수 있어요
              </span>
            </span>
            <span style={{ color: '#B0B8C1', fontSize: 18 }}>›</span>
          </button>
        )}

        <PersonsCard
          persons={persons}
          incomes={incomes}
          fixed={fixed}
          expenses={expenses}
          onSave={onSavePerson}
          onDelete={onDeletePerson}
          ownerId={ownerId}
          onSetOwner={onSetOwner}
          cardStyle={cardStyle}
        />

        {/* 이 폰에만 적용되는 설정이라 '이 폰은 누구 폰' 바로 아래에 둔다 (v24) */}
        <RemindCard cardStyle={cardStyle} />

        <SyncCard
          sync={settings.sync}
          status={syncStatus}
          error={syncError}
          counts={counts}
          onChange={onSetSync}
          onUploadAll={onUploadAll}
          cardStyle={cardStyle}
        />

        <ExchangeCard
          persons={persons}
          incomes={incomes}
          fixed={fixed}
          expenses={expenses}
          gifts={gifts}
          onImport={onImport}
          cardStyle={cardStyle}
        />

        {/* 데이터 */}
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15, color: '#191F28' }}>데이터</h3>
          <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#8B95A1', lineHeight: 1.7 }}>
            동기화를 켜지 않으면 모든 기록은 이 브라우저에만 저장됩니다.
            브라우저 데이터를 지우면 함께 사라지니 가끔 Excel로 백업해 두세요.
          </p>

          <button
            onClick={handleExport}
            disabled={exporting}
            style={{
              width: '100%', padding: 12, background: '#E8F8F0', border: 'none', borderRadius: 14,
              fontSize: 14, fontWeight: 600, color: '#12B76A', cursor: 'pointer',
            }}
          >
            {exporting ? '준비 중…' : `${monthLabel(month)} Excel 내보내기`}
          </button>

          <button
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                setTimeout(() => setConfirmClear(false), 4000);
                return;
              }
              onClearLocal();
              setConfirmClear(false);
            }}
            style={{
              width: '100%', marginTop: 9, padding: 12,
              background: confirmClear ? '#FFEEF0' : 'none',
              border: confirmClear ? 'none' : '1px solid #F2F4F6', borderRadius: 14,
              fontSize: 12.5, fontWeight: confirmClear ? 700 : 400,
              color: confirmClear ? '#F04452' : '#B0B8C1', cursor: 'pointer',
            }}
          >
            {confirmClear
              ? '정말 지울까요? 다시 누르면 삭제됩니다'
              : '이 기기의 기록 모두 지우기'}
          </button>
        </div>

        <div style={{
          fontSize: 11, color: '#B0B8C1', textAlign: 'center', lineHeight: 1.8, padding: '0 8px 8px',
        }}>
          하루 수입은 그 달의 실제 일수로 나눕니다.
          <br />같은 수입이라도 6월(30일)과 7월(31일)은 하루 금액이 조금 달라요.
        </div>
        <VersionLine />
      </div>
    </>
  );
}
