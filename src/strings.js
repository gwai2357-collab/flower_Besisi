// 문구 꺼내기. 언어는 처음 켤 때 정해진다(주소의 ?lang=en 또는 이 브라우저에 저장된 선택). 바꾸면 페이지를 다시 불러와서 모든 화면·목록이 처음부터 그 언어로 만들어진다.
// 영어판: src/strings.en.js 를 한국어 파일(strings.ko.js)과 같은 구조로 채운다(틀은 python tools/strings_scaffold.py). 비워 둔 칸은 한국어로 나온다.
import ko from './strings.ko.js';
import en from './strings.en.js';
const LANGS = { ko, en };
const KEY = 'besisi.lang';
let cur = 'ko';
try { const q = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY); if (q && LANGS[q]){ cur = q; if (new URLSearchParams(location.search).get('lang')) localStorage.setItem(KEY, q); } } catch (e) { /* 저장 못 해도 한국어로 */ }
if (typeof document !== 'undefined') document.documentElement.lang = cur;
export const getLang = () => cur;
export const LANG_LIST = Object.keys(LANGS);
export function setLang(l){ if (!LANGS[l] || l === cur) return; try { localStorage.setItem(KEY, l); } catch (e) { /* 무시 */ } location.reload(); }
const dig = (o, key) => key.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const empty = v => v == null || v === '' || (Array.isArray(v) && v.length === 0);
// 언어별 값. 비어 있는 칸은 한국어로 채운다(배열·객체는 칸마다 채움).
const fill = (a, b) => {
  if (Array.isArray(b)) return b.map((x, i) => (Array.isArray(a) && !empty(a[i]) ? fill(a[i], x) : x));
  if (b && typeof b === 'object') { const o = {}; for (const k in b) o[k] = fill(a && a[k], b[k]); return o; }
  return empty(a) ? b : a;
};
const pick = key => (cur === 'ko' ? dig(ko, key) : fill(dig(LANGS[cur], key), dig(ko, key)));
export function t(key, vars){
  let v = pick(key);
  if (v == null) return `[${key}]`;
  if (typeof v === 'string' && vars) for (const k in vars) v = v.replaceAll(`{${k}}`, vars[k]);
  return v;
}
export const has = key => pick(key) != null;
