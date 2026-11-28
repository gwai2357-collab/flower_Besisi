// 개발용 문: 개발 모드인지 한 곳에서 정한다.
//  · 개발 모드는 숨겨진 스튜디오 페이지(/studio-k7m2/)에서만 켜고 끈다(이 브라우저에 기억: localStorage besisi.dev).
//    예전의 주소 ?dev=1 로 켜는 방법은 없앴다(누구나 켤 수 있어서).
//  · 내 컴퓨터(localhost·127.0.0.1)에서는 늘 개발용 주소 값을 받는다 → tools/bake_*.py 같은 굽기 도구가 그대로 동작.
//  · 시험용 주소 값(?s= ?fps ?demo ?embed ?ex ?peek ?kind ?tab ?tg)은 개발 모드일 때만 읽는다. 일반 사용자에게는 없는 것과 같다.
//  주의: 숨겨진 주소는 '알면 들어올 수 있는' 정도다. 배포 뒤 막으려면 서버에서 이 경로에 로그인·접근 제한을 건다(docs/cleanup-before-launch.md).
export const DEV_KEY = 'besisi.dev';
export const IS_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const flag = () => { try { return !!localStorage.getItem(DEV_KEY); } catch (e) { return false; } };
export const DEV_ON = flag();                                  // 스튜디오에서 켠 개발 모드
export const CAN_DEV = IS_LOCAL || DEV_ON;                     // 시험용 주소 값을 받아도 되는지
export const devQ = new URLSearchParams(CAN_DEV ? location.search : '');   // 개발 모드가 아니면 늘 빈 값
export const DEV_PANEL = DEV_ON || (IS_LOCAL && devQ.get('dev') === '1');  // 화면 위 개발 리모콘·조절 패널
