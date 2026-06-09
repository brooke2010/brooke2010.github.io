/**
 * prize.js — 統一發票對獎引擎
 *
 * 對獎規則（依財政部統一發票給獎辦法，金額為新台幣）：
 *   特別獎  special      ：8 碼全相符        → 1,000 萬
 *   特獎    grand        ：8 碼全相符        → 200 萬
 *   頭獎    first[] (3組)：依末幾碼相符給獎
 *        末8碼 → 頭獎 20 萬
 *        末7碼 → 二獎 4 萬
 *        末6碼 → 三獎 1 萬
 *        末5碼 → 四獎 4,000
 *        末4碼 → 五獎 1,000
 *        末3碼 → 六獎 200
 *   增開六獎 additional6[]：末3碼相符        → 六獎 200
 *
 * 比對對象為發票號碼後 8 碼數字（不含前 2 碼英文字軌）。
 */

const PRIZE_TABLE = [
  { key: 'special', label: '特別獎', amount: 10000000, digits: 8 },
  { key: 'grand',   label: '特獎',   amount: 2000000,  digits: 8 },
  { key: 'first8',  label: '頭獎',   amount: 200000,   digits: 8 },
  { key: 'first7',  label: '二獎',   amount: 40000,    digits: 7 },
  { key: 'first6',  label: '三獎',   amount: 10000,    digits: 6 },
  { key: 'first5',  label: '四獎',   amount: 4000,     digits: 5 },
  { key: 'first4',  label: '五獎',   amount: 1000,     digits: 4 },
  { key: 'first3',  label: '六獎',   amount: 200,      digits: 3 },
  { key: 'add3',    label: '增開六獎', amount: 200,    digits: 3 },
];

/** 取得發票號碼後 8 碼數字（容錯：去掉前面 2 碼英文字軌） */
function digitsOf(invNum) {
  const m = String(invNum).toUpperCase().match(/([A-Z]{2})?(\d{8})$/);
  return m ? m[2] : null;
}

function endsWith(num8, target, n) {
  return num8.slice(-n) === String(target).slice(-n);
}

/**
 * 對單張發票對獎。
 * @param {string} invNum 發票號碼（如 AB12345678）
 * @param {object} prizes 中獎號碼物件（見 prizes.json 結構）
 * @returns {{won:boolean, label?:string, amount?:number}}
 */
function checkInvoice(invNum, prizes) {
  const num8 = digitsOf(invNum);
  if (!num8 || !prizes) return { won: false };

  // 特別獎 / 特獎：全 8 碼
  if (prizes.special && num8 === prizes.special) return win('special');
  if (prizes.grand && num8 === prizes.grand) return win('grand');

  let best = null;

  // 頭獎 3 組：取相符碼數最多者
  for (const first of prizes.first || []) {
    for (const tier of ['first8', 'first7', 'first6', 'first5', 'first4', 'first3']) {
      const def = PRIZE_TABLE.find(p => p.key === tier);
      if (endsWith(num8, first, def.digits)) { best = pickHigher(best, def); break; }
    }
  }

  // 增開六獎：末 3 碼
  for (const add of prizes.additional6 || []) {
    if (endsWith(num8, add, 3)) best = pickHigher(best, PRIZE_TABLE.find(p => p.key === 'add3'));
  }

  return best ? { won: true, label: best.label, amount: best.amount } : { won: false };

  function win(key) {
    const d = PRIZE_TABLE.find(p => p.key === key);
    return { won: true, label: d.label, amount: d.amount };
  }
}

function pickHigher(a, b) {
  if (!a) return b;
  return b.amount > a.amount ? b : a;
}

/** 由發票開立日期（Date 或 YYYY-MM-DD）推算開獎期別字串，如 "11302"（民國113年1-2月） */
function termOf(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) return null;
  const roc = d.getFullYear() - 1911;
  const month = d.getMonth() + 1;
  const pair = month % 2 === 0 ? month : month + 1; // 進位到雙數月
  return `${roc}${String(pair).padStart(2, '0')}`;
}

window.PrizeEngine = { checkInvoice, digitsOf, termOf, PRIZE_TABLE };
