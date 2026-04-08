/* ============================================================
   BiblioSys – app.js  (frontend completo)
   ============================================================ */

const API = '/api';
let currentUser  = null;
let authToken    = null;
let editingBookId = null;
let editingUserId = null;

/* ── Helpers ─────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const ROLES = { ADMIN:1, LIBRARIAN:2, READER:3 };

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
  const res = await fetch(API + path, { ...options, headers: { ...headers, ...(options.headers||{}) } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
  return data;
}

function toast(msg, type = 'info') {
  const c = $('toastContainer');
  const icons = { success:'✓', error:'✗', info:'ℹ' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]||'•'}</span><span>${msg}</span>`;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function openModal(id)  { $(id).classList.add('open'); }
function closeModal(id) { $(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(name + 'Screen').classList.add('active');
}

/* ── AUTH ────────────────────────────────────────────────── */
async function doLogin() {
  const email = $('loginEmail').value.trim();
  const pass  = $('loginPass').value;
  $('loginError').textContent = '';
  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: pass })
    });
    authToken   = data.token;
    currentUser = data.user;
    localStorage.setItem('biblio_token', authToken);
    localStorage.setItem('biblio_user',  JSON.stringify(currentUser));
    enterApp();
  } catch (err) {
    $('loginError').textContent = err.message;
  }
}

function quickLogin(email, pass) {
  $('loginEmail').value = email;
  $('loginPass').value  = pass;
  doLogin();
}

function doLogout() {
  authToken = null; currentUser = null;
  localStorage.removeItem('biblio_token');
  localStorage.removeItem('biblio_user');
  showScreen('login');
}

function enterApp() {
  const initials = currentUser.username.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
  $('topAvatar').textContent = initials;
  $('topName').textContent   = currentUser.username;
  const roleClasses = { 1:'badge-admin', 2:'badge-librarian', 3:'badge-reader' };
  const roleLabels  = { 1:'Administrador', 2:'Bibliotecario', 3:'Lector' };
  $('topRole').className   = 'role-badge ' + roleClasses[currentUser.role_id];
  $('topRole').textContent = roleLabels[currentUser.role_id];
  buildSidebar();
  showScreen('app');
  showPanel('dashboard');
}

/* ── SIDEBAR ─────────────────────────────────────────────── */
function buildSidebar() {
  const r = currentUser.role_id;
  let html = `
    <div class="nav-section">
      <div class="nav-section-title">General</div>
      <div class="nav-item" data-panel="dashboard" onclick="showPanel('dashboard')"><span class="nav-icon">⊞</span> Dashboard</div>
      <div class="nav-item" data-panel="books"     onclick="showPanel('books')"><span class="nav-icon">📖</span> Catálogo</div>
    </div>`;

  if (r === ROLES.READER)
    html += `<div class="nav-section">
      <div class="nav-section-title">Mis Libros</div>
      <div class="nav-item" data-panel="myloans" onclick="showPanel('myloans')"><span class="nav-icon">🔖</span> Mis Préstamos</div>
    </div>`;

  if (r === ROLES.ADMIN || r === ROLES.LIBRARIAN)
    html += `<div class="nav-section">
      <div class="nav-section-title">Biblioteca</div>
      <div class="nav-item" data-panel="transactions" onclick="showPanel('transactions')"><span class="nav-icon">↔</span> Transacciones</div>
    </div>`;

  if (r === ROLES.ADMIN)
    html += `<div class="nav-section">
      <div class="nav-section-title">Administración</div>
      <div class="nav-item" data-panel="users" onclick="showPanel('users')"><span class="nav-icon">👥</span> Usuarios</div>
    </div>`;

  $('sidebar').innerHTML = html;
}

function showPanel(name) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  $('panel-' + name).classList.add('active');
  document.querySelectorAll(`[data-panel="${name}"]`).forEach(n => n.classList.add('active'));
  const render = { dashboard: renderDashboard, books: renderBooks, myloans: renderMyLoans, transactions: renderTransactions, users: renderUsers };
  if (render[name]) render[name]();
}

/* ── DASHBOARD ───────────────────────────────────────────── */
async function renderDashboard() {
  try {
    const stats = await apiFetch('/transactions/stats');
    const r = currentUser.role_id;
    let statsHtml = '';

    if (r === ROLES.ADMIN) {
      statsHtml = `
        <div class="stat-card"><div class="stat-label">Usuarios</div><div class="stat-value gold">${stats.users.total}</div></div>
        <div class="stat-card"><div class="stat-label">Libros en Catálogo</div><div class="stat-value blue">${stats.books.total}</div></div>
        <div class="stat-card"><div class="stat-label">Préstamos Activos</div><div class="stat-value">${stats.transactions.active}</div></div>
        <div class="stat-card"><div class="stat-label">Vencidos</div><div class="stat-value red">${stats.transactions.overdue}</div></div>`;
    } else if (r === ROLES.LIBRARIAN) {
      statsHtml = `
        <div class="stat-card"><div class="stat-label">Libros en Catálogo</div><div class="stat-value blue">${stats.books.total}</div></div>
        <div class="stat-card"><div class="stat-label">Préstamos Activos</div><div class="stat-value">${stats.transactions.active}</div></div>
        <div class="stat-card"><div class="stat-label">Vencidos</div><div class="stat-value red">${stats.transactions.overdue}</div></div>
        <div class="stat-card"><div class="stat-label">Total Transacciones</div><div class="stat-value gold">${stats.transactions.total}</div></div>`;
    } else {
      statsHtml = `
        <div class="stat-card"><div class="stat-label">Mis Préstamos</div><div class="stat-value blue">${stats.transactions.total}</div></div>
        <div class="stat-card"><div class="stat-label">Activos</div><div class="stat-value green">${stats.transactions.active}</div></div>
        <div class="stat-card"><div class="stat-label">Vencidos</div><div class="stat-value red">${stats.transactions.overdue}</div></div>
        <div class="stat-card"><div class="stat-label">Libros Disponibles</div><div class="stat-value gold">${stats.books.available}</div></div>`;
    }
    $('dashStats').innerHTML = statsHtml;

    const txList = await apiFetch('/transactions');
    const today  = new Date().toISOString().split('T')[0];
    const recent = txList.slice(0, 6);

    let html = `<div class="table-wrap"><div class="table-toolbar"><h3>Actividad Reciente</h3></div>
      <table><thead><tr><th>Libro</th>${r !== ROLES.READER ? '<th>Lector</th>' : ''}
      <th>Emitido</th><th>Devolución</th><th>Estado</th></tr></thead><tbody>`;

    if (!recent.length) {
      html += `<tr><td colspan="5"><div class="empty-state"><div class="icon">📋</div><p>Sin actividad reciente</p></div></td></tr>`;
    } else {
      recent.forEach(t => {
        const status = t.returned ? 'returned' : (t.date_of_return < today ? 'overdue' : 'active');
        const label  = { returned:'Devuelto', overdue:'Vencido', active:'Activo' }[status];
        html += `<tr>
          <td style="color:var(--text)">${t.book_title}</td>
          ${r !== ROLES.READER ? `<td>${t.username}</td>` : ''}
          <td>${t.date_of_issue}</td><td>${t.date_of_return}</td>
          <td><span class="status status-${status}">${label}</span></td>
        </tr>`;
      });
    }
    html += '</tbody></table></div>';
    $('dashRecent').innerHTML = html;
  } catch (err) { toast(err.message, 'error'); }
}

/* ── BOOKS ───────────────────────────────────────────────── */
async function renderBooks() {
  const q     = ($('bookSearch')?.value || '').trim();
  const genre = $('genreFilter')?.value || '';
  const r     = currentUser.role_id;

  // Populate genre filter
  try {
    const genres = await apiFetch('/books/genres');
    const gf = $('genreFilter');
    if (gf) {
      const cur = gf.value;
      gf.innerHTML = '<option value="">Todos los géneros</option>' +
        genres.map(g => `<option value="${g}" ${g===cur?'selected':''}>${g}</option>`).join('');
    }
  } catch {}

  // Action button
  const addBtn = $('addBookBtn');
  if (addBtn) {
    if (r === ROLES.ADMIN || r === ROLES.LIBRARIAN)
      addBtn.innerHTML = `<button class="btn btn-primary btn-sm" onclick="openBookModal()">+ Agregar Libro</button>`;
    else
      addBtn.innerHTML = `<button class="btn btn-success btn-sm" onclick="openRequestModal()">📬 Solicitar Libro</button>`;
  }

  try {
    const params = new URLSearchParams();
    if (q)     params.set('q', q);
    if (genre) params.set('genre', genre);
    const books = await apiFetch('/books?' + params);

    if (!books.length) {
      $('booksList').innerHTML = `<div class="empty-state"><div class="icon">📚</div><p>No se encontraron libros</p></div>`;
      return;
    }
    let html = '<div class="books-grid">';
    books.forEach(b => {
      const qc = b.quantity === 0 ? 'qty-zero' : b.quantity <= 1 ? 'qty-low' : 'qty-ok';
      html += `<div class="book-card">
        <div class="book-title">${b.title}</div>
        <div class="book-author">por ${b.author}</div>
        <div class="book-meta">
          ${b.genre ? `<span class="tag">${b.genre}</span>` : ''}
          ${b.year  ? `<span class="tag">${b.year}</span>`  : ''}
          <span class="qty-badge ${qc}">${b.quantity} disp.</span>
        </div>
        <div class="actions-row">
          ${(r===ROLES.ADMIN||r===ROLES.LIBRARIAN) ? `
            <button class="btn btn-secondary btn-sm" onclick="openBookModal(${b.id})">Editar</button>
            <button class="btn btn-danger btn-sm"    onclick="deleteBook(${b.id})">Eliminar</button>` : ''}
          ${r===ROLES.READER ? `<button class="btn btn-success btn-sm" onclick="openRequestModal(${b.id})" ${b.quantity===0?'disabled':''}>Solicitar</button>` : ''}
          ${r===ROLES.LIBRARIAN ? `<button class="btn btn-success btn-sm" onclick="openLoanModal(null,${b.id})">Prestar</button>` : ''}
        </div>
      </div>`;
    });
    html += '</div>';
    $('booksList').innerHTML = html;
  } catch (err) { toast(err.message, 'error'); }
}

async function openBookModal(id) {
  editingBookId = id || null;
  $('bookModalTitle').textContent = id ? 'Editar Libro' : 'Agregar Libro';
  ['bTitle','bAuthor','bYear','bGenre','bQty'].forEach(i => $(i).value = '');
  if (id) {
    try {
      const b = await apiFetch('/books/' + id);
      $('bTitle').value  = b.title;
      $('bAuthor').value = b.author;
      $('bYear').value   = b.year  || '';
      $('bGenre').value  = b.genre || '';
      $('bQty').value    = b.quantity;
    } catch (err) { toast(err.message, 'error'); return; }
  }
  openModal('bookModal');
}

async function saveBook() {
  const payload = {
    title:    $('bTitle').value.trim(),
    author:   $('bAuthor').value.trim(),
    year:     parseInt($('bYear').value) || null,
    genre:    $('bGenre').value.trim(),
    quantity: parseInt($('bQty').value)  || 0,
  };
  if (!payload.title || !payload.author) { toast('Título y autor son requeridos', 'error'); return; }
  try {
    if (editingBookId) {
      await apiFetch('/books/' + editingBookId, { method:'PUT', body: JSON.stringify(payload) });
      toast('Libro actualizado', 'success');
    } else {
      await apiFetch('/books', { method:'POST', body: JSON.stringify(payload) });
      toast('Libro agregado al catálogo', 'success');
    }
    closeModal('bookModal');
    renderBooks();
  } catch (err) { toast(err.message, 'error'); }
}

async function deleteBook(id) {
  if (!confirm('¿Eliminar este libro del catálogo?')) return;
  try {
    await apiFetch('/books/' + id, { method:'DELETE' });
    toast('Libro eliminado', 'info');
    renderBooks();
  } catch (err) { toast(err.message, 'error'); }
}

/* ── MY LOANS (Reader) ────────────────────────────────────── */
async function renderMyLoans() {
  try {
    const txList = await apiFetch('/transactions');
    const today  = new Date().toISOString().split('T')[0];
    if (!txList.length) {
      $('myLoansList').innerHTML = `<div class="empty-state"><div class="icon">🔖</div><p>No tienes préstamos. Explora el catálogo para solicitar libros.</p></div>`;
      return;
    }
    let html = `<div class="table-wrap"><table>
      <thead><tr><th>Libro</th><th>Autor</th><th>Préstamo</th><th>Devolución</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
    txList.forEach(t => {
      const status = t.returned ? 'returned' : (t.date_of_return < today ? 'overdue' : 'active');
      const label  = { returned:'Devuelto', overdue:'Vencido', active:'Activo' }[status];
      html += `<tr>
        <td style="color:var(--text);font-weight:500">${t.book_title}</td>
        <td>${t.author}</td>
        <td>${t.date_of_issue}</td><td>${t.date_of_return}</td>
        <td><span class="status status-${status}">${label}</span></td>
        <td>${!t.returned ? `<button class="btn btn-secondary btn-sm" onclick="returnTx(${t.id})">Devolver</button>` : '-'}</td>
      </tr>`;
    });
    html += '</tbody></table></div>';
    $('myLoansList').innerHTML = html;
  } catch (err) { toast(err.message, 'error'); }
}

async function returnTx(id) {
  try {
    await apiFetch('/transactions/' + id + '/return', { method:'PUT' });
    toast('Libro devuelto correctamente ✓', 'success');
    renderMyLoans();
  } catch (err) { toast(err.message, 'error'); }
}

/* ── TRANSACTIONS ────────────────────────────────────────── */
async function renderTransactions() {
  const filter = $('txFilter')?.value || '';
  const nb = $('newLoanBtn');
  if (nb) nb.innerHTML = currentUser.role_id === ROLES.LIBRARIAN
    ? `<button class="btn btn-primary btn-sm" onclick="openLoanModal()">+ Nuevo Préstamo</button>` : '';

  try {
    const txList = await apiFetch('/transactions' + (filter ? '?status=' + filter : ''));
    const today  = new Date().toISOString().split('T')[0];
    if (!txList.length) {
      $('transactionsList').innerHTML = `<div class="empty-state"><div class="icon">📋</div><p>Sin transacciones para mostrar</p></div>`;
      return;
    }
    let html = `<div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Lector</th><th>Libro</th><th>Préstamo</th><th>Devolución</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
    txList.forEach(t => {
      const status = t.returned ? 'returned' : (t.date_of_return < today ? 'overdue' : 'active');
      const label  = { returned:'Devuelto', overdue:'Vencido', active:'Activo' }[status];
      html += `<tr>
        <td style="color:var(--text3)">${t.id}</td>
        <td>${t.username}</td>
        <td style="color:var(--text)">${t.book_title}</td>
        <td>${t.date_of_issue}</td><td>${t.date_of_return}</td>
        <td><span class="status status-${status}">${label}</span></td>
        <td>${!t.returned ? `<button class="btn btn-secondary btn-sm" onclick="markReturned(${t.id})">Marcar devuelto</button>` : '-'}</td>
      </tr>`;
    });
    html += '</tbody></table></div>';
    $('transactionsList').innerHTML = html;
  } catch (err) { toast(err.message, 'error'); }
}

async function markReturned(id) {
  try {
    await apiFetch('/transactions/' + id + '/return', { method:'PUT' });
    toast('Devolución registrada ✓', 'success');
    renderTransactions();
  } catch (err) { toast(err.message, 'error'); }
}

async function openLoanModal(userId, bookId) {
  const today = new Date().toISOString().split('T')[0];
  const ret   = new Date(); ret.setDate(ret.getDate() + 14);
  $('lDate').value   = today;
  $('lReturn').value = ret.toISOString().split('T')[0];

  try {
    const [readers, books] = await Promise.all([
      apiFetch('/users/readers'),
      apiFetch('/books'),
    ]);
    $('lUser').innerHTML = readers.map(u => `<option value="${u.id}" ${u.id===userId?'selected':''}>${u.username}</option>`).join('');
    const avail = books.filter(b => b.quantity > 0);
    $('lBook').innerHTML = avail.map(b => `<option value="${b.id}" ${b.id===bookId?'selected':''}>${b.title}</option>`).join('');
    openModal('loanModal');
  } catch (err) { toast(err.message, 'error'); }
}

async function saveLoan() {
  const payload = {
    user_id:        parseInt($('lUser').value),
    book_id:        parseInt($('lBook').value),
    date_of_issue:  $('lDate').value,
    date_of_return: $('lReturn').value,
  };
  if (!payload.user_id || !payload.book_id || !payload.date_of_issue || !payload.date_of_return) {
    toast('Completa todos los campos', 'error'); return;
  }
  try {
    await apiFetch('/transactions', { method:'POST', body: JSON.stringify(payload) });
    toast('Préstamo registrado correctamente', 'success');
    closeModal('loanModal');
    renderTransactions();
  } catch (err) { toast(err.message, 'error'); }
}

/* ── REQUEST MODAL (Reader) ──────────────────────────────── */
async function openRequestModal(bookId) {
  try {
    const books = await apiFetch('/books');
    const avail = books.filter(b => b.quantity > 0);
    $('rBook').innerHTML = avail.map(b => `<option value="${b.id}" ${b.id===bookId?'selected':''}>${b.title}</option>`).join('');
    const ret = new Date(); ret.setDate(ret.getDate() + 14);
    $('rReturn').value = ret.toISOString().split('T')[0];
    openModal('requestModal');
  } catch (err) { toast(err.message, 'error'); }
}

async function saveRequest() {
  const payload = {
    book_id:        parseInt($('rBook').value),
    date_of_issue:  new Date().toISOString().split('T')[0],
    date_of_return: $('rReturn').value,
  };
  if (!payload.book_id || !payload.date_of_return) { toast('Completa todos los campos', 'error'); return; }
  try {
    await apiFetch('/transactions', { method:'POST', body: JSON.stringify(payload) });
    toast('Libro solicitado correctamente ✓', 'success');
    closeModal('requestModal');
    renderBooks();
  } catch (err) { toast(err.message, 'error'); }
}

/* ── USERS ────────────────────────────────────────────────── */
async function renderUsers() {
  const q = ($('userSearch')?.value || '').toLowerCase();
  try {
    let users = await apiFetch('/users');
    if (q) users = users.filter(u => u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    if (!users.length) {
      $('usersList').innerHTML = `<div class="empty-state"><div class="icon">👥</div><p>No se encontraron usuarios</p></div>`;
      return;
    }
    const roleClasses = { 1:'badge-admin', 2:'badge-librarian', 3:'badge-reader' };
    const roleLabels  = { 1:'Administrador', 2:'Bibliotecario', 3:'Lector' };
    let html = `<div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Usuario</th><th>Email</th><th>Rol</th><th>Creado</th><th>Acciones</th></tr></thead><tbody>`;
    users.forEach(u => {
      html += `<tr>
        <td style="color:var(--text3)">${u.id}</td>
        <td style="color:var(--text);font-weight:500">${u.username}</td>
        <td style="color:var(--text2)">${u.email}</td>
        <td><span class="role-badge ${roleClasses[u.role_id]||''}">${roleLabels[u.role_id]||'?'}</span></td>
        <td>${u.created_at ? u.created_at.split('T')[0] : '-'}</td>
        <td><div style="display:flex;gap:5px;flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" onclick="openUserModal(${u.id})">Editar</button>
          ${u.id !== currentUser.id
            ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Eliminar</button>`
            : `<span style="color:var(--text3);font-size:.75rem;padding:.3rem">Tú</span>`}
        </div></td>
      </tr>`;
    });
    html += '</tbody></table></div>';
    $('usersList').innerHTML = html;
  } catch (err) { toast(err.message, 'error'); }
}

async function openUserModal(id) {
  editingUserId = id || null;
  $('userModalTitle').textContent = id ? 'Editar Usuario' : 'Nuevo Usuario';
  ['uName','uEmail','uPass'].forEach(i => $(i).value = '');
  $('uRole').value = '3';
  if (id) {
    try {
      const users = await apiFetch('/users');
      const u = users.find(u => u.id === id);
      if (u) { $('uName').value=$('uEmail').value=''; $('uName').value=u.username; $('uEmail').value=u.email; $('uRole').value=u.role_id; }
    } catch (err) { toast(err.message,'error'); return; }
  }
  openModal('userModal');
}

async function saveUser() {
  const payload = {
    username: $('uName').value.trim(),
    email:    $('uEmail').value.trim(),
    password: $('uPass').value,
    role_id:  parseInt($('uRole').value),
  };
  if (!payload.username || !payload.email) { toast('Nombre y email son requeridos','error'); return; }
  if (!editingUserId && !payload.password)  { toast('La contraseña es requerida','error'); return; }
  if (payload.password && payload.password.length < 6) { toast('Mínimo 6 caracteres en contraseña','error'); return; }
  if (!payload.password) delete payload.password;
  try {
    if (editingUserId) {
      await apiFetch('/users/' + editingUserId, { method:'PUT', body: JSON.stringify(payload) });
      toast('Usuario actualizado','success');
    } else {
      await apiFetch('/users', { method:'POST', body: JSON.stringify(payload) });
      toast('Usuario creado correctamente','success');
    }
    closeModal('userModal');
    renderUsers();
  } catch (err) { toast(err.message,'error'); }
}

async function deleteUser(id) {
  if (!confirm('¿Eliminar este usuario permanentemente?')) return;
  try {
    await apiFetch('/users/' + id, { method:'DELETE' });
    toast('Usuario eliminado','info');
    renderUsers();
  } catch (err) { toast(err.message,'error'); }
}

/* ── INIT ─────────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  const savedToken = localStorage.getItem('biblio_token');
  const savedUser  = localStorage.getItem('biblio_user');
  if (savedToken && savedUser) {
    authToken   = savedToken;
    currentUser = JSON.parse(savedUser);
    enterApp();
  } else {
    showScreen('login');
  }
});
