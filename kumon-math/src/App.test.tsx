import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('앱이 켜지고 영어·책장·한자·놀이터 탭이 보인다', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: '📖 영어' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '📚 책장' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '🈶 한자' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '🎮 놀이터' })).toBeInTheDocument();
});

test('단어 화면 위에 영어 30분 카드와 추천 순서, 스트릭이 보인다', () => {
  render(<App />);
  expect(screen.getByText('⏱️ 오늘의 영어 30분')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '오늘 영어 0분 / 30분' })).toBeInTheDocument();
  expect(screen.getByText('단어 카드 10개 보기')).toBeInTheDocument();
  expect(screen.getByText('퀴즈 3개 맞히기')).toBeInTheDocument();
  expect(screen.getByText('책 1권 소리 내어 읽기')).toBeInTheDocument();
  expect(screen.getByText('한자 3자 배우기')).toBeInTheDocument();
  expect(screen.getByText('놀이터 게임 1판')).toBeInTheDocument();
  expect(screen.getByText(/0일 연속/)).toBeInTheDocument();
  expect(screen.getByText(/복습 \d+ · 새 단어 \d+/)).toBeInTheDocument();
});

test('영어 탭에 AI 친구랑 말하기 버튼이 있고 새 탭으로 연다', () => {
  render(<App />);
  const link = screen.getByRole('link', { name: /AI 친구랑 말하기/ });
  expect(link).toHaveAttribute('href', 'https://claude.ai/artifact/8AjWkoCCNVRojY8kbk7Md7');
  expect(link).toHaveAttribute('target', '_blank');
  expect(screen.getByText('크롬에서 열려요 · 아빠 계정 로그인 필요')).toBeInTheDocument();
});
