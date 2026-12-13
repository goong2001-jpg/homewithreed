import { Person, SHARED_PERSON, SHARED_PERSON_ID } from '../types';

/**
 * '가족 공통' 사람이 없으면 맨 뒤에 붙인다 (v26).
 * 이미 있으면(이름을 바꿨거나 **지운 툼스톤이어도**) 아무것도 하지 않는다 — 지운 걸 되살리지 않는다.
 * 순서는 지금 있는 사람들 맨 뒤 (하율·호윤 같은 기존 순서는 그대로).
 */
export function ensureSharedPerson(persons: Person[]): Person[] {
  if (persons.some(p => p.id === SHARED_PERSON_ID)) return persons;
  const last = persons.reduce((m, p) => Math.max(m, Number.isFinite(p.order) ? p.order : 0), -1);
  return [...persons, { ...SHARED_PERSON, order: last + 1 }];
}

/** '이 폰은 누구 폰'에 나올 사람 — 지운 사람과 '가족 공통'은 뺀다 */
export function ownerCandidates<T extends { id: string; deleted?: boolean }>(persons: T[]): T[] {
  return persons.filter(p => !p.deleted && p.id !== SHARED_PERSON_ID);
}
