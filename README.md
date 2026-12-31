# ctOS tribute

向兩件作品致敬的非官方粉絲網站：

- **已經下線的原始網站 chicago-ctos.com**：2014 年為 Watch_Dogs 宣傳而做的 ctOS 形象網站，由 Ignition / Impossible Bureau 製作，拿過 [Awwwards Site of the Day](https://www.awwwards.com/sites/watch-dogs-ctos)（2014-03-31）。原網址現在已經連不上。
- **遊戲《Watch_Dogs》初代**（Ubisoft，2014）：ctOS、Blume 和 DedSec 的世界觀，以及它的介面動態設計。

![首頁：以真實芝加哥建築資料產生的白色城市模型](docs/preview.jpg)

這不是原站程式碼的復刻。版面參考原站留存的截圖，動態參考逐幀量測官方影片與遊戲片段的結果，其餘頁面與文案是新寫的。

## 執行

    npm install
    npm run dev       # 開發
    npm run build     # 輸出到 dist/，純靜態檔
    npm run preview   # 預覽 dist/

用 three.js 與 Vite，沒有後端。CONNECT 頁顯示的瀏覽資料只留在瀏覽器分頁裡，不會送出。

網站有配樂與音效，打開就播；瀏覽器擋下時，第一次點擊或按鍵後開始。導覽列右側的開關可以隨時關掉，並會記住選擇。聲音全部是程式合成的原創內容。

彩蛋：在頁面上直接輸入 `dedsec`；CONNECT 的紀錄其實刪得掉，刪除失敗後終端機會給線索；狀態燈閃的是原站藏的摩斯密碼。

## 文件

| 檔案 | 內容 |
|---|---|
| [docs/design-analysis.md](docs/design-analysis.md) | Watch_Dogs 動畫語言的設計分析，整理成可以用在其他專案的規則、時間表和程式片段 |
| [docs/motion-analysis.md](docs/motion-analysis.md) | 逐幀量測紀錄：素材來源、原始數據、限制 |
| [docs/audio-design.md](docs/audio-design.md) | 配樂與音效的研究筆記、來源、製作方式與檢查方法 |
| [CLAUDE.md](CLAUDE.md) | 給 Claude Code 的專案說明 |

## 重建城市模型（選用，需要 Blender；約 20 秒）

    python3 -m venv .venv && .venv/bin/pip install pillow numpy
    blender -b --factory-startup -P pipeline/build_city.py -- pipeline/data/buildings.json pipeline/data
    mv pipeline/data/city.dat public/city/
    .venv/bin/python pipeline/finish.py pipeline/data/ground.npy public/city/ground.webp
    .venv/bin/python pipeline/masks.py pipeline/data/ground.json public/city

## 部署

網址：https://ctos.zacfuse.dev 。以 Cloudflare Workers 靜態資源代管，設定在 `wrangler.jsonc`。
Workers Builds 連接這個 repo，推送到 `main` 時執行 `npm run build` 與 `npx wrangler deploy`。

## 授權與出處

- 本專案的程式碼、文件與合成的配樂（`public/audio/`）：[MIT](LICENSE)。**不包含**下列第三方內容。
- 城市資料（`pipeline/data/`、`public/city/`）：© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依 [ODbL](https://opendatacommons.org/licenses/odbl/) 授權。沒有高度標籤的建築以樓層數或面積推估。
- 字型：TeX Gyre Heros（GUST Font License）、IBM Plex Mono（OFL），授權全文在 `public/fonts/`。
- Watch_Dogs、ctOS、Blume、DedSec 的名稱、標誌與世界觀為 Ubisoft 所有，不在 MIT 授權範圍內。本專案與 Ubisoft 及原站製作團隊無關，未經其認可，僅供非商業致敬；沒有收錄任何官方影片、圖檔或音檔。
