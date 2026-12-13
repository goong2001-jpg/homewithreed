import { ensureSharedPerson, ownerCandidates } from './persons';
import { DEFAULT_PERSONS, Person, SHARED_PERSON_ID } from '../types';

const kid = (id: string, name: string, order: number): Person =>
  ({ id, name, color: '#27ae60', order, createdAt: 1, updatedAt: 1 });
const FAMILY: Person[] = [...DEFAULT_PERSONS, kid('c1', '첫째', 2), kid('c2', '둘째', 3)];

describe("'가족 공통' 사람 (v26)", () => {
  it('없으면 맨 뒤에 붙인다 — 기존 사람·순서는 그대로', () => {
    const out = ensureSharedPerson(FAMILY);
    expect(out.slice(0, 4)).toEqual(FAMILY);
    expect(out[4]).toMatchObject({ id: SHARED_PERSON_ID, name: '가족 공통', order: 4, updatedAt: 0 });
  });

  it('이미 있으면 그대로 (이름을 바꿨어도)', () => {
    const renamed = [...FAMILY, { ...kid(SHARED_PERSON_ID, '육아', 4) }];
    expect(ensureSharedPerson(renamed)).toBe(renamed);
  });

  it('지운 적이 있으면 되살리지 않는다', () => {
    const gone = [...FAMILY, { ...kid(SHARED_PERSON_ID, '가족 공통', 4), deleted: true }];
    expect(ensureSharedPerson(gone)).toBe(gone);
  });

  it('두 폰이 각자 만들어도 같은 기록이다 (id·값이 같다)', () => {
    expect(ensureSharedPerson(FAMILY)[4]).toEqual(ensureSharedPerson(FAMILY)[4]);
  });

  it("'이 폰은 누구 폰' 후보에서는 빠진다", () => {
    expect(ownerCandidates(ensureSharedPerson(FAMILY)).map(p => p.id)).toEqual(['p1', 'p2', 'c1', 'c2']);
  });
});
