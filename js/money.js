// ============================================================
// money.js — Player Balance Display
// ============================================================
//
// Shows a money box below the clock box.
// Format: $0000 (4 digits, zero-padded).
// Player starts with $1000, can spend down to $0.
// Balance is persisted in localStorage.
// ============================================================

const MONEY_DEFAULT = 1000;

let moneyBalance = parseInt(localStorage.getItem('money') ?? MONEY_DEFAULT, 10);
if (isNaN(moneyBalance)) moneyBalance = MONEY_DEFAULT;

function saveMoney() {
  localStorage.setItem('money', moneyBalance);
}

function renderMoney() {
  const box = document.getElementById('money-box');
  if (!box) return;
  const formatted = '$' + String(moneyBalance).padStart(4, '0');
  box.querySelector('.money-value').textContent = formatted;
}

// Spend coins. Returns true if successful, false if insufficient funds.
function spendMoney(amount) {
  if (moneyBalance < amount) return false;
  moneyBalance = Math.max(0, moneyBalance - amount);
  saveMoney();
  renderMoney();
  return true;
}

// Earn coins.
function earnMoney(amount) {
  moneyBalance = Math.min(9999, moneyBalance + amount);
  saveMoney();
  renderMoney();
}

function buildMoneyBox() {
  const box = document.createElement('div');
  box.id = 'money-box';
  box.innerHTML = `
    <div class="money-label">Balance</div>
    <div class="money-value">$0000</div>
  `;
  (document.getElementById('ui-right-panel') || document.body).appendChild(box);
  renderMoney();
}

window.addEventListener('load', buildMoneyBox);
