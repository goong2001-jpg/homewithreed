# 공간 소개 릴스 템플릿 (Remotion)

사진 몇 장으로 9:16 소개 영상(약 27초)을 만든다. 첫 작품: 남양주 놀자람.

- 장면 순서·문구: `src/NoljaVideo.tsx` (장면마다 photo / label / title)
- 디자인(크림 카드, 색연필 밑줄, 정보 카드): `src/Scene.tsx`
- 사진: `public/photos/p1.jpg ...` — 아이 얼굴이 나와서 git에 올리지 않는다(.gitignore)
- 폰트: `public/fonts` (Jua, 나눔펜, OFL 라이선스)
- 렌더링: `npx remotion render NoljaReel out/영상.mp4`
- 캡션·경험담: `CAPTION.md`

새 공간을 만들 때는 사진을 public/photos에 넣고 NoljaVideo.tsx의 문구와 InfoScene의 정보 줄만 바꾼다.
