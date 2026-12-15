const english = new URLSearchParams(location.search).get('lang') === 'en';
const copy = {
  portfolio: ['Portafolio', 'Portfolio'],
  notice: ['Demostración técnica con productos y precios ficticios.', 'Technical demo with fictional products and prices.'],
  catalog: ['Catálogo', 'Catalog'], search: ['Buscar productos', 'Search products'],
  category: ['Categoría', 'Category'], all: ['Todas', 'All'], clear: ['Limpiar filtros', 'Clear filters'],
  office: ['Oficina', 'Office'], school: ['Escolar', 'School'], cleaning: ['Aseo', 'Cleaning'],
  results: ['productos encontrados', 'products found'], detail: ['Ver ficha', 'View product'],
  add: ['Agregar al carrito', 'Add to cart'], added: ['Producto agregado', 'Product added'],
  cart: ['Carrito', 'Cart'], empty: ['Tu carrito está vacío.', 'Your cart is empty.'],
  back: ['Volver al catálogo', 'Back to catalog'], summary: ['Resumen de compra', 'Order summary'],
  total: ['Total simulado', 'Simulated total'], checkout: ['Compra simulada', 'Simulated checkout'],
  go: ['Continuar al checkout', 'Continue to checkout'],
  fixture: ['Entrega de muestra · Retiro en Punto Demo', 'Sample delivery · Pickup at Demo Point'],
  profile: ['Perfil de muestra · Cliente Demo', 'Sample profile · Demo Customer'],
  fixed: ['El checkout usa datos ficticios predefinidos.', 'Checkout uses predefined fictional details.'],
  confirm: ['Confirmar pedido ficticio', 'Confirm sample order'],
  confirmed: ['Simulación completada', 'Simulation complete'],
  receipt: ['Referencia ficticia', 'Sample reference'],
  noCharge: ['No se realizó ningún cobro ni se creó un pedido real.', 'No payment was taken and no real order was created.'],
  remove: ['Quitar', 'Remove'], less: ['Reducir cantidad', 'Decrease quantity'],
  more: ['Aumentar cantidad', 'Increase quantity'], reset: ['Reiniciar demostración', 'Reset demo'],
  resetDone: ['Demostración reiniciada', 'Demo reset'],
};
const text = key => copy[key][Number(english)];

// Only fictional public fields are available to the demo.
const products = [
  ['notebook', 'school', '📓', 4290, 'Cuaderno Órbita', 'Orbit notebook', 'Tapa azul y hojas cuadriculadas.', 'Blue cover and grid pages.'],
  ['pencil', 'school', '✏️', 2590, 'Lápices Cometa', 'Comet pencils', 'Set de cuatro lápices de grafito.', 'Set of four graphite pencils.'],
  ['folder', 'office', '📁', 3190, 'Carpeta Prisma', 'Prism folder', 'Carpeta ligera para documentos de escritorio.', 'Lightweight folder for desk documents.'],
  ['tape', 'office', '📦', 1990, 'Cinta Eclipse', 'Eclipse tape', 'Cinta de papel de uso general.', 'All-purpose paper tape.'],
  ['cloth', 'cleaning', '🧽', 2890, 'Paño Nube', 'Cloud cloth', 'Paño reutilizable para superficies.', 'Reusable surface cloth.'],
  ['brush', 'cleaning', '🧹', 5590, 'Cepillo Brisa', 'Breeze brush', 'Cepillo compacto para limpieza seca.', 'Compact brush for dry cleaning.'],
].map(([id, category, icon, price, nameEs, nameEn, descriptionEs, descriptionEn]) => ({
  id, category, icon, price, name: english ? nameEn : nameEs,
  description: english ? descriptionEn : descriptionEs,
}));

const get = id => document.getElementById(id);
const itemById = id => products.find(product => product.id === id);
const price = amount => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
const cartKey = 'gamadass-portfolio-demo-cart-v1';
const quantityLimit = 99;
const headings = ['catalog', 'detail', 'cart', 'checkout', 'confirmation'];
let cart = readCart();
let receipt;
document.documentElement.lang = english ? 'en' : 'es';
document.querySelector('nav').setAttribute('aria-label', english ? 'Navigation' : 'Navegación');
document.querySelectorAll('[data-text]').forEach(element => { element.textContent = text(element.dataset.text); });
get('portfolio').href = english ? '../en/#titulo-gamadass' : '../#titulo-gamadass';
get('category').add(new Option(text('all'), 'all'));
for (const category of new Set(products.map(product => product.category))) {
  get('category').add(new Option(text(category), category));
}

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(cartKey)) || {};
    return new Map(products.flatMap(({id}) => {
      const quantity = stored[id];
      return Number.isInteger(quantity) && quantity > 0
        ? [[id, Math.min(quantity, quantityLimit)]] : [];
    }));
  } catch {
    return new Map();
  }
}

function saveCart() {
  try {
    if (cart.size) localStorage.setItem(cartKey, JSON.stringify(Object.fromEntries(cart)));
    else localStorage.removeItem(cartKey);
  } catch { /* The current session still works if storage is disabled. */ }
  const count = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  get('cart-link').textContent = text('cart') + ' (' + count + ')';
}

function change(id, quantity) {
  if (!itemById(id)) return;
  if (quantity <= 0) cart.delete(id);
  else cart.set(id, Math.min(quantity, quantityLimit));
  saveCart();
}

const art = product => `<div class="product-art" aria-hidden="true">${product.icon}</div>`;
const title = label => `<h1 tabindex="-1">${label}</h1>`;
const link = (target, label) => `<a class="button secondary" href="#${target}">${label}</a>`;
const add = product => `<button type="button" data-add="${product.id}">${text('add')}</button>`;

function renderCatalog() {
  const query = get('search').value.trim().toLowerCase();
  const category = get('category').value;
  const matches = products.filter(product =>
    (category === 'all' || category === product.category) &&
    [product.name, product.description, text(product.category)].join(' ').toLowerCase().includes(query));
  get('results').textContent = matches.length + ' ' + text('results');
  get('products').innerHTML = matches.map(product => `
    <article class="card">
      ${art(product)}
      <div class="card-body">
        <p class="muted">${text(product.category)}</p>
        <h2><a href="#product/${product.id}">${product.name}</a></h2>
        <p class="price">${price(product.price)}</p>
        <div class="actions">${link('product/' + product.id, text('detail'))}${add(product)}</div>
      </div>
    </article>`).join('');
}

function detail(product) {
  get('detail').innerHTML = `
    ${title(product.name)}
    <div class="columns">
      ${art(product)}
      <div class="panel">
        <p class="muted">${text(product.category)}</p>
        <p>${product.description}</p>
        <p class="price">${price(product.price)}</p>
        <div class="actions">${add(product)}${link('catalog', text('back'))}</div>
      </div>
    </div>`;
}

function cartTotal() {
  return [...cart].reduce((total, [id, quantity]) => total + itemById(id).price * quantity, 0);
}

function summary(action = '') {
  return `<aside class="panel"><h2>${text('summary')}</h2>
    ${[...cart].map(([id, quantity]) => `<p>${quantity} × ${itemById(id).name}</p>`).join('')}
    <p><strong>${text('total')}</strong> <span class="price">${price(cartTotal())}</span></p>${action}
  </aside>`;
}

function renderCart() {
  const rows = [...cart].map(([id, quantity]) => `
    <div class="cart-row">
      <h2>${itemById(id).name}</h2>
      <p class="price">${price(itemById(id).price * quantity)}</p>
      <div class="actions">
        <button class="secondary" data-change="less" data-id="${id}" aria-label="${text('less')} · ${itemById(id).name}">−</button>
        <span class="quantity">${quantity}</span>
        <button class="secondary" data-change="more" data-id="${id}" aria-label="${text('more')} · ${itemById(id).name}" ${quantity >= quantityLimit ? 'disabled' : ''}>+</button>
        <button class="secondary" data-change="remove" data-id="${id}">${text('remove')}</button>
      </div>
    </div>`).join('');
  get('cart').innerHTML = title(text('cart')) + (cart.size
    ? `<div class="columns"><div class="panel">${rows}</div>${summary(link('checkout', text('go')))}</div>`
    : `<p>${text('empty')}</p>${link('catalog', text('back'))}`);
}

function show(focus = false) {
  const route = location.hash.slice(1);
  const product = route.startsWith('product/') ? itemById(route.slice(8)) : undefined;
  let section = product ? 'detail' : 'catalog';
  if (route === 'cart' || (route === 'checkout' && !cart.size)) {
    section = 'cart';
    renderCart();
  } else if (route === 'checkout') {
    section = 'checkout';
    get(section).innerHTML = `${title(text('checkout'))}<div class="columns">
      <div class="panel"><p>${text('fixed')}</p><p>${text('profile')}</p><p>${text('fixture')}</p>
      <button id="confirm" type="button">${text('confirm')}</button></div>${summary()}</div>`;
  } else if (route === 'confirmation' && receipt) {
    section = 'confirmation';
    get(section).innerHTML = `${title(text('confirmed'))}<div class="panel">
      <p>${text('noCharge')}</p><p>${text('receipt')} <strong>DEMO-001</strong></p>
      <p>${text('total')} <strong>${price(receipt.total)}</strong></p>
      ${link('catalog', text('back'))}</div>`;
  } else if (product) detail(product);

  for (const key of headings) get(key).hidden = key !== section;
  if (focus) get(section).querySelector('h1').focus();
}

function clearFilters() {
  get('search').value = '';
  get('category').value = 'all';
  renderCatalog();
}

get('search').addEventListener('input', renderCatalog);
get('category').addEventListener('change', renderCatalog);
get('clear').addEventListener('click', clearFilters);
get('reset').addEventListener('click', () => {
  cart.clear();
  receipt = undefined;
  saveCart();
  clearFilters();
  location.hash = 'catalog';
  show(true);
  get('status').textContent = text('resetDone');
});
document.querySelector('main').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  const {add: addId, id, change: action} = button.dataset;
  if (addId) {
    change(addId, (cart.get(addId) || 0) + 1);
    get('status').textContent = text('added');
  } else if (action) {
    const quantity = cart.get(id) || 0;
    change(id, action === 'remove' ? 0 : quantity + (action === 'more' ? 1 : -1));
    renderCart();
    const controls = [...get('cart').querySelectorAll('button')];
    const next = controls.find(control => control.dataset.id === id &&
      control.dataset.change === action && !control.disabled);
    (next || controls.find(control => !control.disabled) || get('cart').querySelector('h1')).focus();
  } else if (button.id === 'confirm' && cart.size) {
    receipt = {total: cartTotal()};
    cart.clear();
    saveCart();
    location.hash = 'confirmation';
  }
});
window.addEventListener('hashchange', () => show(true));
saveCart();
renderCatalog();
show();
