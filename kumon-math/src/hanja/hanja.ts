/**
 * 대한검정회 한자급수자격검정 8급 선정한자 30자.
 * 목록과 훈음은 대한검정회 "8급 신출한자 표제훈음(총30字)" 표를 그대로 따른다.
 *
 * 글자마다
 *  - kind 'picture' : 🔍 진짜 유래 — 그림에서 나온 글자. 그림 → 옛 글자 → 지금 글자로 보여준다
 *  - kind 'memory'  : 💡 기억 이야기 — 그림에서 나오지 않았거나 유래가 어려운 글자. 외우기 쉬운 이야기로 보여준다
 * 그림(pic)과 옛 글자(old)는 120×120 SVG 안에 들어갈 조각이다.
 */
export interface HanjaWord {
  /** 한자 단어 */
  hanja: string;
  /** 읽는 소리 */
  reading: string;
  /** 뜻 */
  meaning: string;
}

export interface Hanja {
  char: string;
  /** 훈 (뜻) */
  hun: string;
  /** 음 (소리) */
  eum: string;
  kind: 'picture' | 'memory';
  /** 아이에게 들려주는 이야기 (한두 문장) */
  story: string;
  /** 덧붙이는 말 (있으면) */
  note?: string;
  /** 그림 — SVG 조각 */
  pic: string;
  /** 옛 글자 — 선(path)만으로 그린 SVG 조각. 획이 그려지는 애니메이션을 한다 */
  old: string;
  /** 활용 단어 — 앞쪽 단어일수록 8급 글자로만 되어 있어 읽기 문제에 쓴다 */
  words: HanjaWord[];
}

/** 옛 글자 선 — 붓으로 쓴 느낌의 갈색 선 */
const L = (d: string) => `<path d="${d}" pathLength="1" class="old-stroke"/>`;
const W = (hanja: string, reading: string, meaning: string): HanjaWord => ({ hanja, reading, meaning });

/** 땅 — 여러 그림에서 같이 쓴다 */
const GROUND = '<rect x="6" y="96" width="108" height="16" rx="4" fill="#a1887f"/>';
/** 산가지(숫자를 세던 막대) 하나 */
const ROD = (y: number, x1 = 22, x2 = 98) =>
  `<rect x="${x1}" y="${y - 5}" width="${x2 - x1}" height="10" rx="5" fill="#d7a86e" stroke="#8d6e63" stroke-width="2"/>`;

export const HANJA: Hanja[] = [
  // ── 숫자 ──────────────────────────────────────────
  {
    char: '一', hun: '한', eum: '일', kind: 'picture',
    story: '옛날 사람들은 막대기(산가지)를 놓아 숫자를 셌어요. 막대기 하나를 눕히면 一!',
    pic: ROD(60),
    old: L('M20 60 H100'),
    words: [W('一月', '일월', '1월'), W('一日', '일일', '하루, 1일'), W('一等', '일등', '첫째')],
  },
  {
    char: '二', hun: '두', eum: '이', kind: 'picture',
    story: '막대기 두 개를 위아래로 놓으면 二. 위가 조금 짧아요.',
    pic: ROD(44, 32, 88) + ROD(78),
    old: L('M32 44 H88') + L('M20 78 H100'),
    words: [W('二月', '이월', '2월'), W('二十', '이십', '스물'), W('二層', '이층', '두 번째 층')],
  },
  {
    char: '三', hun: '석', eum: '삼', kind: 'picture',
    story: '막대기 세 개를 놓으면 三. 가운데가 제일 짧고 맨 아래가 제일 길어요.',
    pic: ROD(34, 28, 92) + ROD(60, 36, 84) + ROD(88),
    old: L('M28 34 H92') + L('M36 60 H84') + L('M20 88 H100'),
    words: [W('三月', '삼월', '3월'), W('三十', '삼십', '서른'), W('三寸', '삼촌', '아버지의 남자 형제')],
  },
  {
    char: '四', hun: '넉', eum: '사', kind: 'memory',
    story: '옛날엔 막대기 네 개(亖)로 썼는데 三과 너무 헷갈려서 모양이 바뀌었어요.',
    note: '💡 네모난 방(囗) 안에 다리 두 개(儿)가 들어 있어요 — 방 안에 네 귀퉁이!',
    pic: ROD(30, 28, 92) + ROD(50, 28, 92) + ROD(70, 28, 92) + ROD(90, 28, 92),
    old: L('M24 24 V96') + L('M24 24 H96 V96') + L('M24 96 H96') + L('M50 30 Q48 62 38 74') + L('M70 30 V66 Q72 74 84 74'),
    words: [W('四月', '사월', '4월'), W('四十', '사십', '마흔'), W('四方', '사방', '동서남북 네 방향')],
  },
  {
    char: '五', hun: '다섯', eum: '오', kind: 'memory',
    story: '옛 글자는 위아래 두 줄 사이에 X 표시가 있는 모양이었어요.',
    note: '💡 二 사이에 X를 그으면 五 — 손가락 다섯 개를 쫙 편 손처럼 기억해요.',
    pic: ROD(22) + ROD(98) + '<path d="M34 30 L86 90 M86 30 L34 90" stroke="#ef8a5b" stroke-width="9" stroke-linecap="round"/><text x="60" y="68" font-size="22" text-anchor="middle">✋</text>',
    old: L('M22 22 H98') + L('M34 30 L86 92') + L('M86 30 L34 92') + L('M22 98 H98'),
    words: [W('五月', '오월', '5월'), W('五十', '오십', '쉰'), W('五感', '오감', '다섯 가지 느낌')],
  },
  {
    char: '六', hun: '여섯', eum: '륙', kind: 'picture',
    story: '옛 글자는 지붕을 덮은 움집 모양이었어요. 그 소리를 빌려 숫자 "여섯"으로 썼어요.',
    note: '단어 첫머리에서는 "육"(六十 육십), 六月은 특별히 "유월"이라고 읽어요.',
    pic: '<path d="M14 64 L60 20 L106 64 Z" fill="#c8a165" stroke="#8d6e63" stroke-width="3"/><rect x="30" y="62" width="60" height="36" fill="#efd9b4" stroke="#8d6e63" stroke-width="3"/><rect x="52" y="74" width="16" height="24" fill="#8d6e63"/>' + GROUND,
    old: L('M60 16 V30') + L('M22 44 H98') + L('M44 60 L28 96') + L('M76 60 L94 96'),
    words: [W('六十', '육십', '예순'), W('六月', '유월', '6월 (특별히 "유월"로 읽어요)')],
  },
  {
    char: '七', hun: '일곱', eum: '칠', kind: 'picture',
    story: '옛날엔 막대를 칼로 "자르는" 十 모양이었어요. 열 十과 헷갈려서 아래 끝을 오른쪽으로 구부렸어요.',
    pic: ROD(56) + '<rect x="55" y="20" width="10" height="80" rx="5" fill="#d7a86e" stroke="#8d6e63" stroke-width="2"/><text x="96" y="34" font-size="26" text-anchor="middle">🔪</text>',
    old: L('M20 52 L100 44') + L('M56 18 V88 Q58 100 72 100 H96'),
    words: [W('七月', '칠월', '7월'), W('七十', '칠십', '일흔'), W('七夕', '칠석', '견우와 직녀가 만나는 날')],
  },
  {
    char: '八', hun: '여덟', eum: '팔', kind: 'picture',
    story: '무언가가 둘로 쫙 "갈라지는" 모양이에요. 나뉘는 모양을 빌려 숫자 "여덟"이 됐어요.',
    pic: '<path d="M56 28 A34 34 0 0 0 56 96 Z" fill="#7cc576" stroke="#3d8b3d" stroke-width="3" transform="rotate(-12 56 62)"/><path d="M64 28 A34 34 0 0 1 64 96 Z" fill="#ff7b7b" stroke="#3d8b3d" stroke-width="3" transform="rotate(12 64 62)"/><path d="M58 40 l-6 6 M58 60 l-6 4 M62 40 l6 6 M62 60 l6 4" stroke="#222" stroke-width="3" stroke-linecap="round"/>',
    old: L('M50 26 Q46 70 18 98') + L('M70 26 Q74 70 102 98'),
    words: [W('八月', '팔월', '8월'), W('八十', '팔십', '여든'), W('八方', '팔방', '여러 방향')],
  },
  {
    char: '九', hun: '아홉', eum: '구', kind: 'picture',
    story: '팔을 구부린 모양이라고 해요. 그 소리를 빌려 숫자 "아홉"으로 썼어요.',
    pic: '<path d="M30 100 Q34 60 50 40 Q66 22 84 38 Q96 50 88 72" fill="none" stroke="#f2c29b" stroke-width="18" stroke-linecap="round"/><circle cx="86" cy="78" r="11" fill="#f2c29b"/><text x="34" y="34" font-size="22">💪</text>',
    old: L('M22 44 H66 Q70 90 96 98 Q104 100 102 84') + L('M46 20 Q46 70 20 100'),
    words: [W('九月', '구월', '9월'), W('九十', '구십', '아흔')],
  },
  {
    char: '十', hun: '열', eum: '십', kind: 'picture',
    story: '옛날엔 끈에 매듭 하나를 지어 "열"을 나타냈어요. 매듭이 점점 길어져 가로줄이 됐어요.',
    note: '단어에서는 "십"이지만 十月은 특별히 "시월"이라고 읽어요.',
    pic: '<path d="M60 10 V110" stroke="#c8a165" stroke-width="8" stroke-linecap="round"/><ellipse cx="60" cy="60" rx="16" ry="11" fill="#a0784a"/>',
    old: L('M60 14 V106') + L('M24 60 H96'),
    words: [W('十日', '십일', '열흘, 10일'), W('十月', '시월', '10월 (특별히 "시월"로 읽어요)')],
  },

  // ── 해·달·불·물·나무 ───────────────────────────────
  {
    char: '日', hun: '날', eum: '일', kind: 'picture',
    story: '동그란 해 가운데 점 하나를 찍은 그림이 네모가 되어 日이 됐어요. 해가 뜨고 지면 하루, 그래서 "날"이에요.',
    pic: '<g stroke="#f4a52a" stroke-width="5" stroke-linecap="round"><path d="M60 6 V18 M60 102 V114 M6 60 H18 M102 60 H114 M22 22 L30 30 M90 90 L98 98 M98 22 L90 30 M30 90 L22 98"/></g><circle cx="60" cy="60" r="34" fill="#ffd54f" stroke="#f4a52a" stroke-width="4"/><circle cx="60" cy="60" r="5" fill="#e65100"/>',
    old: L('M60 24 C30 24 26 40 26 60 C26 82 34 96 60 96 C86 96 94 82 94 60 C94 38 88 24 60 24') + L('M48 60 H72'),
    words: [W('日月', '일월', '해와 달'), W('十日', '십일', '열흘'), W('生日', '생일', '태어난 날')],
  },
  {
    char: '月', hun: '달', eum: '월', kind: 'picture',
    story: '하늘에 뜬 초승달 그림이에요. 달 안의 줄은 달의 무늬예요.',
    pic: '<rect x="0" y="0" width="120" height="120" rx="16" fill="#2c3e7a"/><path d="M76 14 A48 48 0 1 0 76 106 A38 38 0 1 1 76 14 Z" fill="#ffe57f"/><text x="96" y="30" font-size="12">⭐</text><text x="88" y="92" font-size="10">✨</text>',
    old: L('M70 14 C40 24 30 50 34 74 C38 94 50 104 66 106 C80 96 86 74 84 50 C82 30 78 20 70 14') + L('M48 56 H72'),
    words: [W('日月', '일월', '해와 달'), W('三月', '삼월', '3월'), W('月出', '월출', '달이 떠오름')],
  },
  {
    char: '火', hun: '불', eum: '화', kind: 'picture',
    story: '활활 타오르는 불꽃 그림이에요. 가운데 큰 불꽃과 양옆 작은 불똥!',
    pic: '<path d="M60 10 C70 34 92 44 92 74 C92 96 78 108 60 108 C42 108 28 96 28 74 C28 56 40 48 44 34 C50 46 52 52 56 54 C56 38 54 24 60 10 Z" fill="#ff7043"/><path d="M60 52 C66 66 76 72 76 86 C76 98 68 104 60 104 C52 104 44 98 44 86 C44 76 52 70 60 52 Z" fill="#ffd54f"/>',
    old: L('M60 18 Q62 64 30 104') + L('M60 60 Q70 86 96 104') + L('M28 44 L40 62') + L('M92 44 L80 62'),
    words: [W('水火', '수화', '물과 불'), W('火山', '화산', '불을 뿜는 산'), W('火木', '화목', '땔나무')],
  },
  {
    char: '水', hun: '물', eum: '수', kind: 'picture',
    story: '가운데로 흐르는 큰 물줄기와 양옆으로 튀는 물방울 그림이에요.',
    pic: '<path d="M60 6 C48 30 72 46 58 64 C46 80 70 92 60 114" fill="none" stroke="#29b6f6" stroke-width="12" stroke-linecap="round"/><g fill="#4fc3f7"><path d="M26 30 c-6 10 -6 16 0 16 c6 0 6 -6 0 -16z"/><path d="M30 70 c-6 10 -6 16 0 16 c6 0 6 -6 0 -16z"/><path d="M92 36 c-6 10 -6 16 0 16 c6 0 6 -6 0 -16z"/><path d="M90 76 c-6 10 -6 16 0 16 c6 0 6 -6 0 -16z"/></g>',
    old: L('M60 12 V104') + L('M22 40 L44 56 L24 94') + L('M96 34 L72 58 L98 96'),
    words: [W('水門', '수문', '물을 막고 여는 문'), W('水火', '수화', '물과 불'), W('水道', '수도', '물이 나오는 길')],
  },
  {
    char: '木', hun: '나무', eum: '목', kind: 'picture',
    story: '땅 위로 솟은 줄기, 위로 뻗은 가지, 아래로 뻗은 뿌리 — 나무 한 그루 그림이에요.',
    pic: '<circle cx="60" cy="34" r="28" fill="#66bb6a"/><circle cx="38" cy="46" r="18" fill="#81c784"/><circle cx="82" cy="46" r="18" fill="#81c784"/><rect x="54" y="44" width="12" height="52" fill="#8d6e63"/><path d="M60 92 L40 110 M60 92 L80 110 M60 92 V112" stroke="#6d4c41" stroke-width="6" stroke-linecap="round"/><rect x="6" y="92" width="108" height="6" rx="3" fill="#a1887f"/>',
    old: L('M60 10 V110') + L('M24 42 H96') + L('M60 46 L26 90') + L('M60 46 L94 90'),
    words: [W('土木', '토목', '땅과 나무를 다루는 일'), W('木手', '목수', '나무로 물건을 만드는 사람'), W('火木', '화목', '땔나무')],
  },

  // ── 쇠·흙·사람·아들·여자 ─────────────────────────
  {
    char: '金', hun: '쇠', eum: '금', kind: 'memory',
    story: '흙(土) 속에 반짝이는 쇠붙이 두 알(丶丶)이 묻혀 있고, 위를 지붕처럼 덮었어요.',
    note: '💡 "흙 속에 묻힌 반짝이는 쇠" — 쇠, 금, 돈을 뜻해요. 성씨일 때는 "김"이라고 읽어요.',
    pic: '<path d="M10 50 L60 14 L110 50 Z" fill="#bcaaa4" stroke="#8d6e63" stroke-width="3"/><rect x="10" y="50" width="100" height="62" rx="6" fill="#a1887f"/><circle cx="38" cy="78" r="9" fill="#ffd54f" stroke="#f4a52a" stroke-width="3"/><circle cx="82" cy="78" r="9" fill="#ffd54f" stroke="#f4a52a" stroke-width="3"/><text x="58" y="74" font-size="14">✨</text>',
    old: L('M60 12 L16 52') + L('M60 12 L104 52') + L('M38 60 H82') + L('M28 78 H92') + L('M60 52 V104') + L('M36 84 L44 96') + L('M84 84 L76 96') + L('M18 106 H102'),
    words: [W('金土', '금토', '금요일과 토요일'), W('黃金', '황금', '누런 금'), W('金色', '금색', '금빛')],
  },
  {
    char: '土', hun: '흙', eum: '토', kind: 'picture',
    story: '아래 긴 줄은 땅, 그 위에 흙덩이가 불룩 쌓인 그림이에요.',
    note: '나무가 서 있는 모양이 아니라 "흙덩이"예요. 나무는 木!',
    pic: '<path d="M30 96 C28 70 40 50 60 48 C80 50 92 70 90 96 Z" fill="#8d6e63"/><circle cx="50" cy="72" r="3" fill="#6d4c41"/><circle cx="68" cy="64" r="3" fill="#6d4c41"/><circle cx="72" cy="82" r="3" fill="#6d4c41"/>' + GROUND,
    old: L('M60 34 C44 40 44 62 60 66 C76 62 76 40 60 34') + L('M60 66 V96') + L('M14 98 H106'),
    words: [W('土木', '토목', '땅과 나무를 다루는 일'), W('金土', '금토', '금요일과 토요일'), W('國土', '국토', '나라의 땅')],
  },
  {
    char: '人', hun: '사람', eum: '인', kind: 'picture',
    story: '옆에서 본 사람이 팔을 앞으로 내밀고 서 있는 그림이에요.',
    pic: '<circle cx="56" cy="20" r="12" fill="#f2c29b"/><path d="M56 34 Q54 60 40 98 M54 50 Q70 58 84 70 M50 70 L66 98" stroke="#5c6bc0" stroke-width="10" stroke-linecap="round" fill="none"/>' + GROUND,
    old: L('M58 18 Q56 66 22 102') + L('M56 50 Q72 80 100 102'),
    words: [W('女人', '여인', '어른 여자'), W('人口', '인구', '사람의 수'), W('人形', '인형', '사람 모양 장난감')],
  },
  {
    char: '子', hun: '아들', eum: '자', kind: 'picture',
    story: '머리가 크고 두 팔을 벌린 아기가 포대기에 싸여 있는 그림이에요.',
    pic: '<circle cx="60" cy="30" r="20" fill="#f2c29b"/><circle cx="53" cy="28" r="2.5" fill="#333"/><circle cx="67" cy="28" r="2.5" fill="#333"/><path d="M54 37 Q60 41 66 37" stroke="#333" stroke-width="2" fill="none"/><path d="M14 58 Q60 46 106 58" stroke="#f2c29b" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M42 52 Q60 48 78 52 L70 108 Q60 114 50 108 Z" fill="#90caf9"/>',
    old: L('M34 22 H84 Q72 36 60 44') + L('M60 44 V96 Q58 106 46 102') + L('M16 62 H104'),
    words: [W('女子', '여자', '여자 사람'), W('男子', '남자', '남자 사람'), W('父子', '부자', '아버지와 아들')],
  },
  {
    char: '女', hun: '여자', eum: '녀', kind: 'picture',
    story: '두 손을 모으고 다소곳이 무릎 꿇고 앉은 여자 그림이에요.',
    note: '단어 첫머리에서는 "여"(女子 여자), 뒤에서는 "녀"(男女 남녀)로 읽어요.',
    pic: '<circle cx="62" cy="20" r="13" fill="#f2c29b"/><path d="M48 14 Q62 2 76 14 L78 28 Q62 22 48 28 Z" fill="#4e342e"/><path d="M56 34 Q40 60 50 80 L34 100 H84 L76 78 Q82 56 68 34 Z" fill="#f48fb1"/><path d="M48 58 Q62 66 76 56" stroke="#f2c29b" stroke-width="7" stroke-linecap="round" fill="none"/>' + GROUND,
    old: L('M54 14 Q46 50 30 70 Q60 84 92 92') + L('M76 30 Q68 70 34 100') + L('M18 54 H102'),
    words: [W('女子', '여자', '여자 사람'), W('男女', '남녀', '남자와 여자'), W('女人', '여인', '어른 여자')],
  },

  // ── 가족 ──────────────────────────────────────────
  {
    char: '父', hun: '아버지', eum: '부', kind: 'picture',
    story: '손에 돌도끼를 들고 일하는 모습이에요. 힘든 일을 하며 가족을 지키는 아버지!',
    pic: '<rect x="68" y="12" width="10" height="70" rx="4" fill="#8d6e63" transform="rotate(20 73 47)"/><path d="M76 10 L104 18 L96 40 L72 30 Z" fill="#9e9e9e" stroke="#616161" stroke-width="2"/><path d="M24 104 Q30 80 50 72 Q62 68 70 74" stroke="#f2c29b" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="72" cy="76" r="11" fill="#f2c29b"/>',
    old: L('M46 18 L32 40') + L('M74 18 L88 40') + L('M40 56 Q60 80 96 104') + L('M80 56 Q60 84 24 104'),
    words: [W('父母', '부모', '아버지와 어머니'), W('父子', '부자', '아버지와 아들')],
  },
  {
    char: '母', hun: '어머니', eum: '모', kind: 'picture',
    story: '무릎 꿇은 여자(女)에 점 두 개를 더했어요. 아기에게 젖을 먹여 키우는 어머니 모습이에요.',
    pic: '<circle cx="54" cy="22" r="13" fill="#f2c29b"/><path d="M40 16 Q54 4 68 16 L70 30 Q54 24 40 30 Z" fill="#4e342e"/><path d="M46 36 Q30 64 40 84 L28 102 H82 L74 82 Q80 58 62 36 Z" fill="#ce93d8"/><circle cx="78" cy="62" r="11" fill="#f2c29b"/><path d="M66 70 Q80 82 94 68 L92 84 Q78 92 66 84 Z" fill="#fff59d"/><text x="90" y="40" font-size="14">💗</text>' + GROUND,
    old: L('M34 24 H86 L80 96 H34') + L('M34 24 L30 96') + L('M18 60 H104') + L('M58 38 L62 48') + L('M56 72 L60 82'),
    words: [W('父母', '부모', '아버지와 어머니'), W('母子', '모자', '어머니와 아들'), W('母女', '모녀', '어머니와 딸')],
  },
  {
    char: '兄', hun: '맏', eum: '형', kind: 'memory',
    story: '커다란 입(口) 아래에 사람 다리(儿)가 있어요.',
    note: '💡 입을 크게 벌리고 동생들에게 "이리 와!" 하고 말하는 형 — 맏이, 형을 뜻해요.',
    pic: '<circle cx="60" cy="36" r="26" fill="#f2c29b"/><ellipse cx="60" cy="44" rx="12" ry="9" fill="#c62828"/><circle cx="50" cy="28" r="3" fill="#333"/><circle cx="70" cy="28" r="3" fill="#333"/><path d="M50 62 Q44 86 28 104 M70 62 V96 Q72 104 90 104" stroke="#5c6bc0" stroke-width="10" stroke-linecap="round" fill="none"/><text x="92" y="24" font-size="16">💬</text>',
    old: L('M34 16 V56') + L('M34 16 H86 V56') + L('M34 56 H86') + L('M50 60 Q48 88 24 104') + L('M70 60 V94 Q72 104 98 102'),
    words: [W('兄弟', '형제', '형과 아우'), W('兄夫', '형부', '언니의 남편')],
  },
  {
    char: '弟', hun: '아우', eum: '제', kind: 'picture',
    story: '말뚝에 끈을 위에서부터 차례차례 감은 그림이에요. "차례"에서 형 다음 차례인 "아우"가 됐어요.',
    pic: '<rect x="54" y="8" width="12" height="104" rx="4" fill="#8d6e63"/><path d="M40 26 Q60 34 80 26 M40 44 Q60 52 80 44 M40 62 Q60 70 80 62 M40 80 Q60 88 80 80" stroke="#ef5350" stroke-width="6" stroke-linecap="round" fill="none"/>',
    old: L('M44 14 L52 26') + L('M76 14 L68 26') + L('M30 34 H86 V54 H34 V74 H90 Q90 92 80 92') + L('M60 34 V112') + L('M52 76 Q44 94 26 104'),
    words: [W('兄弟', '형제', '형과 아우'), W('弟子', '제자', '가르침을 받는 사람')],
  },
  {
    char: '男', hun: '사내', eum: '남', kind: 'picture',
    story: '밭(田) 아래 힘(力)! 밭에서 힘을 써서 일하는 사람 — "사내, 남자"예요.',
    pic: '<rect x="22" y="8" width="76" height="52" fill="#aed581" stroke="#558b2f" stroke-width="4"/><path d="M60 8 V60 M22 34 H98" stroke="#558b2f" stroke-width="4"/><path d="M40 72 H84 Q84 100 66 108 M62 72 Q58 96 34 108" stroke="#8d6e63" stroke-width="9" stroke-linecap="round" fill="none"/><text x="92" y="104" font-size="16">💪</text>',
    old: L('M26 10 V56') + L('M26 10 H94 V56') + L('M26 56 H94') + L('M26 33 H94') + L('M60 10 V56') + L('M34 74 H86 Q86 102 68 108') + L('M62 64 Q58 96 30 108'),
    words: [W('男子', '남자', '남자 사람'), W('男女', '남녀', '남자와 여자'), W('長男', '장남', '맏아들')],
  },

  // ── 방향·문 ──────────────────────────────────────
  {
    char: '東', hun: '동녘', eum: '동', kind: 'memory',
    story: '나무(木) 사이로 해(日)가 떠오르는 쪽 — 해가 뜨는 "동쪽"이에요.',
    note: '💡 이렇게 많이 외워요. (옛 글자는 양쪽 끝을 묶은 자루 모양이라는 설도 있어요.)',
    pic: '<circle cx="60" cy="58" r="22" fill="#ffb74d"/><rect x="56" y="10" width="8" height="98" fill="#6d4c41"/><path d="M60 30 L28 18 M60 30 L92 18 M60 86 L30 106 M60 86 L90 106" stroke="#6d4c41" stroke-width="6" stroke-linecap="round"/><circle cx="26" cy="20" r="10" fill="#66bb6a"/><circle cx="94" cy="20" r="10" fill="#66bb6a"/>' + GROUND,
    old: L('M20 26 H100') + L('M60 8 V112') + L('M38 40 V76 H82 V40 H38') + L('M38 58 H82') + L('M56 78 L26 104') + L('M64 78 L94 104'),
    words: [W('東西', '동서', '동쪽과 서쪽'), W('東門', '동문', '동쪽 문'), W('東海', '동해', '동쪽 바다')],
  },
  {
    char: '西', hun: '서녘', eum: '서', kind: 'picture',
    story: '둥지 위에 새가 앉아 있는 그림이에요. 해가 질 때 새가 둥지로 돌아가는 쪽 — "서쪽"이에요.',
    pic: '<rect x="0" y="0" width="120" height="120" rx="16" fill="#ffccbc"/><circle cx="100" cy="24" r="14" fill="#ff7043"/><path d="M14 82 Q60 116 106 82 Q100 100 60 104 Q20 100 14 82 Z" fill="#8d6e63"/><path d="M18 84 Q60 74 102 84" stroke="#6d4c41" stroke-width="4" fill="none"/><ellipse cx="58" cy="66" rx="22" ry="15" fill="#5c6bc0"/><circle cx="76" cy="54" r="10" fill="#5c6bc0"/><path d="M84 54 L94 57 L84 60 Z" fill="#ffb300"/><circle cx="78" cy="52" r="2" fill="#fff"/>',
    old: L('M18 22 H102') + L('M28 40 V100 H92 V40 H28') + L('M48 24 Q50 56 30 70') + L('M72 24 V62 Q74 70 90 70'),
    words: [W('東西', '동서', '동쪽과 서쪽'), W('西門', '서문', '서쪽 문'), W('西山', '서산', '서쪽 산')],
  },
  {
    char: '南', hun: '남녘', eum: '남', kind: 'memory',
    story: '울타리(冂) 안에서 풀과 나무가 쑥쑥 자라요. 햇볕이 잘 드는 따뜻한 "남쪽"이에요.',
    note: '💡 옛 글자는 매달아 치는 악기 모양이었고, 소리를 빌려 "남쪽"으로 썼다고 해요.',
    pic: '<circle cx="60" cy="18" r="12" fill="#ffd54f"/><path d="M20 112 V44 H100 V112" stroke="#8d6e63" stroke-width="6" fill="none"/><path d="M40 104 C40 86 48 76 42 64 M60 104 C60 82 66 70 60 56 M80 104 C80 86 74 76 80 64" stroke="#43a047" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="42" cy="62" r="6" fill="#66bb6a"/><circle cx="60" cy="54" r="7" fill="#66bb6a"/><circle cx="80" cy="62" r="6" fill="#66bb6a"/>',
    old: L('M22 20 H98') + L('M60 8 V34') + L('M28 40 V108') + L('M28 40 H92 V100 Q92 108 82 106') + L('M48 52 L54 62') + L('M72 52 L66 62') + L('M42 70 H78') + L('M40 86 H80') + L('M60 70 V106'),
    words: [W('南北', '남북', '남쪽과 북쪽'), W('南門', '남문', '남쪽 문'), W('南西', '남서', '남쪽과 서쪽 사이')],
  },
  {
    char: '北', hun: '북녘', eum: '북', kind: 'picture',
    story: '두 사람이 등을 맞대고 앉은 그림이에요. "등지다" → 해를 등지는 쪽이 "북쪽"이에요.',
    note: '"달아나다"라는 뜻일 때는 "배"라고도 읽어요 (敗北 패배).',
    pic: '<circle cx="36" cy="26" r="12" fill="#f2c29b"/><circle cx="84" cy="26" r="12" fill="#f2c29b"/><path d="M42 40 Q50 66 52 100 M42 56 L20 66 M50 100 H28" stroke="#5c6bc0" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M78 40 Q70 66 68 100 M78 56 L100 66 M68 100 H92" stroke="#ef5350" stroke-width="10" stroke-linecap="round" fill="none"/>' + GROUND,
    old: L('M46 14 V100 Q46 106 30 104') + L('M18 48 H46') + L('M22 78 L46 66') + L('M74 14 V96 Q76 106 102 102') + L('M100 44 L74 58'),
    words: [W('南北', '남북', '남쪽과 북쪽'), W('北門', '북문', '북쪽 문'), W('東北', '동북', '동쪽과 북쪽 사이')],
  },
  {
    char: '門', hun: '문', eum: '문', kind: 'picture',
    story: '양쪽으로 여는 대문 두 짝 그림이에요. 왼쪽 문 한 짝, 오른쪽 문 한 짝!',
    pic: '<rect x="14" y="14" width="44" height="90" rx="4" fill="#a1887f" stroke="#5d4037" stroke-width="4"/><rect x="62" y="14" width="44" height="90" rx="4" fill="#a1887f" stroke="#5d4037" stroke-width="4"/><path d="M14 40 H58 M62 40 H106" stroke="#5d4037" stroke-width="3"/><circle cx="52" cy="64" r="4" fill="#ffd54f"/><circle cx="68" cy="64" r="4" fill="#ffd54f"/>' + GROUND,
    old: L('M20 14 V108') + L('M20 14 H50 V60 H20') + L('M20 36 H50') + L('M100 14 V100 Q100 108 88 106') + L('M70 14 H100') + L('M70 14 V60 H100') + L('M70 36 H100'),
    words: [W('東門', '동문', '동쪽 문'), W('水門', '수문', '물을 막고 여는 문'), W('大門', '대문', '큰 문')],
  },
];

/** 반대·짝꿍 말 */
export const PAIRS: [string, string][] = [
  ['父', '母'], ['兄', '弟'], ['男', '女'], ['東', '西'], ['南', '北'], ['日', '月'], ['水', '火'],
];

/** 단계 — 주제별로 다섯 글자씩 */
export interface HanjaUnit { title: string; emoji: string; chars: string[] }
export const HANJA_UNITS: HanjaUnit[] = [
  { title: '숫자 하나~다섯', emoji: '🔢', chars: ['一', '二', '三', '四', '五'] },
  { title: '숫자 여섯~열', emoji: '🔟', chars: ['六', '七', '八', '九', '十'] },
  { title: '해·달·불·물·나무', emoji: '☀️', chars: ['日', '月', '火', '水', '木'] },
  { title: '쇠·흙·사람·아이', emoji: '🧒', chars: ['金', '土', '人', '子', '女'] },
  { title: '우리 가족', emoji: '👨‍👩‍👦', chars: ['父', '母', '兄', '弟', '男'] },
  { title: '방향과 문', emoji: '🧭', chars: ['東', '西', '南', '北', '門'] },
];

export function hanjaOf(char: string): Hanja | undefined {
  return HANJA.find(h => h.char === char);
}

/** "흙 토" */
export function hunEum(h: Hanja): string {
  return `${h.hun} ${h.eum}`;
}

/**
 * 소리가 특별히 바뀌는 낱말 — 六月은 "육월"이 아니라 "유월", 十月은 "십월"이 아니라 "시월".
 * 맞는 읽기지만 7살에게는 "육월"이 틀렸다는 게 헷갈리므로 읽기 문제에는 내지 않는다
 * (한자 카드의 활용 단어와 설명에는 그대로 보여 준다).
 */
export const SPECIAL_READINGS = new Set(['유월', '시월']);

/** 8급 글자로만 된 단어인지 — 읽기(독음) 문제에 쓴다. 소리가 바뀌는 낱말(유월·시월)은 뺀다 */
export function isExamWord(w: HanjaWord): boolean {
  if (SPECIAL_READINGS.has(w.reading)) return false;
  return Array.from(w.hanja).every(c => HANJA.some(h => h.char === c));
}
