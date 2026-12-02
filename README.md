# K-pass

**Make APA 7 and MLA 9 citations in one click, right in your browser.**
Works in Chrome and Edge, on Windows and Mac. Free, no account, nothing uploaded.

[中文说明在下面](#中文)

![K-pass popup](docs/screenshots/popup-en.png)

## What it does

- **Cite this page**: click once and K-pass fills in the author, title, site name and date. It recognizes journal articles, news stories and YouTube videos.
- **DOI or ISBN**: paste one in and the details are looked up for you.
- **APA 7 and MLA 9**: switch any time. You get the reference-list entry and the in-text citation together.
- **Chinese sources**: author names in pinyin with the characters kept; APA gets a pinyin title with an English translation, MLA keeps the characters.
- **Teaching mode**: every field explains *why* it is written that way, and K-pass warns you when something is missing.
- **One project per paper**: your list is sorted the way APA or MLA wants it.
- **Export to Word**: Times New Roman 12, double spacing, 0.5-inch hanging indent and italics are already done. Or click **Copy all** and paste into Word or Google Docs.
- English and Chinese interface.

![Project page](docs/screenshots/manager.png)

## Install (about 1 minute)

1. On this page, click the green **Code** button, then **Download ZIP**, and unzip it.
2. Open your browser's extensions page: type `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Turn on **Developer mode** (top right in Chrome, bottom left in Edge).
4. Click **Load unpacked** and choose the unzipped folder (the one with `manifest.json` in it).
5. Click the puzzle-piece icon in the toolbar and pin K-pass so it is always one click away.

## How to use it

1. Open the page you want to cite, click the K-pass icon, then **Cite this page**.
2. Check every field. Websites don't always give complete information, so fix anything that looks wrong.
3. Click **Save to project**.
4. When your paper is done, click **Open project manager**, then **Export Word** or **Copy all**.

Citing a printed book? Paste its ISBN into the popup, or choose **Book** and fill it in yourself.

> K-pass gets you most of the way there, but always check the final list against your teacher's instructions.

## Your privacy

- Everything stays in your own browser. There is no account and nothing is sent to me or anyone else.
- K-pass only reads a page when you click **Cite this page**, and only that one page.
- The only sites it contacts are two free public databases: Crossref (for DOIs) and Open Library (for ISBNs).

## Feedback

Found a citation that came out wrong, or want another style such as Chicago? [Open an issue](../../issues) and include the page link or DOI.

## For developers

Needs Node.js 20+. `npm install`, then `npm test` for unit tests and `npm run e2e` for end-to-end tests in a real Chromium (`npx playwright install chromium` first). `npm run package` builds `k-pass.zip`. New citation styles go in `src/core/styles/`.

## License

MIT. Uses [docx](https://github.com/dolanmiu/docx) (MIT, see `vendor/docx-LICENSE`).

Made by Chris Xing.

---

<a id="中文"></a>
## 中文

**K-pass：在浏览器里一键生成 APA 第 7 版和 MLA 第 9 版引用。**
支持 Chrome 和 Edge，Windows 和 Mac 都能用。免费，不用注册，不上传任何数据。

![K-pass 弹出窗口](docs/screenshots/popup-zh.png)

### 能做什么

- **一键引用当前网页**：自动读取作者、标题、网站名和日期，期刊文章、新闻、YouTube 视频都能识别。
- **DOI / ISBN 查询**：粘贴 DOI 或 ISBN，信息自动填好。
- **APA 7 和 MLA 9 随时切换**：参考文献条目和文中引用一起生成。
- **支持中文文献**：作者用拼音并保留中文原名；APA 用拼音标题加英文翻译，MLA 保留汉字。
- **教学模式**：每一项都告诉你"为什么这样写"，漏填信息会提醒你。
- **一篇论文一个项目**：列表自动按 APA / MLA 规则排序。
- **导出 Word**：Times New Roman 12 号、两倍行距、0.5 英寸悬挂缩进、斜体都排好了。也可以点"复制全部"，直接粘贴到 Word 或 Google 文档。
- 中英双语界面。

### 安装（大约 1 分钟）

1. 在这个页面点绿色的 **Code** 按钮，再点 **Download ZIP**，下载后解压。
2. 打开扩展程序页面：Chrome 输入 `chrome://extensions`，Edge 输入 `edge://extensions`。
3. 打开 **开发者模式**（Chrome 在右上角，Edge 在左下角）。
4. 点 **加载已解压的扩展程序**，选择解压出来的文件夹（里面有 `manifest.json` 的那个）。
5. 点工具栏的拼图图标，把 K-pass 固定到工具栏。

### 怎么用

1. 打开要引用的网页，点 K-pass 图标，再点 **引用当前网页**。
2. 检查每一项。网站提供的信息不一定完整，有错就直接改。
3. 点 **保存到项目**。
4. 论文写完后，点 **打开项目管理**，再点 **导出 Word** 或 **复制全部**。

要引用纸质书？在弹出窗口里粘贴 ISBN，或者选"书"手动填写。

> K-pass 能帮你完成大部分工作，但交作业前请按老师的要求再检查一遍。

### 隐私

- 所有数据只保存在你自己的浏览器里，没有账号，不会发给我或任何人。
- 只有你点"引用当前网页"时，K-pass 才会读取当前这一个页面。
- 只会访问两个免费的公开数据库：Crossref（查 DOI）和 Open Library（查 ISBN）。

### 反馈

发现引用格式有错，或者想要 Chicago 等其他格式？欢迎[提 Issue](../../issues)，附上网页链接或 DOI。
