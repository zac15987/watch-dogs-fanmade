# ctOS tribute

2014 年 chicago-ctos.com 的非官方粉絲致敬網站（three.js + Vite）。

    npm install
    npm run dev       # 開發
    npm run build     # 輸出到 dist/，純靜態檔

彩蛋：在頁面上直接輸入 `dedsec`；狀態燈閃的是原站藏的摩斯密碼。

## 重建城市模型（選用，需要 Blender；約 20 秒）

    python3 -m venv .venv && .venv/bin/pip install pillow numpy
    blender -b --factory-startup -P pipeline/build_city.py -- pipeline/data/buildings.json pipeline/data
    mv pipeline/data/city.dat public/city/
    .venv/bin/python pipeline/finish.py pipeline/data/ground.npy public/city/ground.webp
    .venv/bin/python pipeline/masks.py pipeline/data/ground.json public/city

## 授權與出處
- 建築、道路、水域：© OpenStreetMap contributors，ODbL。沒有高度標籤的建築以樓層數或面積推估。
- 字型：TeX Gyre Heros（GUST Font License）、VT323（OFL）。
- Watch_Dogs、ctOS、Blume 為 Ubisoft 所有。本專案與 Ubisoft 無關，僅供非商業致敬；沒有收錄任何官方影片或圖檔。
- 動態分析：`docs/motion-analysis.md`
