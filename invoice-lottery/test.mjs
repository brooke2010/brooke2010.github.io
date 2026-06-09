/* 對獎引擎測試：node invoice-lottery/test.mjs */
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

// 載入 prize.js（瀏覽器腳本）到一個假的 window 上
const code = readFileSync(new URL('./prize.js', import.meta.url), 'utf8');
const window = {};
new Function('window', code)(window);
const { checkInvoice, termOf, digitsOf } = window.PrizeEngine;

const prizes = {
  special: '12345678',
  grand: '23456789',
  first: ['34567890', '45678901', '56789012'],
  additional6: ['321'],
};

let pass = 0;
function t(name, fn) { fn(); pass++; console.log('  ✓', name); }

console.log('對獎引擎測試');
t('特別獎 8 碼全中', () => assert.equal(checkInvoice('AB12345678', prizes).label, '特別獎'));
t('特獎 8 碼全中', () => assert.equal(checkInvoice('XY23456789', prizes).label, '特獎'));
t('頭獎 8 碼全中', () => assert.equal(checkInvoice('ZZ34567890', prizes).label, '頭獎'));
t('二獎 末7碼', () => assert.equal(checkInvoice('ZZ94567890', prizes).label, '二獎'));
t('三獎 末6碼', () => assert.equal(checkInvoice('ZZ99567890', prizes).label, '三獎'));
t('四獎 末5碼', () => assert.equal(checkInvoice('ZZ99967890', prizes).label, '四獎'));
t('五獎 末4碼', () => assert.equal(checkInvoice('ZZ99997890', prizes).label, '五獎'));
t('六獎 末3碼(頭獎尾)', () => assert.equal(checkInvoice('ZZ99999890', prizes).label, '六獎'));
t('增開六獎 末3碼', () => assert.equal(checkInvoice('ZZ99999321', prizes).label, '增開六獎'));
t('沒中', () => assert.equal(checkInvoice('ZZ99999999', prizes).won, false));
t('取最高獎：同時符合多組頭獎尾數時', () => {
  const p = { first: ['11111111', '11122222'] };
  // 末3碼 222 命中第二組(六獎)，但若也命中更高碼則取高
  assert.equal(checkInvoice('AB11122222', p).label, '頭獎');
});
t('digitsOf 去字軌取 8 碼', () => assert.equal(digitsOf('AB12345678'), '12345678'));
t('termOf 推算期別（1月→雙數月02）', () => assert.equal(termOf('2026-01-15'), '11502'));
t('termOf 推算期別（6月→06）', () => assert.equal(termOf('2026-06-09'), '11506'));

console.log(`\n全部通過：${pass} 項`);
