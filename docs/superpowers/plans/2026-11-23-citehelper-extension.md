# CiteHelper Browser Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Chrome/Edge MV3 extension that builds APA 7 and MLA 9 citations (manual entry, current page, DOI, ISBN), keeps them in projects, and exports a formatted Word file, with a zh/en UI and a teaching mode.

**Architecture:** Pure-function core (`src/core`, `src/lookup`) that turns a `Source` object into rich-text runs; thin UI pages (`src/popup`, `src/manager`) that share one form component (`src/ui`). Everything is plain ES modules loaded directly by the browser — no bundler.

**Tech Stack:** JavaScript ES modules, Chrome Manifest V3, `node --test` (unit), Playwright + bundled Chromium (e2e), vendored `docx@9.8.1` ESM build (MIT), `sharp` (icon generation only, dev time).

**Spec:** `docs/superpowers/specs/2026-11-23-citation-generator-design.md`

## Global Constraints

- Manifest V3; `permissions` exactly `["activeTab", "scripting", "storage", "clipboardWrite"]`; `host_permissions` exactly `["https://api.crossref.org/*", "https://openlibrary.org/*"]`.
- No build step: files in `src/` are what the browser loads. Relative imports with `.js` extensions.
- Styles: APA 7th edition and MLA 9th edition only; style registry must make adding a style one new file + one registry line.
- Source types: `book`, `chapter`, `journal`, `webpage`, `news`, `video`.
- UI languages `zh` and `en`, switchable at runtime, default `zh`.
- Autofilled data never saves without the user pressing Save in the form.
- Network calls time out after 8000 ms and never throw into the UI; failures show a message and leave manual entry usable.
- All user/page text rendered into HTML goes through `escapeHtml` (page metadata is untrusted).
- Tests: `npm test` = `node --test tests/unit/`; `npm run e2e` = `node --test tests/e2e/`. Node ≥ 20.

## Review Focus

1. Titles ending in `?` or `!` — no doubled punctuation (`Why?.`) in either style. → Task 1 (`endWith`) and Tasks 4–5 tests.
2. Sparse sources (no author, no date, no publisher, no pages) — output never contains `undefined`, `()`, `, ,` or a dangling comma. → Tasks 4–5 "sparse" tests.
3. Offline / 404 / timeout / malformed JSON on lookup — returns `{ok:false, error}` instead of throwing. → Task 7 tests.
4. Page metadata containing HTML (`<img onerror>` in a title) — rendered as text, not markup. → Task 1 `toHtml` test, Task 11 e2e.
5. Unusual names: single-word (`Plato`), organisations, hyphenated given names, Crossref ALL-CAPS families, Chinese characters. → Task 2 tests.

---

## Data model (pinned here; every task uses these shapes)

```js
// Author
{ kind: 'person'|'org', family: string, given: string, original: string }
// kind 'org': name lives in `family`. `original` = Chinese characters (optional).

// DateParts
{ year: number|null, month: number|null, day: number|null }

// Source
{
  id: string, type: 'book'|'chapter'|'journal'|'webpage'|'news'|'video',
  isChinese: boolean,
  authors: Author[], editors: Author[],
  title: string,            // as entered (Chinese characters when isChinese)
  titleRomanized: string,   // pinyin, APA uses it when isChinese
  titleTranslation: string, // English translation, shown in [ ]
  containerTitle: string,   // journal / website / newspaper / book (for chapter) / platform (video)
  publisher: string, edition: string,
  volume: string, issue: string, pages: string,
  date: DateParts, accessed: DateParts,
  url: string, doi: string, createdAt: number
}

// Run (rich text)
{ text: string, italic: boolean }

// Store (chrome.storage.local key "citehelper")
{ version: 1, lang: 'zh'|'en', teach: boolean, activeProjectId: string,
  projects: [{ id, name, style: 'apa7'|'mla9', sources: Source[] }] }
```

---

### Task 1: Scaffold, git, and rich-text runs

**Files:**
- Create: `package.json`, `.gitignore`, `src/core/richtext.js`
- Test: `tests/unit/richtext.test.js`

**Interfaces:**
- Produces: `class RunBuilder { add(text, italic=false): this; addRuns(runs): this; endWith(ch): this; isEmpty(): boolean; runs(): Run[] }`, `toPlain(runs): string`, `toHtml(runs): string`, `escapeHtml(s): string`.

- [ ] **Step 1:** `git init`, `package.json` (`"type":"module"`, scripts `test`, `e2e`, `icons`), `.gitignore` (`node_modules`, `*.zip`, `test-results`).
- [ ] **Step 2: Write failing tests**

```js
test('merges adjacent runs of same style', () =>
  assert.deepEqual(new RunBuilder().add('a').add('b').add('c', true).runs(),
    [{text:'ab',italic:false},{text:'c',italic:true}]));
test('endWith skips when text already ends in . ? !', () => {
  assert.equal(toPlain(new RunBuilder().add('Why?', true).endWith('.').runs()), 'Why?');
  assert.equal(toPlain(new RunBuilder().add('Done').endWith('.').runs()), 'Done.');
});
test('endWith adds non-italic punctuation after italic text', () =>
  assert.deepEqual(new RunBuilder().add('Title', true).endWith('.').runs(),
    [{text:'Title',italic:true},{text:'.',italic:false}]));
test('toHtml escapes and wraps italics', () =>
  assert.equal(toHtml([{text:'<img onerror=x>',italic:false},{text:'A&B',italic:true}]),
    '&lt;img onerror=x&gt;<i>A&amp;B</i>'));
test('add ignores empty strings', () => assert.ok(new RunBuilder().add('').isEmpty()));
```

- [ ] **Step 3:** Run `npm test` → FAIL (module not found).
- [ ] **Step 4:** Implement `src/core/richtext.js`. `endWith(ch)` looks at the last character of the built text: skip `.` if it is `.`/`?`/`!`; skip `,` if it is `?`/`!` (both styles drop a comma after a question mark); otherwise append `ch` as a non-italic run. Add a test for the comma case.
- [ ] **Step 5:** `npm test` → PASS. Commit `feat: rich text runs`.

### Task 2: Names and dates

**Files:**
- Create: `src/core/names.js`, `src/core/dates.js`
- Test: `tests/unit/names.test.js`, `tests/unit/dates.test.js`

**Interfaces:**
- Produces:
  - `parseNameString(s): Author` — `"John A. Smith"`→person Smith/John A.; `"Smith, John"`→Smith/John; `"Plato"`→person family Plato given ''; `"王小明"`→family 王 given 小明 original 王小明.
  - `fixCase(s): string` — ALL-CAPS → Capitalized (`"SMITH"`→`"Smith"`, `"O'NEIL"`→`"O'Neil"`), mixed case untouched.
  - `initials(given): string` — `"John Andrew"`→`"J. A."`, `"Mary-Ann"`→`"M.-A."`, `"J.K."`→`"J. K."`, `""`→`""`.
  - `apaAuthorName(a)`, `apaEditorName(a)` (initials first: `"M. Lee"`), `mlaFirstAuthorName(a, isChinese)` (`"Smith, John"`; Chinese → `"Wang Xiaoming"`), `mlaOtherAuthorName(a)` (`"Mary Lee"`).
  - `parseDate(s): DateParts` — accepts ISO `2023-03-05`, `2023-03`, `2023`, `2023-03-05T10:00:00Z`, `"March 5, 2023"`; garbage → all null.
  - `MONTHS_EN` (full), `MLA_MONTHS` (`Jan.`,`Feb.`,`Mar.`,`Apr.`,`May`,`June`,`July`,`Aug.`,`Sept.`,`Oct.`,`Nov.`,`Dec.`).

- [ ] **Step 1:** Write tests for every example above plus: org author `apaAuthorName({kind:'org',family:'World Health Organization'})` → `'World Health Organization'`; person with empty given → `'Plato'` in both styles; Chinese `apaAuthorName({family:'Wang',given:'Xiaoming'})` → `'Wang, X.'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat: names and dates`.

### Task 3: Source model and identifiers

**Files:**
- Create: `src/core/models.js`
- Test: `tests/unit/models.test.js`

**Interfaces:**
- Produces: `SOURCE_TYPES` (array, order above); `FIELDS_BY_TYPE: Record<type, string[]>` (field keys shown in the form, in display order); `createSource(partial={}): Source` (fills every key, new id via `crypto.randomUUID()`); `normalizeDoi(s): string|null` (strips `https://doi.org/`, `http://dx.doi.org/`, `doi:`; valid iff `/^10\.\d{4,9}\/\S+$/`); `normalizeIsbn(s): string|null` (strips spaces/hyphens, validates ISBN-10 incl. `X` and ISBN-13 checksums); `detectIdentifier(s): {kind:'doi'|'isbn'|'url'|null, value}`.
- `FIELDS_BY_TYPE`:
  - book: authors, title, edition, publisher, date, doi, url
  - chapter: authors, title, editors, containerTitle, edition, pages, publisher, date, doi
  - journal: authors, title, containerTitle, volume, issue, pages, date, doi, url
  - webpage: authors, title, containerTitle, date, url, accessed
  - news: authors, title, containerTitle, date, url
  - video: authors, title, containerTitle, date, url

- [ ] **Step 1: Failing tests** — `createSource({type:'book'}).authors` deep-equals `[]` and `date` deep-equals `{year:null,month:null,day:null}`; `normalizeDoi('https://doi.org/10.1038/nphys1170')==='10.1038/nphys1170'`; `normalizeDoi('hello')===null`; `normalizeIsbn('978-0-306-40615-7')==='9780306406157'`; `normalizeIsbn('9780306406158')===null`; `normalizeIsbn('0-306-40615-2')==='0306406152'`; `detectIdentifier('https://x.com/a').kind==='url'`.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: source model`.

### Task 4: APA 7 formatter

**Files:**
- Create: `src/core/styles/apa7.js`, `src/core/titlecase.js`
- Test: `tests/unit/apa7.test.js`, `tests/unit/titlecase.test.js`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `apa7 = { id:'apa7', label:'APA 7', heading:'References', entry(source): Run[], inText(source, page=''): Run[], sortKey(source): string }`; `titleCase(s)`, `sentenceCase(s)` in `titlecase.js` (`sentenceCase` is used only by the form's "convert" button).

Rules: APA keeps titles exactly as entered. 1–20 authors listed, `&` before last, comma before `&` when ≥2; 21+ → first 19, `. . .`, last. No author → title moves to author slot. Pages: hyphen → en dash. DOI wins over URL, printed `https://doi.org/<doi>`. No period after a trailing URL/DOI. Website name omitted when identical to the author. Book/journal/chapter dates are year only; webpage/news/video use `(Year, Month Day)`; missing → `(n.d.)`. Edition `"2"` → `(2nd ed.)`, non-numeric → `(<text> ed.)`. Chinese: title slot uses `titleRomanized || title`, then ` [<titleTranslation>]` non-italic.

- [ ] **Step 1: Failing tests** (assert `toPlain` and, where italics matter, `toHtml`)

```js
book:    'Smith, J. A. (2020). The art of citation (2nd ed.). Oxford University Press.'
         html contains '<i>The art of citation</i>'
journal: 'Smith, J., & Lee, M.-A. (2019). Learning to cite. Journal of Writing, 12(3), 45–67. https://doi.org/10.1234/jw.2019.003'
         html contains '<i>Journal of Writing</i>, <i>12</i>(3)'
chapter: 'Smith, J. (2018). Citing in context. In M. Lee & K. Park (Eds.), Handbook of writing (pp. 10–25). Academic Press.'
webpage: 'Smith, J. (2023, March 5). How to cite a website. Cite Guide. https://example.com/cite'
webpage no author: 'How to cite a website. (2023, March 5). Cite Guide. https://example.com/cite'
news:    'Smith, J. (2024, January 2). Schools adopt new rules. The Boston Globe. https://example.com/news'
video:   'Crash Course. (2019, July 12). The scientific revolution [Video]. YouTube. https://www.youtube.com/watch?v=abc'
chinese: 'Wang, X. (2012). Shuxue zhi mei [The beauty of mathematics]. Posts & Telecom Press.'
question title: 'Lee, M. (2021). Why cite? Academic Press.'           // no "?."
sparse:  createSource({type:'webpage', title:'Untitled page'}) → 'Untitled page. (n.d.).'  // no undefined, no ", ."
21 authors: contains ', . . . ' and ends author list with last author
inText:  (Smith, 2020) | (Smith & Lee, 2019) | (Smith et al., 2021) | (Smith, 2020, p. 15) | (Smith, 2020, pp. 15–17) | (Smith, n.d.)
inText no author webpage: html '(<i>How to cite a website</i>, 2023)'
titleCase('the art of citation: a guide to the sources') === 'The Art of Citation: A Guide to the Sources'
titleCase('iPhone and NASA in space') === 'iPhone and NASA in Space'
sentenceCase('The Art Of Citation: A Guide') === 'The art of citation: A guide'
```

- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: APA 7 formatter`.

### Task 5: MLA 9 formatter and style registry

**Files:**
- Create: `src/core/styles/mla9.js`, `src/core/styles/index.js`
- Test: `tests/unit/mla9.test.js`, `tests/unit/styles.test.js`

**Interfaces:**
- Produces: `mla9` with the same shape as `apa7` (`heading:'Works Cited'`); `STYLES = {apa7, mla9}`; `getStyle(id)`; `formatBibliography(sources, styleId): Run[][]` (sorted by `sortKey`, case-insensitive, leading `a/an/the` and quote marks ignored).

Rules: MLA applies `titleCase` to Latin-script titles and container titles (not to Chinese text, not to translations). Article/chapter/page titles in curly quotes `“ ”` with the period/comma inside. Authors: 1 → `Smith, John.`; 2 → `Smith, John, and Mary Lee.`; 3+ → `Smith, John, et al.`; Chinese source → `Wang Xiaoming.` (no comma). Dates `5 Mar. 2023` / `Mar. 2023` / `2023`. URLs drop `http://`/`https://`; DOI printed `https://doi.org/<doi>`. Pages `pp. ` (or `p. ` single), hyphen, MLA inclusive-number rule (second number full through 99; above 99 give last two digits unless more needed). Video: no author slot; `uploaded by <author>` after platform. Accessed date appended as ` Accessed 20 Nov. 2026.` when set. Entry ends with a period.

- [ ] **Step 1: Failing tests**

```js
book:    'Smith, John Andrew. The Art of Citation. 2nd ed., Oxford University Press, 2020.'
journal: 'Smith, John, and Mary-Ann Lee. “Learning to Cite.” Journal of Writing, vol. 12, no. 3, 2019, pp. 45-67, https://doi.org/10.1234/jw.2019.003.'
chapter: 'Smith, John. “Citing in Context.” Handbook of Writing, edited by Mary Lee and Kim Park, Academic Press, 2018, pp. 10-25.'
webpage: 'Smith, John. “How to Cite a Website.” Cite Guide, 5 Mar. 2023, example.com/cite.'
webpage + accessed: ends with 'example.com/cite. Accessed 20 Nov. 2026.'
news:    'Smith, John. “Schools Adopt New Rules.” The Boston Globe, 2 Jan. 2024, example.com/news.'
video:   '“The Scientific Revolution.” YouTube, uploaded by Crash Course, 12 July 2019, www.youtube.com/watch?v=abc.'
chinese: 'Wang Xiaoming. 数学之美 [The beauty of mathematics]. Posts & Telecom Press, 2012.'
three authors: starts 'Smith, John, et al. '
question title: 'Lee, Mary. “Why Cite?” Journal of Writing, 2021.'   // no '?.' or '?,'
pages rule: '103-104'→'pp. 103-04', '395-401'→'pp. 395-401', '89-135'→'pp. 89-135', '12'→'p. 12'
sparse: createSource({type:'webpage', title:'untitled page'}) → '“Untitled Page.”'
inText: (Smith 15) | (Smith and Lee 45) | (Smith et al. 12) | (Smith) | no author → (“How to Cite a Website”)
registry: formatBibliography([zhang, adams, untitledBook('The zebra')], 'apa7') → Adams…, The zebra…, Zhang…  (sort key ignores leading "The": "zebra" < "zhang")
```

- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: MLA 9 formatter and registry`.

### Task 6: Teaching mode and translations

**Files:**
- Create: `src/core/validate.js`, `src/i18n.js`
- Test: `tests/unit/validate.test.js`, `tests/unit/i18n.test.js`

**Interfaces:**
- Produces: `checkSource(source, styleId): {field, level:'warn'|'info', key}[]`; `t(key, lang, vars={})` (with `{name}` interpolation; unknown key returns the key); `STRINGS = {zh:{...}, en:{...}}`; help keys `help.<field>` for every field in `FIELDS_BY_TYPE`, `type.<type>` for every type.
- Checks: missing title → warn `issue.noTitle`; no authors → info `issue.noAuthor` (explains title moves forward); APA no year → info `issue.noDateApa` (n.d.); journal without volume → warn; webpage/news/video without url → warn; APA and a title with ≥3 Capitalized words → info `issue.apaSentenceCase`; Chinese source in APA without `titleRomanized` → warn `issue.needPinyin`; Chinese author without given/family pinyin → warn.

- [ ] **Step 1: Failing tests** — each check above fires on a minimal source and does not fire on the Task 4 journal example; `t('app.name','zh')==='引用助手'`; `t('app.name','en')==='CiteHelper'`; every key in `STRINGS.zh` exists in `STRINGS.en` and vice versa; every `help.*`/`type.*` key required by `FIELDS_BY_TYPE`/`SOURCE_TYPES` exists.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: teaching checks and i18n`.

### Task 7: DOI and ISBN lookup

**Files:**
- Create: `src/lookup/http.js`, `src/lookup/crossref.js`, `src/lookup/openlibrary.js`
- Create fixtures: `tests/fixtures/crossref-journal.json`, `tests/fixtures/crossref-chapter.json`, `tests/fixtures/openlibrary.json` (hand-written in the real APIs' response shapes)
- Test: `tests/unit/lookup.test.js`

**Interfaces:**
- Produces: `fetchJson(url, {fetchFn=fetch, timeoutMs=8000}): Promise<{ok:true,data}|{ok:false,error:'offline'|'notFound'|'timeout'|'bad'}>`; `parseCrossref(json): Partial<Source>`; `lookupDoi(doi, opts)` → `{ok, source?, error?}`; `parseOpenLibrary(json, isbn): Partial<Source>|null`; `lookupIsbn(isbn, opts)`.
- Endpoints: `https://api.crossref.org/works/<encoded doi>`; `https://openlibrary.org/api/books?bibkeys=ISBN:<isbn>&format=json&jscmd=data`.
- Crossref mapping: `type` `journal-article`→journal, `book`/`monograph`→book, `book-chapter`→chapter, else journal; `title[0]`; `container-title[0]`; `author[]` given/family via `fixCase`, `name` only → org; `editor[]`; `issued['date-parts'][0]`; `volume`, `issue`, `page`, `publisher`, `DOI`. Strip JATS tags (`<jats:italic>`) from titles.
- Open Library: `title` + `: subtitle`, `authors[].name` via `parseNameString`, `publishers[0].name`, `publish_date` via `parseDate`.

- [ ] **Step 1: Failing tests** — fixtures parse to expected `type/title/authors/date/volume/pages`; `fetchJson` with a fake fetch that rejects `TypeError` → `{ok:false,error:'offline'}`; status 404 → `notFound`; never-resolving fetch with `timeoutMs:50` → `timeout`; invalid JSON → `bad`; Open Library `{}` → `lookupIsbn` returns `{ok:false,error:'notFound'}`.
- [ ] **Steps 2–5:** FAIL → implement (`AbortController` for timeout) → PASS → commit `feat: DOI and ISBN lookup`.

### Task 8: Current-page metadata

**Files:**
- Create: `src/lookup/pagemeta.js`
- Test: `tests/unit/pagemeta.test.js`

**Interfaces:**
- Produces:
  - `extractPageMeta(): RawMeta` — self-contained (no imports, no closures; it is passed to `chrome.scripting.executeScript({func})`). Returns `{url, title: document.title, canonical, metas: [[nameOrProperty, content], ...], jsonld: [string, ...], lang: document.documentElement.lang}`.
  - `parsePageMeta(raw): Partial<Source>` — priority: `citation_*` (Highwire) → JSON-LD (`Article/NewsArticle/ScholarlyArticle/VideoObject/Book`, `author` string|object|array, `datePublished`, `publisher.name`) → `og:*`/`article:*`/`author`/`dc.*` → `document.title`. Type: `citation_journal_title` → journal; `citation_doi` or DOI in url → also sets `doi`; YouTube/Vimeo/Bilibili host or `VideoObject` → video (`containerTitle` YouTube/Vimeo/Bilibili); `NewsArticle` or `og:type=article` with `article:published_time` → news; else webpage. `containerTitle` from `og:site_name`, else hostname without `www.`. Title: strip a trailing ` | Site` / ` - Site` suffix when it equals the site name. `isChinese` when `lang` starts with `zh` or the title contains CJK.

- [ ] **Step 1: Failing tests** with inline `RawMeta` objects: a Highwire journal page; a news page with JSON-LD `NewsArticle` and author array; a plain blog (only `og:*`); a YouTube page; a page with nothing but `document.title = "Hello | My Site"` and `og:site_name=My Site` → title `Hello`; a Chinese page.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: page metadata parsing`.

### Task 9: Storage

**Files:**
- Create: `src/storage.js`
- Test: `tests/unit/storage.test.js`

**Interfaces:**
- Produces: `createStore(area = chrome.storage.local)` returning `{ load(): Promise<Store>, save(store): Promise<void>, addSource(projectId, source), updateSource(projectId, source), deleteSource(projectId, id), createProject(name): Promise<Project>, renameProject(id, name), deleteProject(id), setActive(id), setStyle(projectId, styleId), setPrefs({lang?, teach?}) }`; `memoryArea()` (in-memory fake with `get/set` for tests); `defaultStore()` creates one project named `我的第一个项目` / style `apa7`, `lang:'zh'`, `teach:true`.
- Every mutator loads, changes, saves, returns the new `Store`. Deleting the last project recreates a default one; deleting the active project activates the first remaining one.

- [ ] **Step 1: Failing tests** for defaults, add/update/delete source, delete active project, delete last project, and that `load()` on garbage (`{citehelper: 42}`) returns defaults.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: storage`.

### Task 10: Word export and clipboard

**Files:**
- Create: `vendor/docx.mjs` (copy of `/opt/npm-tools/node_modules/docx/dist/index.mjs`), `vendor/docx-LICENSE`, `src/export-docx.js`, `src/clipboard.js`
- Test: `tests/unit/export-docx.test.js`

**Interfaces:**
- Produces: `buildDocx(entries: Run[][], heading: string): Promise<Blob|Buffer>` (uses `Packer.toBlob` when `Blob` with `arrayBuffer` and `document` exist, else `Packer.toBuffer`); `downloadBlob(blob, filename)` (anchor + object URL; no `downloads` permission); `copyRich(entries: Run[][]): Promise<boolean>` (writes `text/html` + `text/plain` `ClipboardItem`; html paragraphs use `margin-left:0.5in;text-indent:-0.5in;line-height:2`).
- Document: Times New Roman 12 pt, double spacing (line 480), heading centered (bold for APA, plain for MLA — pass `{bold}` derived from style id), each entry a paragraph with hanging indent 720 twips, italic runs preserved.

- [ ] **Step 1: Failing test** — build a docx with one APA journal entry, write to tmp, `unzip -p file word/document.xml`; assert it contains `w:hanging="720"`, `<w:i/>`, `Journal of Writing`, `References`, `w:line="480"`.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: docx export and rich copy`.

### Task 11: Manifest, icons, shared form, popup, e2e harness

**Files:**
- Create: `manifest.json`, `tools/make-icons.mjs`, `icons/icon{16,32,48,128}.png`, `src/ui/form.js`, `src/ui/common.css`, `src/popup/popup.html`, `src/popup/popup.js`, `src/popup/popup.css`, `tests/e2e/harness.js`, `tests/e2e/fixtures/article.html`, `tests/e2e/popup.test.js`

**Interfaces:**
- Consumes: everything above.
- Produces: `renderSourceForm(container, source, {lang, teach, styleId, onChange}): {getSource(): Source, setSource(s), destroy()}` — fields from `FIELDS_BY_TYPE`, author/editor rows (person/org toggle, family, given, Chinese-name field when `isChinese`), date as three small inputs (year/month/day), type select, "中文来源" checkbox, "转为句首大写" button next to title when style is APA, teaching hints (`checkSource` + `help.*`) under each field when `teach` is on. Live preview area (entry + in-text with page box) is part of the form.
- Harness: `launchExtension({hostPermissions=[]})` copies the extension to a tmp dir, adds the extra host permissions to the copy's manifest, launches Playwright `chromium.launchPersistentContext('', {headless:true, channel:'chromium', args:[--disable-extensions-except, --load-extension]})`, returns `{ctx, extId, close}`; `serveFixtures()` → local http server on a random port.
- Popup flow: header (project select, APA/MLA toggle, 中/EN toggle, link to manager) → "引用当前网页" button → DOI/ISBN/URL input + 查找 → form → 保存. Target tab = `?tab=<id>` query param if present, else active tab of last focused window. Status line shows translated lookup errors.

- [ ] **Step 1:** Icon script (sharp renders an SVG: rounded square, quote mark, `#2F6FEB`) → run `npm run icons`, check 4 PNGs exist.
- [ ] **Step 2: Failing e2e tests** — (a) popup opens, defaults to Chinese, switching to EN changes the button text; (b) with `hostPermissions:['http://127.0.0.1/*']`, open fixture article (Highwire meta + a title containing `<img src=x onerror=window.__xss=1>`), open popup with `?tab=<id>`, click 引用当前网页 → title field filled, preview text shows the literal `<img` and `window.__xss` is undefined; (c) manual book entry → preview equals Task 4 book string; Save → `chrome.storage.local` has 1 source; (d) DOI lookup with network blocked (`ctx.route('**/api.crossref.org/**', r => r.abort())`) → status shows the offline message and inputs stay enabled.
- [ ] **Step 3:** Run `npm run e2e` → FAIL. **Step 4:** Implement. **Step 5:** PASS. Load `manifest.json` permission assertions into a unit test (exact arrays from Global Constraints). Commit `feat: popup`.

### Task 12: Project manager page

**Files:**
- Create: `src/manager/manager.html`, `src/manager/manager.js`, `src/manager/manager.css`, `tests/e2e/manager.test.js`

**Interfaces:**
- Consumes: `createStore`, `formatBibliography`, `renderSourceForm`, `buildDocx`, `downloadBlob`, `copyRich`, `t`.
- Layout: left sidebar (projects, 新建, rename, delete with `confirm`-free inline "再点一次确认" button), main: style toggle, language toggle, teaching toggle, "复制全部", "导出 Word", sorted entry list rendered with `toHtml`; each entry has 编辑 (opens the form in a side panel), 复制, 删除, and a small in-text preview.
- Export filename: `<project name>-<APA|MLA>.docx`.

- [ ] **Step 1: Failing e2e tests** — seed storage with 3 sources; list shows them sorted; switching to MLA re-renders with `Works Cited`; edit a title and save → list updates; delete → 2 left; create + rename + delete project; 导出 Word triggers a download whose file name ends with `.docx` (Playwright `waitForEvent('download')`) and the file unzips to XML containing the entries; 复制全部 puts html on the clipboard (grant `clipboard-read`/`clipboard-write`).
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat: project manager`.

### Task 13: README, packaging, final verification

**Files:**
- Create: `README.md` (Chinese first, English after: what it is, install via "加载已解压的扩展程序", usage, how to run tests, CAS notes: suggested user-testing checklist and reflection prompts), `tools/package.mjs` (zips the extension files only — `manifest.json`, `src/`, `vendor/`, `icons/` — into `citehelper.zip`).

- [ ] **Step 1:** `npm test` and `npm run e2e` → all PASS.
- [ ] **Step 2:** Take Playwright screenshots of popup and manager (zh) to `docs/screenshots/` and look at them.
- [ ] **Step 3:** `node tools/package.mjs` → zip exists, contains no `tests/` or `docs/`.
- [ ] **Step 4:** Commit `docs: README and packaging`.
