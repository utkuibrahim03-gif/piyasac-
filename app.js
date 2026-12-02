const grid = document.querySelector('#listingGrid');
const searchInput = document.querySelector('#searchInput');
const sortSelect = document.querySelector('#sortSelect');
const countNode = document.querySelector('#listingCount');
const emptyState = document.querySelector('#emptyState');
const form = document.querySelector('#listingForm');
const formMessage = document.querySelector('#formMessage');
const toast = document.querySelector('#toast');
const installButton = document.querySelector('#installButton');
let listings = [];
let deferredInstallPrompt = null;

function money(value) {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(value);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}
async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Bir hata oluştu.');
  return data;
}
async function loadListings() {
  try {
    const data = await request('/api/listings');
    listings = data.listings || [];
    renderListings();
  } catch (error) {
    grid.innerHTML = `<div class="loading-card">Pazar yüklenemedi: ${escapeHtml(error.message)}</div>`;
    countNode.textContent = '—';
  }
}
function renderListings() {
  const query = searchInput.value.trim().toLocaleLowerCase('tr-TR');
  let shown = listings.filter(item => `${item.playerId} ${item.brand} ${item.model}`.toLocaleLowerCase('tr-TR').includes(query));
  if (sortSelect.value === 'low') shown.sort((a,b) => a.price - b.price);
  else if (sortSelect.value === 'high') shown.sort((a,b) => b.price - a.price);
  else shown.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  countNode.textContent = listings.length.toLocaleString('tr-TR');
  emptyState.classList.toggle('hidden', shown.length !== 0);
  if (!shown.length) { grid.innerHTML = ''; return; }
  grid.innerHTML = shown.map(item => `
    <article class="car-card">
      <div class="card-top"><span class="player-tag">OYUNCU #${escapeHtml(item.playerId)}</span><span class="stat-label">İLAN</span></div>
      <div class="card-car" aria-hidden="true"><span>🏎️</span></div>
      <h3 class="car-name">${escapeHtml(item.brand)} ${escapeHtml(item.model)}</h3>
      <p class="car-sub">Oyun içi araç ilanı</p>
      <div class="card-bottom"><div><span class="price-label">İSTENEN FİYAT</span><strong class="price">${money(item.price)}</strong></div>
      <button class="delete-button" type="button" data-delete="${escapeHtml(item.id)}">İlanı sil</button></div>
    </article>`).join('');
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = form.querySelector('button[type="submit"]');
  const values = Object.fromEntries(new FormData(form).entries());
  values.price = Number(values.price);
  submit.disabled = true;
  submit.textContent = 'Yayınlanıyor...';
  formMessage.textContent = '';
  try {
    await request('/api/listings', { method: 'POST', body: JSON.stringify(values) });
    form.reset();
    formMessage.textContent = 'İlanın pazarda yayınlandı!';
    showToast('İlanın başarıyla yayınlandı.');
    await loadListings();
    document.querySelector('#pazar').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    formMessage.textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'İlanı yayınla <span>→</span>';
  }
});
grid.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  const code = prompt('Bu ilanı oluştururken belirlediğin silme kodunu gir:');
  if (code === null) return;
  button.disabled = true;
  try {
    await request(`/api/listings/${encodeURIComponent(button.dataset.delete)}`, {
      method: 'DELETE', body: JSON.stringify({ deleteCode: code }),
    });
    showToast('İlan kaldırıldı.');
    await loadListings();
  } catch (error) {
    showToast(error.message);
    button.disabled = false;
  }
});
searchInput.addEventListener('input', renderListings);
sortSelect.addEventListener('change', renderListings);
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.classList.remove('hidden');
});
installButton.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.classList.add('hidden');
});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
loadListings();
