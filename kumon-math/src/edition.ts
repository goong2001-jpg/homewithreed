/**
 * 배포판 스위치.
 *  - 기본(우리 집): 영어·책장·한자·놀이터 탭이 다 있는 앱
 *  - REACT_APP_EDITION=hanja : 친구들에게 나눠 주는 "한자 8급"만 있는 앱
 *    (우리 집 보상 쿠폰 — 500원·로블록스·TV — 은 빼고 칭찬 도장을 준다. 아이 이름은 친구가 직접 적는다)
 * 빌드: REACT_APP_EDITION=hanja PUBLIC_URL=/homewithreed/hanja BUILD_PATH=build-hanja npm run build
 */
export const HANJA_ONLY = process.env.REACT_APP_EDITION === 'hanja';
