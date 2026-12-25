# 師父的平行時空（parallel-world）

專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn

本資料夾為 Muse 空間「師父的平行時空」現行完整原始碼包裹，預定放在
`clockoutboss-crypto/worktwohend` 儲存庫的 `parallel-world/` 子資料夾，
不覆蓋根目錄轉換箱 `index.html` 或其他既有檔案。

## 內容
- `client/` React 前端原始碼與素材（東大門島資料、航照）
- `server/` Muse fullstack actions 原始碼（遊戲存檔、派發）
- `drizzle/` 資料庫 migration
- `package.json`、`bunfig.toml`、`tsconfig.base.json`、`space.json`、`icon.webp`
- `MANIFEST.txt` 檔案清單與總大小

## 啟動／部署方式與限制（明標）
- 完整運作環境是 Muse fullstack 空間：`server/src/actions.ts` 的 actions、
  `ctx.db` 存檔、派發 agent 寫回，都依賴 Muse 平台 runtime。
- GitHub Pages 只能靜態部署：把 `client` 建置成靜態檔放上 Pages 後，
  畫面與本機 localStorage 功能可看，但 **actions／保存資料／派發在 GitHub 上不能運作**，
  不假裝完整後端可搬。
- `package.json` 內原本指向本機的 `file:` 相依（Muse space-sdk、three 等）
  在包裹中已改為 `file:./local-deps/REPLACE-ME.tgz` 佔位；要在 Muse 外建置，
  需自行換成公開 npm 版本或提供對應 tarball，space-sdk 無公開版時前端 actions 呼叫無法建置。
- 天氣（Open-Meteo／MET Norway）、地圖圖磚（OSM／NLSC／GSI／Esri）、地震（USGS）、
  路線（OSRM）為執行時公開 API 請求，需網路；離線時明標載入失敗，不造假。

## 已排除（不進公開庫）
帳密、金鑰、Token、Cookie、私人資料、保存的使用者資料（app.db）、
個案／工作資料、暫存與同步紀錄、稽核截圖、node_modules、建置產物、
含行程細節的 DATA-PLAN.md。
