import fs from 'fs';
import path from 'path';
import { HANJA, hunEum } from './hanja';

/** public/hanja-audio — 기기에 한국어 목소리가 없어도 읽어 주는 녹음 파일 (scripts/hanja-tts 로 만든다) */
const dir = path.join(__dirname, '..', '..', 'public', 'hanja-audio');
const manifest: Record<string, string> = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));

describe('한자 녹음 파일 manifest', () => {
  test('30자 훈음이 빠짐없이 있다', () => {
    const missing = HANJA.map(hunEum).filter(t => !manifest[t]);
    expect(missing).toEqual([]);
  });

  test('활용 단어 읽기가 빠짐없이 있다', () => {
    const missing = HANJA.flatMap(h => h.words.map(w => w.reading)).filter(t => !manifest[t]);
    expect(missing).toEqual([]);
  });

  test('소리 테스트 문장도 있다', () => {
    expect(manifest['흙 토, 나무 목']).toBeTruthy();
  });

  test('manifest 가 가리키는 파일이 실제로 있고 작다', () => {
    let total = 0;
    for (const file of Object.values(manifest)) {
      expect(file).toMatch(/^[\w-]+\.mp3$/);
      const p = path.join(dir, file);
      expect(fs.existsSync(p)).toBe(true);
      const size = fs.statSync(p).size;
      expect(size).toBeGreaterThan(1000);
      total += size;
    }
    expect(total).toBeLessThan(5 * 1024 * 1024);
  });
});
