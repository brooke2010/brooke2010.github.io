/**
 * officialApi.js — 串接財政部官方中獎號碼 Open API
 *
 * ⚠️ 重要限制（純前端 PWA 必讀）：
 *   官方查詢中獎清單 API 為：
 *     POST https://api.einvoice.nat.gov.tw/PB2CAPIVAN/invapp/InvApp
 *     action=GetWinningList&version=0.2&invTerm=<民國年期別,如11302>&appID=<你的AppID>
 *   它有兩個讓「瀏覽器直接呼叫」失敗的因素：
 *     1) 需要 appID（向財政部財政資訊中心申請審核取得）。把 appID 寫進前端會外洩。
 *     2) 該網域未開放 CORS，瀏覽器跨網域請求會被擋下。
 *
 *   因此本模組預設「不會」在純前端成功；它會優雅地失敗並回傳 null，
 *   由 app.js 自動改用本地 prizes.json。
 *
 * ✅ 要真正啟用官方 API，建議任一方式：
 *   (A) 架一個極小的雲端 proxy（Cloudflare Workers / Vercel Function 等），
 *       由 proxy 保管 appID 並轉呼官方 API、補上 CORS 標頭。把下方 PROXY_URL 指過去即可。
 *   (B) 改用含後端的架構，由後端定時抓取並寫入資料庫。
 */

const OFFICIAL = {
  // 若你已架好 proxy，把網址填這裡（例：https://your-worker.workers.dev/winning）。
  // 留空字串代表停用，直接走本地 prizes.json。
  PROXY_URL: '',
};

/**
 * 取得指定期別的中獎號碼，並轉成本專案的 prizes 結構。
 * @param {string} term 期別，如 "11302"
 * @returns {Promise<object|null>} 成功回傳 prizes 物件，失敗回傳 null
 */
async function fetchOfficialPrizes(term) {
  if (!OFFICIAL.PROXY_URL) return null;
  try {
    const url = `${OFFICIAL.PROXY_URL}?invTerm=${encodeURIComponent(term)}`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const data = await res.json();
    return normalizeOfficial(data, term);
  } catch (err) {
    console.warn('官方 API 取號失敗，改用本地資料：', err.message);
    return null;
  }
}

/**
 * 將官方 API 回傳（superPrizeNo / spcPrizeNo / firstPrizeNo... 等欄位）
 * 轉成本專案 prizes 結構。實際欄位名稱以官方文件為準，這裡做容錯對應。
 */
function normalizeOfficial(data, term) {
  if (!data) return null;
  const firsts = []
    .concat(data.firstPrizeNo1, data.firstPrizeNo2, data.firstPrizeNo3, data.firstPrizeNo)
    .filter(Boolean)
    .map(s => String(s).replace(/\D/g, ''));
  const adds = []
    .concat(data.sixthPrizeNo1, data.sixthPrizeNo2, data.sixthPrizeNo3, data.additionalPrizeNo)
    .filter(Boolean)
    .map(s => String(s).replace(/\D/g, '').slice(-3));

  return {
    term: data.invoYm || term,
    termLabel: data.title || `期別 ${term}`,
    special: clean(data.superPrizeNo),
    grand: clean(data.spcPrizeNo),
    first: firsts,
    additional6: adds,
    _source: 'official',
  };
  function clean(s) { return s ? String(s).replace(/\D/g, '') : null; }
}

window.OfficialApi = { fetchOfficialPrizes, OFFICIAL };
