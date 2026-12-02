// Author names: parsing free text and formatting for APA / MLA.

const CJK = /[㐀-鿿豈-﫿]/;
const COMPOUND_SURNAMES = ['欧阳', '司马', '诸葛', '上官', '东方', '皇甫', '尉迟', '公孙', '慕容',
  '令狐', '长孙', '宇文', '司徒', '夏侯', '端木', '西门', '南宫', '独孤'];
// Common Chinese surnames (covers the large majority of people).
const COMMON_SURNAMES = new Set(Array.from(
  '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤易常温康施文牛樊葛邢安齐乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳管柴蒙鲍华喻祁蒲房滕屈饶解牟艾尤阳时穆农司卓古吉缪简车项连芦麦褚娄窦戚岑景党宫费卜冷晏席卫米柏宗瞿桂全佟应臧闵苟邬边卞姬师和仇栾隋商刁沙荣巫寇桑郎甄丛仲虞敖巩明佘池查麻苑迟邝',
));
// Endings that on their own mark an organization (新华网 needs more care, see below).
const ORG_ENDINGS = ['大学', '学院', '学校', '中学', '小学', '科学院', '研究院', '研究所', '研究中心', '中心', '出版社',
  '报社', '日报', '晚报', '晨报', '时报', '周报', '商报', '汇报', '画报', '新闻网', '电视台', '广播电台', '委员会', '联合会', '基金会',
  '协会', '学会', '公司', '集团', '银行', '医院', '政府', '组织', '办公室', '杂志社', '编辑部', '通讯社'];
// Single-character endings: an organization only if the name does not start with a common surname
// (王建社 is a person, 新华社 is not).
const ORG_ENDING_CHARS = new Set(Array.from('网社报局部署厅委馆站台院所处会'));

function parseChineseName(raw) {
  const s = raw.replace(/\s+/g, '');
  if (ORG_ENDINGS.some((e) => s.length > e.length && s.endsWith(e))) return org(s);
  const first = Array.from(s)[0];
  if (s.length >= 3 && ORG_ENDING_CHARS.has(Array.from(s).pop()) && !COMMON_SURNAMES.has(first)) return org(s);
  if (/[·•・]/.test(s)) return person(s, '', s); // transliterated names: keep whole
  const compound = s.length >= 3 && COMPOUND_SURNAMES.find((c) => s.startsWith(c));
  if (compound) return person(compound, s.slice(compound.length), s);
  if (s.length >= 2 && COMMON_SURNAMES.has(first)) return person(first, s.slice(1), s);
  return person(s, '', s); // unknown surname: do not guess a split
}

const PARTICLES = new Set(['van', 'von', 'de', 'da', 'del', 'della', 'der', 'di', 'du', 'la', 'le', 'den', 'ter', 'dos', 'das']);

export function person(family = '', given = '', original = '') {
  return { kind: 'person', family, given, original };
}

export function org(name = '') {
  return { kind: 'org', family: name, given: '', original: '' };
}

export function hasCJK(s) {
  return CJK.test(s || '');
}

export function parseNameString(input) {
  const s = String(input || '').replace(/\s+/g, ' ').trim();
  if (!s) return person();
  if (hasCJK(s) && !/[A-Za-z]/.test(s)) return parseChineseName(s);
  if (s.includes(',')) {
    const [family, ...rest] = s.split(',');
    return person(family.trim(), rest.join(',').trim());
  }
  const words = s.split(' ');
  if (words.length === 1) return person(words[0]);
  let i = words.length - 1;
  while (i > 1 && PARTICLES.has(words[i - 1].toLowerCase())) i--;
  return person(words.slice(i).join(' '), words.slice(0, i).join(' '));
}

// Crossref sometimes returns "SMITH"; turn ALL CAPS into Capitalized, leave mixed case alone.
export function fixCase(s) {
  const str = String(s || '');
  if (!/[A-Z]/.test(str) || str !== str.toUpperCase()) return str;
  return str.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());
}

export function initials(given) {
  const s = String(given || '').trim();
  if (!s) return '';
  return s
    .replace(/\./g, '. ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.split('-').filter(Boolean).map((part) => `${Array.from(part)[0].toUpperCase()}.`).join('-'))
    .join(' ');
}

const isOrg = (a) => a && a.kind === 'org';

export function apaAuthorName(a) {
  if (isOrg(a)) return a.family;
  const ini = initials(a.given);
  return ini ? `${a.family}, ${ini}` : a.family;
}

export function apaEditorName(a) {
  if (isOrg(a)) return a.family;
  const ini = initials(a.given);
  return ini ? `${ini} ${a.family}` : a.family;
}

export function mlaFirstAuthorName(a, isChinese = false) {
  if (isOrg(a) || !a.given) return a.family;
  return isChinese ? `${a.family} ${a.given}` : `${a.family}, ${a.given}`;
}

export function mlaOtherAuthorName(a, isChinese = false) {
  if (isOrg(a) || !a.given) return a.family;
  return isChinese ? `${a.family} ${a.given}` : `${a.given} ${a.family}`;
}

export function isBlankAuthor(a) {
  return !a || !String(a.family || '').trim() && !String(a.given || '').trim();
}
