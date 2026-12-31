# 聲音設計：研究筆記與製作紀錄

網站的四段配樂和全部音效都是用程式合成的原創內容，沒有取樣，也沒有使用遊戲的音檔。
這份文件記錄查到的做法、怎麼用在這裡，以及哪些是自己的決定。動畫的部分見 [design-analysis.md](design-analysis.md)。

標記說明：
- **[來源]** 有讀過原文，連結在文末。
- **[摘要]** 只在搜尋結果的摘要看到，原文沒有讀到，數字請當參考。
- **[實作]** 本專案自己的決定，沒有外部依據。

## 1. 原作配樂的特徵

作曲者 Brian Reitzell 在訪談裡說的重點：

| 他的做法 | 我們怎麼用 |
|---|---|
| 想要「正統的 krautrock、早期 Tangerine Dream」，點名 *Phaedra*、*Rubycon* [來源 1、2] | `grid`：音序器反覆推進 |
| 把兩分鐘的素材放慢、換八度、循環，延伸到約二十分鐘 [來源 1] | 每段只有四個和弦，變化交給音色 |
| 大型複節奏結構，很久都不重複 [來源 2] | `grid` 用 6 步的第二聲部疊在 8 步上；`pursuit` 的金屬聲以 13 為週期 |
| 用類比音序器、模組與單音合成器，加上大提琴、吉他與真實打擊樂，現場演奏 [來源 2] | 只做得到合成器的部分，這是和原作最大的差距 |
| 速度自由，沒有固定 BPM [來源 2] | **沒有照做**。固定 96 BPM，換章節才能對拍 [實作] |

樂評的形容是陰森、不祥、有壓迫感，並有「像昆蟲的電子脈動」[來源 3]。

## 2. 音色與混音

| 查到的做法 | 本專案 |
|---|---|
| 低鳴用多顆鋸齒波，分別低一到兩個八度，稍微走音，走音量再用很慢的 LFO 推動 [來源 4] | `night` 的底層：五顆鋸齒波，各自慢速漂移 |
| 氛圍音色的關鍵是「緩慢而細微的變化」，和弦常常只有兩三個，拉得很長 [來源 5] | 濾波器每 80 秒只開合 1–4 次 |
| 殘響的高頻要切掉，回送的低頻也要濾掉 [來源 6] | 殘響越高頻衰減越快，220Hz 以下不進殘響 |
| 超低頻用單聲道，至少 80Hz 以下；其他低音層在 100Hz 以下切掉；30Hz 以下切掉 [來源 7] | 160Hz 以下單聲道，30Hz 以下切掉 |
| 低音用側鏈讓開大鼓 [來源 7] | `duck()`，大鼓落下時其他聲部降 35–72% |
| 數位鋸齒波會產生疊頻雜音，可用 PolyBLEP 修正 [摘要] | `saw()` |
| 手機遊戲的響度建議落在 -16 到 -18 LUFS [摘要] | 音檔一律 -18 LUFS，網站再把音樂降到 62% |

## 3. 四段配樂

共同規格：D 小調／F 大調、96 BPM、32 小節，剛好 80 秒。同速同調同長度，所以任兩段都能對拍轉換。

| 音軌 | 章節 | 內容 | 用意 |
|---|---|---|---|
| `civic` | BELIEVE | 清脆的鍵盤琶音、柔和的墊底、輕拍 | Blume 的企業宣傳。約 58 秒起音準慢慢走掉，暗示不對勁 |
| `grid` | DISCOVER | 音序器、慢速主旋律 | 系統在運轉 |
| `night` | IMAGINE | 沒有節拍，低鳴、緩慢的合成銅管、鐘聲、風聲 | 看見城市的另一面。遠處的嗶聲是原站的摩斯密碼 |
| `pursuit` | CONNECT | 破碎的半速鼓、失真低音、金屬敲擊 | 現在被檢視的是你 |

DedSec 出現時音樂直接切斷，只留很小的機房底噪；終端機印出最後一行密碼時，才開始反覆發送那段摩斯；Reboot 後回到 `civic`。

## 4. 音效

原則 [實作]：**聲音跟著畫面的動作走，用同一套幀數。** 沒有畫面動作就沒有聲音。
全部由兩種聲源組成：`blip()`（振盪器）與 `hiss()`（濾波後的雜訊）。

| 畫面 | 音效 | 組成 |
|---|---|---|
| 標題條蓋上再滑走 | `bars` | 雜訊往上掃，停頓後再掃一次 |
| 星號解碼 | `decode` | 一串很短的高音 |
| 換頁拉糊 | `smear` | 雜訊快速往下掃 |
| 掃描波，日夜切換 | `wave` | 1.5 秒的雜訊加低音滑升，結尾一記低頻 |
| 按下同意 | `agree` | 上行五度，全站最悅耳的聲音，刻意獎勵同意 |
| 白條逐列展開 | `rows` | 20 個短掃音，越來越高 |
| 人物卡片 | `verdict` | 模範市民上行、部分同意微微下行、拒絕同意是低沉的下行 |
| 按下刪除 | `purge` | 重擊加一串快速下墜的音，像資料被清掉 |
| DedSec 入侵 | `glitch` | 隨機的雜訊碎片，壓在低頻重擊上 |
| 終端機打指令 | `type`、`enter` | 鍵盤聲跟著逐字出現；Enter 較重，接著硬碟回應 |
| 終端機逐行輸出 | `line` | 繼電器一響，接文字嗶聲；WARN 是一高一低兩聲蜂鳴（988→740Hz），`exit status` 是往下掉的長音（392→277Hz），DENY 走 `denied` |
| 終端機右側資料 | `dump` | 和逐列出現同步的繼電器輕響 |
| 刪除被拒 | `denied` | 三下刺耳的脈衝（466Hz 加低八度），最後一下加重擊與殘響 |
| 最後一行密碼 | `carrier` | 摩斯密碼，直到 Reboot |
| 刪除成功的彩蛋 | `erase`、`freed` | 每清掉一欄，音階往上一級；完成時是 D 大調和弦，底噪 3 秒內消失，摩斯改發一次「now you are free」 |
| 結果訊息 | `failed`、`ready` | 「Delete failed」是重擊加往下掉的長音；用 `dedsec` 彩蛋進入的「Access granted」是上行兩聲 |
| 重新啟動 | `reboot` | 雜訊與低音一路拉高後落地 |
| 開機 | `strobe`、`fold` | 對上橫條、X 明滅與摺紙的時間 |

同名音效在 0.2 秒內只響一次，否則幾個元素同時解碼會疊成噪音。

### 終端機：用真實樣本校準

從 Freesound 找了 17 個 CC0 樣本來量測。**只分析，沒有收錄**，網站的聲音仍是合成的。
量的是試聽用的壓縮檔，自動抓到的打擊點會有誤差，數字當作範圍看。

| 樣本 | 量到的特徵 | 用在哪裡 |
|---|---|---|
| [機械鍵盤單鍵](https://freesound.org/s/348239/) | 按下與放開兩響，相隔約 80 毫秒；按下的瞬間從低頻到 10kHz 都有能量，18 毫秒內掉 20 dB | `key()` 分成接觸聲、低頻敲擊、較小較亮的放開聲 |
| [終端機文字嗶聲](https://freesound.org/s/883506/) | 約 1750Hz，每 46 毫秒一響，音高只浮動約 4%；字與字之間留空，一句後停頓 | `readout()`：每兩個字元一響，遇到空格就停 |
| [權限拒絕](https://freesound.org/s/582632/) | 三下脈衝，每下約 85–100 毫秒，起點相隔約 145 毫秒，能量在 250Hz 以下，尾巴有殘響 | `denied()` 只取節奏，音高提高兩個八度，否則小喇叭放不出來 |
| [繼電器](https://freesound.org/s/740252/) | 能量集中在 3kHz 以上，11 毫秒內掉 20 dB | `relay()` |
| [老硬碟](https://freesound.org/s/155882/) | 讀取時一連串短促的震動，主軸在約 1076Hz 有持續的細音 | `enter()` 的硬碟回應、背景底噪 |

另外參考：同一個音效每次的音高要略有不同，範圍控制在正負兩個半音內 [摘要]。

**最重要的發現是背景太大聲，而不是音效太小聲。** 第二版把電流聲加大到小喇叭聽得見，結果蓋掉所有逐行音效，頻譜上只剩摩斯聲。

| 250Hz 以上，音效比背景高出 | |
|---|---|
| 第二版 | 11 dB |
| 目前 | 25 dB |
| 真實打字錄音（[樣本](https://freesound.org/s/331656/)） | 31 dB |

警示要明顯大過一般輸出，並各自留 0.5 秒以上的空檔，才不會被下一行蓋掉。各行最大聲的 50 毫秒（250Hz 以上）：INFO 約 -29 dBFS、一般文字約 -30、WARN 約 -15.5、DENY 與 exit status 約 -14。

做法是把背景壓低、摩斯延後到畫面出現那一行才開始，並讓指令在畫面上逐字打出，打字聲才有對應的動作。

## 5. 網站上的播放

- **打開就播，被擋下就等第一個手勢。** 載入時直接要求播放；瀏覽器不准的話，訪客第一次點擊、觸碰或按鍵（在頁面任何地方）就讓音樂淡入，不另外跳出進站畫面。
- **一定能關。** 自動播放超過 3 秒的聲音必須能停止或調整音量 [來源 10]；讓使用者控制聲音也是 MDN 的建議 [來源 9]。開關在導覽列，選擇會記住；關掉過的人下次來不會建立 `AudioContext`，也不下載音檔。
- 開關用喇叭圖示加文字「Sound on／off」（手機只有圖示）。聲音被瀏覽器擋下時整顆變青色，下方掛一個標籤「Turn on sound for the full experience」，一有聲音就消失。最初用四條音量條，使用者反映看不出是聲音開關。
- 等待期間不能排任何音效，否則解鎖的瞬間會全部一起響（`audible()`）。
- **一次只抓一段。** 停在章節 0.4 秒後才載入；解碼後每段約 30 MB，記憶體只保留目前和前一段。
- 分頁切到背景就暫停；音樂載入失敗時，音效照常。

### 為什麼 YouTube 可以，這裡第一次卻不行

Chrome 放行有聲自動播放的條件，任一成立即可：

| 條件 | YouTube | 本站 |
|---|---|---|
| 訪客在這個網站點過或碰過，同網站換頁會沿用 [來源 8] | 點影片縮圖就是了 | 第一次點擊之後 |
| 媒體互動分數夠高：常在這個網站播超過 7 秒的聲音，約 6 到 20 次造訪後學會 [來源 8、11] | 常看的人都有 | 常來的訪客可能會有（只限桌面） |
| Chrome 內建的預先放行名單，依整體使用資料產生 [來源 11] | 推測在內，沒有查證 | 不能申請，Chrome 不給例外 [來源 12] |

各動作能不能解鎖，用 Chrome 實測，結果與 HTML 規格 [來源 13] 一致：

| 不行 | 可以 |
|---|---|
| 載入頁面、移動滑鼠、滾輪、Esc | 點任何地方、觸碰、一般按鍵（含 PageDown）、從同網站的連結點進來 |

測試時要注意：Puppeteer 的 `page.evaluate()` 會被當成使用者手勢，會讓所有情況看起來都放行。要讓頁面自己用 `console.log` 回報。

## 6. 無縫循環

1. 合成時把時間當成一個圓：尾端的音符繞回開頭，殘響和延遲用環狀摺積，LFO 都是整數週期。
2. MP3 編碼會在頭尾加上空白。所以每個檔案前後各多存 0.25 秒的循環內容，播放時只循環中間的 80 秒。

## 7. 沒辦法用耳朵時的檢查方法

這批聲音由 Claude 合成。Claude 聽不到聲音，只能量測，好不好聽由人判斷。

| 檢查 | 結果 |
|---|---|
| 整體響度 | 四段都是 -18.0 LUFS |
| 音檔峰值 | -5.9 dBTP 以下 |
| 單聲道相容 | 合併後損失 0.7–1.2 dB |
| 循環接縫 | 接縫處的跳動小於平常波形的變化 |
| 網站整體輸出（音樂加音效） | 最高 -1.6 dBFS，沒有破音 |

**音效也要量小喇叭聽得到的部分**：終端機第一版的電流聲只有 55Hz，總音量看起來正常，筆電和手機喇叭卻放不出來，使用者覺得完全沒有音效。所以另外量 250Hz 以上的音量。

**踩到的坑**：第一版各項技術指標都合格，但 1kHz 以上幾乎沒有能量，用手機喇叭會幾乎聽不到。看響度看不出來，要看各頻段的能量分布。修正方式是把濾波器打開、減少超低頻，再用 `balance()` 靠向一般成品的頻譜斜率（該斜率是憑經驗設定的 [實作]）。

## 8. 重新產生

    uv venv .venv-audio && uv pip install --python .venv-audio/bin/python numpy scipy numba soundfile pyloudnorm
    .venv-audio/bin/python pipeline/music.py civic civic.wav
    ffmpeg -i civic.wav -c:a libmp3lame -q:a 3 public/audio/civic.mp3

音軌名稱：`civic`、`grid`、`night`、`pursuit`。速度或長度有改時，`src/sound.js` 的 `LOOP`、`BEAT`、`PAD` 要一起改。

## 來源

1. [The Skinny：Brian Reitzell 訪談](https://www.theskinny.co.uk/music/interviews/old-dog-new-tricks-brian-reitzell-on-scoring-watch-dogs)
2. [YourClassical：Brian Reitzell 訪談](https://www.yourclassical.org/story/2014/08/22/brian-reitzell-watch-dogs-interview)
3. [The Skinny：原聲帶評論](https://www.theskinny.co.uk/music/reviews/albums/brian-reitzell-watch_dogs-ost)
4. [MusicRadar：用兩層合成器做低鳴](https://musicradar.com/how-to/create-ambient-drone-dune-3)
5. [MusicRadar：氛圍音色設計](https://musicradar.com/news/ambient-sound-design)
6. [MusicRadar：ambient techno 的空間感](https://www.musicradar.com/how-to/techno-ambience-atmosphere)
7. [Audient：舞曲的低頻混音](https://audient.com/tutorial/how-to-mix-low-end-in-dance-music/)
8. [Chrome：自動播放政策](https://developer.chrome.com/blog/autoplay)
9. [MDN：Web Audio 最佳實踐](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
10. [W3C：WCAG 1.4.2 音訊控制](https://www.w3.org/WAI/WCAG21/Understanding/audio-control.html)
11. [Chromium：自動播放的預先放行名單](https://www.chromium.org/audio-video/autoplay/autoplay-pre-seeding-in-chrome/)
12. [Chromium：自動播放常見問題](https://www.chromium.org/audio-video/autoplay/)
13. [HTML 規格：activation triggering input event](https://html.spec.whatwg.org/multipage/interaction.html)

只看到摘要：Audiokinetic 的響度文章（原文拒絕存取）、PolyBLEP 的相關論文與實作、音高隨機範圍的建議。柏林學派音序器的寫法沒有找到可引用的教學，`grid` 是依一般認識寫的。
