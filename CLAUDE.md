# CLAUDE.md

致敬已下線的 chicago-ctos.com 與《Watch_Dogs》初代的非官方粉絲網站。three.js + Vite、原生 JS，沒有框架也沒有後端。
頁面文案用英文；文件用繁體中文；commit 用英文 conventional commits。

## 指令

    npm run dev / npm run build / npm run preview

沒有自動化測試。改完要 build，再用瀏覽器實際走一遍（見「驗證」）。重建城市模型的指令在 README。

## 部署

推送到 `main` 後由 Cloudflare Workers Builds 自動部署到 ctos.zacfuse.dev（`wrangler.jsonc`，只有靜態檔、沒有 Worker 程式）。
`name` 必須和 Cloudflare 後台的 Worker 名稱相同，否則建置會失敗。單檔上限 25 MiB。

## 架構

- `index.html`：四個 section（believe / discover / imagine / connect），各含一個 sticky `.pin`；section 高度 = `data-len` × 100vh。
- `src/main.js`：捲動狀態 `state()` → 鏡頭、章節切換、日夜；CONNECT 檔案；DedSec 終端機。
- `src/motion.js`：動畫基本元件。`src/boot.js` 開機、`src/blume.js` 摺紙標誌、`src/fx.js` 2D 疊層、`src/sound.js` 配樂與音效。
- `src/city.js`：城市 WebGL 與掃描波著色器。同一份幾何，波外是白模，波內是線框。
- `src/content.js`：文案、地標座標、鏡位。座標是公尺，原點 State & Madison，y 向上，z 向南。
- 聲音：`pipeline/music.py` 合成 `public/audio/*.mp3`（產物），每章節一段，說明在 `docs/audio-design.md`。改速度或長度時要同步 `sound.js` 的 `LOOP`、`BEAT`、`PAD`。
- `pipeline/`：OSM → Blender 烘焙 → `public/city/`。`public/city/*` 是產物，不要手改。
- `city.dat`：gzip。3 個 uint32（頂點、索引、線頂點數）→ 頂點 Int16×4（xyz 為公寸，w 為烘焙亮度）→ uint32 索引 → 線頂點 Int16×4。改格式時 `build_city.py` 與 `city.js` 要一起改。

## 設計規則（理由見 docs/design-analysis.md）

- 時間以幀計，30fps：JS 用 `F` / `run()`，CSS 用 `calc(var(--f)*n)`。不要寫死依賴螢幕更新率的動畫。
- 進出場用色塊遮蓋、裁切、解碼；不用單純淡入淡出，不用彈跳。
- 重點色只有青；萊姆只給系統狀態，紅、黃只給「人」的風險。
- 每個動畫都要處理 `calm`（prefers-reduced-motion）：直接到最終狀態。
- 聲音打開就播，被瀏覽器擋下時由第一個手勢解鎖；不要加進站按鈕（使用者否決過，會破壞沉浸感）。關掉過的訪客不建立 `AudioContext`、不下載音檔。新音效要對應畫面動作，寫在 `sfx`。
- WebGL 失敗時網站仍要能用（`body.nogl`）。

## 容易踩到的坑

- **z-fighting**：OSM 的 `building:part` 都從地面長起並共用牆面。`build_city.py` 先登記所有量體，再切掉重疊牆；新增幾何要走 `solid()`，不要直接輸出。牆的高度切點必須保留 z0 與 z1，否則屋頂會浮空。
- 建築材質只畫正面，相機 near 是 25。改成 DoubleSide 會讓背面從輪廓縫露出來閃爍。
- `gl_FragCoord` 只能用在 fragment shader，所以 `checker()` 放在 `CLAY` 而不是共用的 `WAVE`。
- 手機的網址列與操作條會收合：背景層（`#gl`、`#fx`、`#veil`、`#flags`）用 `100lvh`，畫布依 `clientHeight` 而不是 `innerHeight`，否則收合時底部會露出空白。桌面模擬測不到，要用真手機看。
- 深色外掛（Dark Reader）會給 `body` 加底色，蓋住 `z-index` 為負的城市，看起來像 WebGL 掛掉。`index.html` 的 `darkreader-lock` 與 `body` 的 `isolation:isolate` 都不要拿掉。
- CONNECT 的 pin 要扣掉頁尾高度（`fitPin()` 設 `--fh`、`--pt`），否則捲到底時頂端會被導覽列蓋住。
- 終端機跑完一定要顯示結果（`#dEnd`）：只看日誌，訪客看不懂刪除成功還是失敗。
- 成功刪除的彩蛋：Sign In 輸入 `dedsec`（或在頁面直接打）→ Delete record → `forget()`。它宣稱真的刪除，所以新增任何會累積或存在瀏覽器的訪客資料時，都要在 `forget()` 一起清掉。
- 使用者輸入（名字）插入 HTML 前一定要經過 `esc()`。

## 驗證

- 看過桌面、手機（390×844）與矮視窗（1366×640）；沒有橫向溢出，console 沒有錯誤。
- 走完：開機 → DISCOVER 四站 → IMAGINE 同意 → CONNECT 輸入名字 → 刪除紀錄（失敗）→ Reboot → 用 `dedsec` 登入 → Delete record（成功）→ Reboot → No record found。
- 另測 reduced-motion、無 WebGL，以及 Esc 關閉 DedSec。
- 無頭 Chrome 用 `--use-angle=gl-egl`；`--use-angle=vulkan` 在開發機上會遺失 WebGL context。

## 內容界線

- 不收錄官方影片、截圖、音檔或字型。標誌是重畫的多邊形。
- 頁尾與 README 的「非官方、與 Ubisoft 無關」聲明和 OpenStreetMap 出處必須保留。MIT 只涵蓋本專案的程式碼、文件與合成的配樂。
