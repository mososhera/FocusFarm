// ============================================================
// shop.js — Pierre-style Farmer's Market Shop
// ============================================================

const SHOP_ITEMS = [
  {
    id:      'grey-chicken',
    name:    'Grey Chicken',
    price:   3000,
    icon:    'assets/images/chicken/chicken-grey/chicken-grey.png',
    frames:  buildGreyChickenFrames, // animated desc panel
    desc:    'Add a grey chicken to your barn. The grey chicken is a shy and gentle chicken. You can put it in your farm to categorise more types of tasks.',
    oneTime: true,
  },
  {
    id:    'sunflower',
    name:  'Sunflower',
    price: 50,
    icon:  'assets/images/miscellaneous/sunflower.png',
    desc:  'Place a sunflower anywhere on your farm. Click it anytime to move or remove it.',
    onBuy() { closeShop(); startPlacementMode('assets/images/miscellaneous/sunflower.png'); },
  },
  {
    id:    'soil-plot-1x5',
    name:  '1×5 Soil Plot',
    price: 1000,
    icon:  'assets/images/terrain/soil-patch.png',
    desc:  'Expand your farm with a new row of 5 soil patches. Position the preview with your cursor and click to plant it — green means the spot is clear, red means something is in the way.',
    onBuy() { closeShop(); startFieldPlacement(); },
  },
];


// ============================================================
// OPEN / CLOSE
// ============================================================

function openShop() {
  if (document.getElementById('shop-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'shop-overlay';
  overlay.innerHTML = `
    <div id="shop-panel">

      <button id="shop-close">✕</button>

      <!-- ── Top: item list + description panel ── -->
      <div id="shop-main">
        <div id="shop-item-list"></div>
        <div id="shop-desc-panel">
          <p id="shop-desc-placeholder">Hover over an item to see details.</p>
          <div id="shop-desc-content" class="hidden">
            <div id="shop-desc-icon-wrap">
              <img id="shop-desc-icon" src="" alt="">
            </div>
            <h3 id="shop-desc-name"></h3>
            <p id="shop-desc-text"></p>
            <div id="shop-desc-footer">
              <span id="shop-desc-price"></span>
              <button id="shop-buy-btn">Buy</button>
            </div>
          </div>
        </div>
      </div>

      <!-- ── Bottom bar: avatar left + greeting right ── -->
      <div id="shop-sidebar">
        <div id="shop-portrait-box">
          <img src="assets/images/shop/shop-keeper-chicken.png" alt="Shopkeeper" draggable="false">
        </div>
        <p id="shop-greeting">Welcome to the farmer's market, looking to buy something?</p>
      </div>

    </div>
  `;

  document.body.appendChild(overlay);
  buildItemList();

  document.getElementById('shop-close').addEventListener('click', closeShop);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeShop(); });
}

function closeShop() {
  stopDescAnimation();
  document.getElementById('shop-overlay')?.remove();
}


// ============================================================
// ITEM LIST
// ============================================================

function buildItemList() {
  const list = document.getElementById('shop-item-list');
  let activeItem = null;

  SHOP_ITEMS.forEach(item => {
    if (item.oneTime && localStorage.getItem('owned_' + item.id) && !window.obActive) return;

    const row = document.createElement('div');
    row.className = 'shop-item-row';
    row.innerHTML = `
      <img class="shop-row-icon" src="${item.icon}" alt="${item.name}" draggable="false">
      <span class="shop-row-name">${item.name}</span>
      <span class="shop-row-price">$${item.price.toLocaleString()}</span>
    `;

    row.addEventListener('mouseenter', () => {
      document.querySelectorAll('.shop-item-row').forEach(r => r.classList.remove('active'));
      row.classList.add('active');
      showDesc(item);
      activeItem = item;
    });

    list.appendChild(row);
  });
}

function showDesc(item) {
  document.getElementById('shop-desc-placeholder').classList.add('hidden');
  const content = document.getElementById('shop-desc-content');
  content.classList.remove('hidden');

  document.getElementById('shop-desc-name').textContent  = item.name;
  document.getElementById('shop-desc-text').textContent  = item.desc;
  document.getElementById('shop-desc-price').textContent = `$${item.price.toLocaleString()}`;

  const buyBtn = document.getElementById('shop-buy-btn');
  buyBtn.onclick = () => handleBuy(item);
  updateBuyBtn(item);

  if (item.frames) {
    startDescAnimation(item.frames);
  } else {
    stopDescAnimation();
    document.getElementById('shop-desc-icon').src = item.icon;
  }
}

function updateBuyBtn(item) {
  const btn = document.getElementById('shop-buy-btn');
  if (!btn) return;
  const canAfford = moneyBalance >= item.price;
  btn.disabled = !canAfford;
  btn.title = canAfford ? '' : 'Not enough funds';
}

function handleBuy(item) {
  if (!spendMoney(item.price)) {
    showShopNotice("You don't have enough money!");
    return;
  }
  showShopNotice(`You bought a ${item.name}!`);
  if (item.oneTime) {
    localStorage.setItem('owned_' + item.id, '1');
    const list = document.getElementById('shop-item-list');
    list.innerHTML = '';
    buildItemList();
  }
  if (item.onBuy) item.onBuy();
}

function showShopNotice(msg) {
  let notice = document.getElementById('shop-notice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'shop-notice';
    document.getElementById('shop-panel').appendChild(notice);
  }
  notice.textContent = msg;
  notice.classList.add('visible');
  clearTimeout(notice._t);
  notice._t = setTimeout(() => notice.classList.remove('visible'), 2500);
}


// ============================================================
// DESC PANEL ANIMATION
// ============================================================

const FRAME_MS = 333; // 3 fps
let _descAnimTimer = null;

function buildGreyChickenFrames() {
  const base = 'assets/images/chicken/chicken-grey/';
  const walkCount = 6 + Math.floor(Math.random() * 5); // 6–10
  const frames = [];
  for (let i = 0; i < walkCount; i++) {
    frames.push(base + (i % 2 === 0 ? 'chicken-grey-walk-front.png' : 'chicken-grey-walk-back.png'));
  }
  frames.push(base + 'chicken-grey.png');          // stand still
  frames.push(base + 'chicken-grey-eye-close.png'); // blink close
  frames.push(base + 'chicken-grey.png');          // blink open
  return frames;
}

function startDescAnimation(frameBuilder) {
  stopDescAnimation();
  let frames = frameBuilder();
  let idx = 0;
  const img = document.getElementById('shop-desc-icon');
  if (img) img.src = frames[0];

  _descAnimTimer = setInterval(() => {
    const el = document.getElementById('shop-desc-icon');
    if (!el) { stopDescAnimation(); return; }
    idx++;
    if (idx >= frames.length) {
      frames = frameBuilder(); // rebuild with new random walk length
      idx = 0;
    }
    el.src = frames[idx];
  }, FRAME_MS);
}

function stopDescAnimation() {
  clearInterval(_descAnimTimer);
  _descAnimTimer = null;
}


// ============================================================
// INIT
// ============================================================

window.addEventListener('load', () => {
  const shopBox = document.getElementById('shop-box');
  if (shopBox) shopBox.addEventListener('click', () => { if (!window.obActive) openShop(); });
});
