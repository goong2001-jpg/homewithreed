// 그림책 내용은 전부 여기서 고친다.
// word = 화면 글자, more = 그림을 눌렀을 때 이어지는 말, img = 그림이나 사진, color = 그림 뒤 바탕색
// 소리 파일: audio/<id>.mp3 (넘겼을 때) · audio/<id>-tap.mp3 (그림을 눌렀을 때)
// 사진으로 바꾸기: img 폴더에 dog.jpg 를 올리고 아래 img 를 'img/dog.jpg' 로 고친다.
window.WORDS = [
  { id: 'mom',    word: '엄마',   more: '안녕',       img: 'img/mom.svg',    color: '#f6a5a0' },
  { id: 'dad',    word: '아빠',   more: '안녕',       img: 'img/dad.svg',    color: '#8cc7b5' },
  { id: 'sister', word: '누나',   more: '사랑해',     img: 'img/sister.svg', color: '#ee8f7c' },
  { id: 'dog',    word: '강아지', more: '멍멍',       img: 'img/dog.svg',    color: '#a9d2ea' },
  { id: 'cat',    word: '고양이', more: '야옹',       img: 'img/cat.svg',    color: '#c5d98a' },
  { id: 'water',  word: '물',     more: '꿀꺽꿀꺽',   img: 'img/water.svg',  color: '#f9d56e' },
  { id: 'ball',   word: '공',     more: '데굴데굴',   img: 'img/ball.svg',   color: '#7fc08a' },
  { id: 'shoe',   word: '신발',   more: '신어 보자',  img: 'img/shoe.svg',   color: '#f7c59f' },
  { id: 'car',    word: '자동차', more: '부릉부릉',   img: 'img/car.svg',    color: '#8fc6d6' },
  { id: 'banana', word: '바나나', more: '냠냠',       img: 'img/banana.svg', color: '#ef8f8f' },
];
window.BYE = { id: 'bye', word: '안녕, 끝!', img: 'img/bye.svg', color: '#f9d56e' };
