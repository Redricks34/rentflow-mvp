import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const CSS_TEXT = fs.readFileSync(path.join(ROOT_DIR, 'frontend', 'src', 'styles.css'), 'utf8');
const SDL_TEXT = fs.readFileSync(path.join(ROOT_DIR, 'schema', 'schema.graphql'), 'utf8');

export interface GatewayConfig {
  port: number;
  authUrl: string;
  propertyUrl: string;
  bookingUrl: string;
}

async function callService(url: string, method: string, body?: unknown, authHeader?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authHeader) headers['Authorization'] = authHeader;
  const resp = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error ?? `Service HTTP ${resp.status}`);
  }
  return data;
}

function detectOperationName(query: string): string {
  const ops = [
    'register', 'login', 'createProperty', 'createBooking',
    'updateBookingStatus', 'payInvoice', 'properties', 'property', 'bookings', 'me', 'health',
  ];
  for (const op of ops) {
    const rx = new RegExp(`\\b${op}\\b`);
    if (rx.test(query)) return op;
  }
  return 'unknown';
}

function buildPlaygroundHtml(): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <title>RentFlow — GraphQL API Gateway Playground</title>
  <style>${CSS_TEXT}
    .gql-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 16px; }
    .gql-grid > div { min-width: 0; }
    .code-box { width: 100%; font-family: Consolas, monospace; font-size: 13px; padding: 12px; border: 1px solid var(--border); border-radius: 4px; background: #fff; color: #18181b; white-space: pre-wrap; word-break: break-word; }
    .sdl-preview { font-family: Consolas, monospace; font-size: 12px; background: #f4f4f5; padding: 12px; border: 1px solid var(--border-light); border-radius: 4px; max-height: 220px; overflow: auto; white-space: pre; }
  </style>
</head>
<body>
  <header class="navbar">
    <div class="brand">RentFlow — GraphQL API Gateway</div>
    <nav class="nav-tabs">
      <button onclick="location.href='/'">Веб-портал</button>
      <button class="active">GraphQL Playground (/graphql)</button>
    </nav>
    <div class="auth-controls"><span class="user-badge">Schema: SDL v1.0 • MongoDB + MVC</span></div>
  </header>
  <main class="container">
    <div class="page-header">
      <h1>Консоль GraphQL API Gateway</h1>
      <span class="page-subtitle">Endpoint: POST /graphql (Auth :4001 | Property :4002 | Booking :4003)</span>
    </div>
    <div class="gql-grid">
      <div>
        <div class="form-field">
          <label>GraphQL Query / Mutation</label>
          <textarea id="gql-query" class="code-box" rows="10">query GetProperties($filter: PropertyFilterInput) {
  properties(filter: $filter) {
    id
    title
    propertyType
    city
    pricePerMonth
    areaSqm
    rooms
  }
}</textarea>
        </div>
        <div class="form-field">
          <label>Variables (JSON)</label>
          <textarea id="gql-vars" class="code-box" rows="4">{
  "filter": { "city": "Москва", "maxPrice": 170000 }
}</textarea>
        </div>
        <button class="btn-primary" onclick="runGraphQL()">Выполнить GraphQL-запрос</button>
      </div>
      <div>
        <div class="form-field">
          <label>Ответ API Gateway (JSON)</label>
          <pre id="gql-out" class="code-box" style="min-height:295px;margin:0;overflow:auto;">Нажмите «Выполнить GraphQL-запрос»...</pre>
        </div>
      </div>
    </div>
    <div style="margin-top:20px;">
      <label style="font-size:12px;color:#52525b;font-weight:600;">Спецификация GraphQL Schema Language (schema/schema.graphql)</label>
      <div class="sdl-preview">${SDL_TEXT.replaceAll('<', '&lt;')}</div>
    </div>
  </main>
<script>
async function runGraphQL() {
  const query = document.getElementById('gql-query').value;
  const variables = JSON.parse(document.getElementById('gql-vars').value || '{}');
  const res = await fetch('/graphql', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ query, variables })
  });
  const data = await res.json();
  document.getElementById('gql-out').textContent = JSON.stringify(data, null, 2);
}
runGraphQL();
</script>
</body>
</html>`;
}

function buildWebPortalHtml(): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <title>RentFlow — Система управления арендой недвижимости</title>
  <style>${CSS_TEXT}</style>
</head>
<body>
  <header class="navbar">
    <div class="brand">RentFlow</div>
    <nav class="nav-tabs">
      <button id="tab-catalog" class="active" onclick="switchTab('catalog')">Каталог объектов</button>
      <button id="tab-bookings" onclick="switchTab('bookings')">Бронирования и договоры</button>
      <button id="tab-landlord" onclick="switchTab('landlord')">Кабинет арендодателя</button>
      <button onclick="location.href='/graphql'">GraphQL API</button>
    </nav>
    <div class="auth-controls" id="auth-controls">
      <button class="btn-outline" onclick="demoLogin('TENANT')">Арендатор</button>
      <button class="btn-primary" onclick="demoLogin('LANDLORD')">Арендодатель</button>
    </div>
  </header>

  <div id="notice" class="notice" style="display:none;"></div>

  <main class="container">
    <section id="view-catalog">
      <div class="page-header">
        <h1>Каталог доступной недвижимости</h1>
        <span class="page-subtitle" id="catalog-count">Загрузка через GraphQL...</span>
      </div>
      <div class="filters">
        <input id="f-city" placeholder="Город (например, Москва)" />
        <select id="f-type">
          <option value="">Любой тип</option>
          <option value="APARTMENT">Квартира</option>
          <option value="STUDIO">Студия</option>
          <option value="HOUSE">Загородный дом</option>
        </select>
        <input id="f-price" type="number" placeholder="Макс. цена, ₽/мес" />
        <button class="btn-primary" onclick="loadProperties()">Применить фильтр</button>
      </div>
      <div class="grid" id="properties-grid"></div>
    </section>

    <section id="view-bookings" style="display:none;">
      <div class="page-header">
        <h1>Бронирования, договоры и платежи</h1>
        <span class="page-subtitle">Личный кабинет арендатора (MongoDB booking_db)</span>
      </div>
      <table class="data-table">
        <thead>
          <tr><th>ID заявки</th><th>Объект</th><th>Период аренды</th><th>Сумма</th><th>Статус</th><th>Договор и оплата</th></tr>
        </thead>
        <tbody id="bookings-body"></tbody>
      </table>
    </section>

    <section id="view-landlord" style="display:none;">
      <div class="page-header">
        <h1>Управление объектами и входящими заявками</h1>
        <button class="btn-primary" onclick="openAddPropModal()">+ Добавить объект</button>
      </div>
      <table class="data-table">
        <thead>
          <tr><th>ID заявки</th><th>Объект</th><th>Период</th><th>Итого</th><th>Статус</th><th>Действия</th></tr>
        </thead>
        <tbody id="landlord-body"></tbody>
      </table>
    </section>
  </main>

  <div id="booking-modal" class="modal-backdrop" style="display:none;">
    <div class="modal">
      <h2 id="bm-title">Оформление бронирования</h2>
      <div class="form-row">
        <div class="form-field"><label>Дата заезда</label><input id="bm-start" type="date" value="2026-12-10" /></div>
        <div class="form-field"><label>Дата выезда</label><input id="bm-end" type="date" value="2027-03-10" /></div>
      </div>
      <div class="form-field"><label>Комментарий для арендодателя</label><textarea id="bm-comment" rows="2">Долгосрочная аренда, без животных</textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
        <button class="btn-outline" onclick="closeBookingModal()">Отмена</button>
        <button class="btn-primary" onclick="submitBooking()">Отправить заявку</button>
      </div>
    </div>
  </div>

<script>
const TYPE_MAP = { APARTMENT: 'Квартира', STUDIO: 'Студия', HOUSE: 'Загородный дом', COMMERCIAL: 'Коммерческая' };
const STATUS_MAP = { PENDING: 'На рассмотрении', CONFIRMED: 'Подтверждено', REJECTED: 'Отклонено', CANCELLED: 'Отменено', COMPLETED: 'Завершено' };
let currentUser = null, token = null, selectedProp = null, allProps = [];

function showNotice(msg) { const el = document.getElementById('notice'); el.textContent = msg; el.style.display = 'block'; }

async function gql(query, variables = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch('/graphql', { method: 'POST', headers, body: JSON.stringify({ query, variables }) });
  const json = await res.json();
  if (json.errors && json.errors.length) throw new Error(json.errors[0].message);
  return json.data;
}

function switchTab(tab) {
  ['catalog', 'bookings', 'landlord'].forEach(t => {
    document.getElementById('view-' + t).style.display = t === tab ? 'block' : 'none';
    document.getElementById('tab-' + t).className = t === tab ? 'active' : '';
  });
  if (tab === 'catalog') loadProperties(); else loadBookings();
}

async function demoLogin(role) {
  const email = role === 'TENANT' ? 'tenant@rentflow.ru' : 'landlord@rentflow.ru';
  let payload;
  try {
    const d = await gql('mutation Login($input: LoginInput!) { login(input: $input) { accessToken user { id email fullName role } } }', { input: { email, password: 'DemoPassword123' } });
    payload = d.login;
  } catch {
    const d = await gql('mutation Register($input: RegisterInput!) { register(input: $input) { accessToken user { id email fullName role } } }', {
      input: { email, password: 'DemoPassword123', fullName: role === 'TENANT' ? 'Родионов Максим Николаевич' : 'Иванов Сергей Петрович', role }
    });
    payload = d.register;
  }
  currentUser = payload.user; token = payload.accessToken;
  document.getElementById('auth-controls').innerHTML = '<span class="user-badge">' + currentUser.fullName + ' (' + (currentUser.role === 'TENANT' ? 'Арендатор' : 'Арендодатель') + ')</span>';
  showNotice('GraphQL-авторизация выполнена (JWT HS256): ' + currentUser.fullName);
}

async function loadProperties() {
  const filter = {};
  if (document.getElementById('f-city').value) filter.city = document.getElementById('f-city').value;
  if (document.getElementById('f-type').value) filter.propertyType = document.getElementById('f-type').value;
  if (document.getElementById('f-price').value) filter.maxPrice = Number(document.getElementById('f-price').value);
  const d = await gql('query Properties($filter: PropertyFilterInput) { properties(filter: $filter) { id landlordId title description propertyType city address areaSqm rooms pricePerMonth depositAmount } }', { filter });
  allProps = d.properties;
  document.getElementById('catalog-count').textContent = 'Найдено объектов (GraphQL / MongoDB): ' + allProps.length;
  document.getElementById('properties-grid').innerHTML = allProps.map(item =>
    '<article class="card"><div class="card-header"><span class="chip">' + (TYPE_MAP[item.propertyType] || item.propertyType) + '</span><span class="price">' + item.pricePerMonth.toLocaleString('ru-RU') + ' ₽/мес</span></div>' +
    '<h3>' + item.title + '</h3><p class="address">' + item.city + ', ' + item.address + '</p>' +
    '<p class="meta">' + item.rooms + ' комн. • ' + item.areaSqm + ' м² • Залог ' + item.depositAmount.toLocaleString('ru-RU') + ' ₽</p>' +
    '<p class="desc">' + item.description + '</p>' +
    '<button class="btn-primary full" onclick="openBookingModal(\\'' + item.id + '\\')">Забронировать</button></article>'
  ).join('');
}

function openBookingModal(propId) {
  selectedProp = allProps.find(x => x.id === propId);
  document.getElementById('bm-title').textContent = 'Бронирование: ' + selectedProp.title;
  document.getElementById('booking-modal').style.display = 'flex';
}
function closeBookingModal() { document.getElementById('booking-modal').style.display = 'none'; }

async function submitBooking() {
  try {
    const d = await gql('mutation CreateBooking($input: CreateBookingInput!) { createBooking(input: $input) { id totalAmount status } }', {
      input: {
        propertyId: selectedProp.id, tenantId: currentUser ? currentUser.id : 'tenant-01',
        landlordId: selectedProp.landlordId, startDate: document.getElementById('bm-start').value,
        endDate: document.getElementById('bm-end').value, monthlyPrice: selectedProp.pricePerMonth,
        comment: document.getElementById('bm-comment').value
      }
    });
    closeBookingModal();
    showNotice('Заявка ' + d.createBooking.id.slice(0, 8) + ' создана через GraphQL. Итого: ' + d.createBooking.totalAmount.toLocaleString('ru-RU') + ' ₽');
  } catch (e) { closeBookingModal(); showNotice('Ошибка: ' + e.message); }
}

async function loadBookings() {
  const d = await gql('query Bookings { bookings { id propertyId startDate endDate totalAmount status contract { contractNumber payments { id status amount } } } }');
  const list = d.bookings;
  document.getElementById('bookings-body').innerHTML = list.map(b => {
    let ch = '—';
    if (b.contract) {
      const p = b.contract.payments[0];
      ch = 'Договор № ' + b.contract.contractNumber + (p && p.status !== 'PAID' ? ' <button class="btn-outline" style="margin-left:8px;padding:4px 8px;" onclick="payInvoice(\\'' + p.id + '\\')">Оплатить</button>' : ' (Оплачено)');
    }
    return '<tr><td>#' + b.id.slice(0, 6) + '</td><td>' + b.propertyId + '</td><td>' + b.startDate + ' — ' + b.endDate + '</td><td>' + b.totalAmount.toLocaleString('ru-RU') + ' ₽</td><td><span class="status-label">' + (STATUS_MAP[b.status] || b.status) + '</span></td><td>' + ch + '</td></tr>';
  }).join('') || '<tr><td colspan="6" style="text-align:center;color:#71717a;">Заявок пока нет</td></tr>';

  document.getElementById('landlord-body').innerHTML = list.map(b =>
    '<tr><td>#' + b.id.slice(0, 6) + '</td><td>' + b.propertyId + '</td><td>' + b.startDate + ' — ' + b.endDate + '</td><td>' + b.totalAmount.toLocaleString('ru-RU') + ' ₽</td><td><span class="status-label">' + (STATUS_MAP[b.status] || b.status) + '</span></td><td class="actions">' +
    (b.status === 'PENDING' ? '<button class="btn-primary" onclick="setStatus(\\'' + b.id + '\\',\\'CONFIRMED\\')">Подтвердить</button><button class="btn-outline" onclick="setStatus(\\'' + b.id + '\\',\\'REJECTED\\')">Отклонить</button>' : (b.contract ? 'Договор ' + b.contract.contractNumber : '—')) + '</td></tr>'
  ).join('') || '<tr><td colspan="6" style="text-align:center;color:#71717a;">Входящих заявок нет</td></tr>';
}

async function setStatus(bookingId, status) {
  await gql('mutation UpdateStatus($bookingId: ID!, $status: BookingStatus!) { updateBookingStatus(bookingId: $bookingId, status: $status) { id status } }', { bookingId, status });
  showNotice('Статус заявки обновлён: ' + STATUS_MAP[status]);
  loadBookings();
}

async function payInvoice(paymentId) {
  await gql('mutation Pay($paymentId: ID!) { payInvoice(paymentId: $paymentId) { id status } }', { paymentId });
  showNotice('Платёж ' + paymentId + ' успешно проведён');
  loadBookings();
}
function openAddPropModal() { showNotice('Добавление объекта доступно через GraphQL mutation createProperty (/graphql)'); }
loadProperties();
</script>
</body>
</html>`;
}

export function startApiGateway(cfg: GatewayConfig): Promise<http.Server> {
  const rateCounter = new Map<string, { ts: number; count: number }>();

  const server = http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress ?? '127.0.0.1';
    const now = Date.now();
    const bucket = rateCounter.get(ip);
    if (!bucket || now - bucket.ts > 1000) {
      rateCounter.set(ip, { ts: now, count: 1 });
    } else if (++bucket.count > 40) {
      res.statusCode = 429;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ errors: [{ message: 'RATE_LIMIT_EXCEEDED' }] }));
      return;
    }

    if (req.method === 'GET' && req.url === '/health') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ status: 'ok', service: 'api-gateway', protocol: 'GraphQL' }));
      return;
    }
    if (req.method === 'GET' && req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(buildWebPortalHtml());
      return;
    }
    if (req.method === 'GET' && req.url === '/graphql') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(buildPlaygroundHtml());
      return;
    }

    if (req.method === 'POST' && req.url === '/graphql') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const { query = '', variables = {} } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const op = detectOperationName(query);
        console.log(`[api-gateway] POST /graphql -> op=${op} vars=${JSON.stringify(variables)}`);

        let data: Record<string, unknown>;
        switch (op) {
          case 'health':
            data = { health: 'RentFlow GraphQL Gateway OK' };
            break;
          case 'register':
            data = { register: await callService(`${cfg.authUrl}/internal/register`, 'POST', variables.input) };
            break;
          case 'login':
            data = { login: await callService(`${cfg.authUrl}/internal/login`, 'POST', variables.input) };
            break;
          case 'me':
            data = { me: await callService(`${cfg.authUrl}/internal/me`, 'GET', undefined, req.headers.authorization) };
            break;
          case 'properties':
            data = { properties: await callService(`${cfg.propertyUrl}/internal/properties/query`, 'POST', { filter: variables.filter }) };
            break;
          case 'property':
            data = { property: await callService(`${cfg.propertyUrl}/internal/properties/get`, 'POST', { id: variables.id }) };
            break;
          case 'createProperty':
            data = { createProperty: await callService(`${cfg.propertyUrl}/internal/properties/create`, 'POST', variables.input) };
            break;
          case 'createBooking':
            data = { createBooking: await callService(`${cfg.bookingUrl}/internal/bookings/create`, 'POST', variables.input) };
            break;
          case 'bookings':
            data = { bookings: await callService(`${cfg.bookingUrl}/internal/bookings/query`, 'POST', variables) };
            break;
          case 'updateBookingStatus':
            data = { updateBookingStatus: await callService(`${cfg.bookingUrl}/internal/bookings/status`, 'POST', variables) };
            break;
          case 'payInvoice':
            data = { payInvoice: await callService(`${cfg.bookingUrl}/internal/payments/pay`, 'POST', variables) };
            break;
          default:
            throw new Error(`UNKNOWN_GRAPHQL_OPERATION: ${op}`);
        }
        res.end(JSON.stringify({ data }));
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Internal GraphQL error';
        console.error(`[api-gateway] GraphQL error: ${message}`);
        res.end(JSON.stringify({ data: null, errors: [{ message }] }));
      }
      return;
    }

    res.statusCode = 404;
    res.end('Not Found');
  });

  return new Promise((resolve) => {
    server.listen(cfg.port, '127.0.0.1', () => {
      console.log(`[api-gateway] GraphQL API Gateway listening on http://127.0.0.1:${cfg.port} (Playground: /graphql)`);
      resolve(server);
    });
  });
}
