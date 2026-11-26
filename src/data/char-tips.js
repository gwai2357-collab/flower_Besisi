// 캐릭터 꾸미기 화면(send-3-character)에서 말풍선이 중간중간 띄우는 TIP. 첫 번째는 항상 먼저, 나머지는 섞어서 되풀이한다. 문구는 src/strings.ko.js 의 tips.char.
import { t } from '../strings.js';
export const CHAR_TIPS = [...t('tips.char')];
