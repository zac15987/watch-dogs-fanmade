# ctOS / Watch_Dogs 初代：逐幀動態分析

時間單位是「幀」（30fps，1 幀 = 33ms）。做法是用 ffmpeg 把關鍵轉場的每一幀攤開成接觸印樣，再逐格量測。
標「÷2」的段落是隔幀取樣，誤差 ±2 幀。

## 素材
| 素材 | 用途 |
|---|---|
| [Awwwards SOTD 2014-03-31](https://www.awwwards.com/sites/watch-dogs-ctos) 的 3 張截圖 | 原站版面、色碼 |
| [ctOS - Helping Chicago Stay Healthy](https://www.youtube.com/watch?v=_rdkAcnleps)（Ubisoft） | logo 進場、病歷橫條、白幕上升 |
| [ctOS - Protecting Chicago Through Smart Technology](https://www.youtube.com/watch?v=dRu_CBIrSuw)（Ubisoft） | 標題條、Blume 摺紙、漣漪、旗標 |
| [Watch Dogs Intro](https://www.youtube.com/watch?v=xuNTncgwl70) | 開機文字、青色閃現、線框城市 |
| [ctOS Threat Monitoring Report](https://www.youtube.com/watch?v=Gf2gCdUf8IA) | Profiler 標籤 |
| [Karpazis UI 作品](https://abduzeedo.com/node/79054) GIF | 手機換頁的方向性模糊 |

## 量到的規則
| # | 動作 | 逐幀結果 | 實作 |
|---|---|---|---|
| 1 | 標題條 | 每行錯開 6 幀；5 幀內由左長出（黑字白底）；第 11 幀起等速向右滑出，每幀約 6.25% 畫面寬，露出白字；只有移動中的邊緣帶模糊 | `motion.js` `bars()` |
| 2 | 星號解碼（÷2） | `Module I***********` 由左往右逐字揭露，約每 1–2 幀 1 字 | `decode()`；開機時綁定真實下載進度 |
| 3 | 開機橫條（÷2） | 4 條每 2 幀疊一條 → X 每 2 幀明滅、共 3 次 → 由上而下錯開 2 幀向右收掉，露出下一行字 | `boot.js` |
| 4 | Blume 摺紙 | 第 8 幀第一片，之後順時針一片接一片沿邊翻開，整體同時旋轉，第 28 幀拼滿；第 30–53 幀加速放大並後仰飛過鏡頭 | `blume.js` |
| 5 | 城市閃現（隔 4 幀取樣） | 純青剪影 → 棋盤格抖動 → 線框，約 12–20 幀內完成 | `city.js` 的掃描波著色器 |
| 6 | 線框城市 | 線段不完整且持續明滅；青色節點線偶爾一瞬間往外亂射 | `city.js` wire / links |
| 7 | 漣漪 | 圓心在「O」；外圈粗、內圈細（約 0.55–0.6 倍半徑），加速擴張 | `fx.js` `ripple()` |
| 8 | 換頁 | 整個畫面水平拉糊再清晰 | `smear()` |
| 9 | Profiler | 白底姓名條、尖角分類條（黃＝潛在受害者、紅＝介入）、百分比條、整體透視傾斜、斜紋襯底 | `.prof` |

## 精髓
1. **幾乎沒有淡入淡出。** 資訊用「色塊蓋住再移開」出現，像塗銷的機密文件被解封。
2. **等速或加速，沒有彈跳。** 機器不討好人。
3. **只用一個重點色。** 黑、白、灰之外只有青；萊姆只給系統狀態，紅、黃只給「人」的風險。
4. **同一座城市有兩種讀法。** Blume 給你看白色模型，ctOS 看到的是線框資料。網站的 IMAGINE 轉場就是把這件事演出來。

## 色碼（取自原站截圖）
青 `#3ac7f5`、萊姆 `#c8d300`、黑 `#0b0b0b`、灰 `#505050`、頁首白 `#f5f5f5`

## 限制
- 原站的動態沒有找到錄影，Wayback Machine 查詢時離線或回 429。原站版面依截圖還原，動態則取自同時期的官方影片與遊戲，**不是原站程式碼的復刻**。
- 截圖只涵蓋首頁、Imagine 的 Traffic 頁、Blume 載入頁；其他頁面與文案是新寫的。
