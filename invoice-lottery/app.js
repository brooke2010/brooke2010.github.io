/**
 * app.js — 主流程：掃描 QR → 解析發票號碼 → 本機儲存 → 一鍵對獎
 */
(() => {
  const STORE_KEY = 'invoices.v1';
  const $ = (id) => document.getElementById(id);

  let prizes = null;          // 目前載入的中獎號碼
  let invoices = load();      // 已存的發票陣列
  let scanner = null;

  // ---------- 中獎號碼載入：先試官方 API（需 proxy），失敗則用本地 prizes.json ----------
  async function loadPrizes() {
    let data = null;
    try { data = await OfficialApi.fetchOfficialPrizes(currentTerm()); } catch (_) {}
    if (data) {
      $('prizeSource').textContent = '財政部官方 API';
    } else {
      const res = await fetch('prizes.json', { cache: 'no-store' });
      data = await res.json();
      $('prizeSource').textContent = '本地 prizes.json';
    }
    prizes = data;
    $('prizeTerm').textContent = `中獎號碼期別：${prizes.termLabel || prizes.term}`;
  }

  // 目前應查的期別（以上一個已開獎的雙數月為準；這裡簡化為「本月所屬期別」）
  function currentTerm() {
    return PrizeEngine.termOf(new Date()) || '';
  }

  // ---------- 掃描 ----------
  async function startScan() {
    $('reader').hidden = false;
    $('btnScan').hidden = true;
    $('btnStop').hidden = false;
    scanner = new Html5Qrcode('reader');
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        onScanSuccess,
        () => {}
      );
    } catch (err) {
      alert('無法啟動相機：' + err);
      stopScan();
    }
  }

  async function stopScan() {
    if (scanner) { try { await scanner.stop(); scanner.clear(); } catch (_) {} scanner = null; }
    $('reader').hidden = true;
    $('btnScan').hidden = false;
    $('btnStop').hidden = true;
  }

  function onScanSuccess(text) {
    const parsed = parseInvoiceQR(text);
    if (!parsed) {
      $('scanHint').textContent = '⚠️ 這似乎不是發票左側 QR Code，請再試一次。';
      return;
    }
    if (addInvoice(parsed)) {
      $('scanHint').innerHTML = `✅ 已新增：<strong>${parsed.invNum}</strong>（連續掃描下一張）`;
    } else {
      $('scanHint').innerHTML = `ℹ️ <strong>${parsed.invNum}</strong> 已存在，未重複新增。`;
    }
  }

  /**
   * 解析紙本發票「左側」QR Code 內容。
   * 規格：前 10 碼 = 發票號碼(2英+8數)，接 7 碼 = 開立日期(民國年3+月2+日2)。
   * 也容忍只掃到純發票號碼字串的情況。
   */
  function parseInvoiceQR(text) {
    if (!text) return null;
    const s = text.trim();
    // 完整左側 QR：AB12345678 + 1130115...
    const full = s.match(/^([A-Z]{2}\d{8})(\d{7})/i);
    if (full) {
      return { invNum: full[1].toUpperCase(), date: rocToISO(full[2]) };
    }
    // 退而求其次：字串中任何位置出現的發票號碼樣式
    const loose = s.match(/[A-Z]{2}\d{8}/i);
    if (loose) return { invNum: loose[0].toUpperCase(), date: null };
    return null;
  }

  // 民國 yyyMMdd（7碼）→ ISO yyyy-mm-dd
  function rocToISO(roc) {
    if (!/^\d{7}$/.test(roc)) return null;
    const y = parseInt(roc.slice(0, 3), 10) + 1911;
    return `${y}-${roc.slice(3, 5)}-${roc.slice(5, 7)}`;
  }

  // ---------- 資料 ----------
  function addInvoice({ invNum, date }) {
    if (invoices.some(i => i.invNum === invNum)) return false;
    invoices.unshift({ invNum, date: date || null, addedAt: Date.now() });
    save(); render();
    return true;
  }

  function removeInvoice(invNum) {
    invoices = invoices.filter(i => i.invNum !== invNum);
    save(); render();
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
    catch (_) { return []; }
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(invoices)); }

  // ---------- 對獎 ----------
  function checkAll() {
    if (!prizes) { alert('中獎號碼尚未載入，請稍候。'); return; }
    const results = invoices.map(i => ({ ...i, result: PrizeEngine.checkInvoice(i.invNum, prizes) }));
    const winners = results.filter(r => r.result.won);
    const total = winners.reduce((sum, r) => sum + r.result.amount, 0);

    $('resultSection').hidden = false;
    $('resultSummary').innerHTML = winners.length
      ? `🎉 共 <strong>${winners.length}</strong> 張中獎，合計 <strong>NT$ ${total.toLocaleString()}</strong>`
      : '這次都沒中，下次加油！';

    $('resultList').innerHTML = results.map(r => {
      const cls = r.result.won ? 'win' : 'lose';
      const tag = r.result.won
        ? `<span class="prize">${r.result.label} · NT$ ${r.result.amount.toLocaleString()}</span>`
        : `<span class="nope">未中獎</span>`;
      return `<li class="${cls}"><span class="num">${r.invNum}</span>${tag}</li>`;
    }).join('');
    $('resultSection').scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- 畫面 ----------
  function render() {
    $('countBadge').textContent = invoices.length;
    $('emptyHint').hidden = invoices.length > 0;
    $('list').innerHTML = invoices.map(i => `
      <li>
        <div>
          <span class="num">${i.invNum}</span>
          ${i.date ? `<span class="date">${i.date}</span>` : ''}
        </div>
        <button class="link-del" data-num="${i.invNum}">刪除</button>
      </li>`).join('');
    $('list').querySelectorAll('.link-del').forEach(b =>
      b.addEventListener('click', () => removeInvoice(b.dataset.num)));
  }

  // ---------- 事件綁定 ----------
  $('btnScan').addEventListener('click', startScan);
  $('btnStop').addEventListener('click', stopScan);
  $('btnCheckAll').addEventListener('click', checkAll);
  $('btnClear').addEventListener('click', () => {
    if (confirm('確定清空所有發票？')) { invoices = []; save(); render(); $('resultSection').hidden = true; }
  });
  $('btnManual').addEventListener('click', () => $('manualDialog').showModal());
  $('manualForm').addEventListener('submit', (e) => {
    if (e.submitter && e.submitter.value === 'save') {
      const num = $('manualNum').value.trim().toUpperCase();
      const date = $('manualDate').value || null;
      if (/^[A-Z]{2}\d{8}$/.test(num)) addInvoice({ invNum: num, date });
      $('manualForm').reset();
    }
  });

  // ---------- 啟動 ----------
  render();
  loadPrizes().catch(err => {
    console.error(err);
    $('prizeTerm').textContent = '中獎號碼載入失敗';
  });
})();
