import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';
import { withWa } from './hanja/Worksheet';

// 친구용 한자 배포판으로 빌드했을 때 (REACT_APP_EDITION=hanja)
jest.mock('./edition', () => ({ HANJA_ONLY: true }));

test('한자 배포판: 탭 없이 한자 화면만 나오고, 쿠폰 대신 이름 칸이 있다', async () => {
  render(<App />);
  expect(await screen.findByPlaceholderText('이름을 적어 주세요')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '📖 영어' })).not.toBeInTheDocument();
  expect(screen.queryByText(/쿠폰/)).not.toBeInTheDocument();
});

test('시험지 제목의 와/과', () => {
  expect(withWa('지우')).toBe('지우와');
  expect(withWa('하준')).toBe('하준과');
  expect(withWa('Amy')).toBe('Amy와(과)');
});
