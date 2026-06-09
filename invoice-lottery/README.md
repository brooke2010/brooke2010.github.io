# 發票雲端對獎（純前端 PWA）

掃描紙本電子發票**左側 QR Code** 直接讀出發票號碼，與中獎號碼比對，一鍵對獎。
可加入手機主畫面當作 App 使用，支援離線。

線上網址（部署於 GitHub Pages）：`https://brooke2010.github.io/invoice-lottery/`

## 功能
- 📷 掃 QR Code 自動取得發票號碼（不靠 OCR，準確率近 100%）
- ✍️ 手動輸入發票號碼（給無 QR 的舊式發票）
- 💾 發票存在手機本機（localStorage），含自動去重
- 🎯 一鍵對獎，列出中獎獎別與金額、合計
- 📲 PWA：可安裝、可離線

## 對獎規則
依財政部統一發票給獎辦法，比對發票號碼後 8 碼：

| 獎別 | 條件 | 獎金 |
|---|---|---|
| 特別獎 | 8 碼全相符 | 1,000 萬 |
| 特獎 | 8 碼全相符 | 200 萬 |
| 頭獎 | 8 碼全相符 | 20 萬 |
| 二～六獎 | 與頭獎號碼末 7/6/5/4/3 碼相符 | 4 萬 / 1 萬 / 4,000 / 1,000 / 200 |
| 增開六獎 | 末 3 碼相符 | 200 |

## 每期更新中獎號碼
編輯 `prizes.json`：

```json
{
  "term": "11504",
  "termLabel": "115年3-4月",
  "special": "特別獎8碼",
  "grand": "特獎8碼",
  "first": ["頭獎8碼", "頭獎8碼", "頭獎8碼"],
  "additional6": ["增開六獎末3碼"]
}
```

號碼來源：[財政部稅務入口網—中獎號碼](https://invoice.etax.nat.gov.tw/)。

## 串接官方 Open API（進階，選用）
官方查詢中獎清單 API：

```
POST https://api.einvoice.nat.gov.tw/PB2CAPIVAN/invapp/InvApp
action=GetWinningList&version=0.2&invTerm=<期別>&appID=<AppID>
```

⚠️ **純前端無法直接呼叫**，原因：
1. 需要 `appID`（向財政部財政資訊中心申請），放前端會外洩。
2. 該網域未開放 CORS，瀏覽器跨域會被擋。

啟用方式：自架一個小型 proxy（Cloudflare Workers / Vercel Function），
由 proxy 保管 appID 並補上 CORS 標頭，再把 `officialApi.js` 裡的 `PROXY_URL` 指過去。
程式會優先用官方 API，失敗自動回退本地 `prizes.json`。

## 本機測試
```bash
node invoice-lottery/test.mjs     # 對獎引擎單元測試
# 開發伺服器（相機需 https 或 localhost）：
python3 -m http.server 8000       # 開 http://localhost:8000/invoice-lottery/
```
> 註：相機掃描需在 `https` 或 `localhost` 環境才能啟用。

## 檔案結構
```
invoice-lottery/
├── index.html          # 介面
├── app.js              # 掃描/儲存/對獎主流程
├── prize.js            # 對獎引擎（純函式，可測）
├── officialApi.js      # 官方 API 串接（需 proxy）
├── prizes.json         # 中獎號碼（每期更新）
├── styles.css
├── manifest.webmanifest / sw.js / icon.svg   # PWA
└── test.mjs            # 單元測試
```

## 重要聲明
本工具僅供**對獎參考**。實際兌獎請持**紙本發票正本**至超商或金融機構。
發票資料僅儲存在你自己的裝置，不會上傳。
