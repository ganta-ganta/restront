#!/usr/bin/env node
/*
 * Same-WiFi (LAN) server for Restaurant POS — no npm dependencies.
 * Run on the restaurant PC/tablet:  node server.js
 * Customers on the same WiFi order without a password.
 * Admin/POS requires login (default admin / admin — CHANGE IT):
 *   ADMIN_PASSWORD=your-strong-password node server.js
 * Orders + history persist in data.json next to this file (gitignored).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data.json');

const DEFAULTS = {
  name: 'My Restaurant',
  address: '123 Main Street, City, State',
  contact: 'Phone: +91 1234567890 | Email: info@myrestaurant.com',
  menuItems: [
    { id: 'item1', name: 'Margherita Pizza', price: 8.99, category: 'Main Course' },
    { id: 'item2', name: 'Pepperoni Pizza', price: 10.99, category: 'Main Course' },
    { id: 'item3', name: 'Caesar Salad', price: 6.99, category: 'Appetizers' },
    { id: 'item4', name: 'Garlic Bread', price: 4.99, category: 'Appetizers' },
    { id: 'item5', name: 'Chocolate Cake', price: 5.99, category: 'Desserts' },
    { id: 'item6', name: 'Ice Cream', price: 3.99, category: 'Desserts' },
    { id: 'item7', name: 'Coca Cola', price: 2.49, category: 'Beverages' },
    { id: 'item8', name: 'Orange Juice', price: 3.49, category: 'Beverages' }
  ],
  categories: ['Main Course', 'Appetizers', 'Desserts', 'Beverages'],
  tables: [1, 2, 3, 4, 5].map(n => ({ number: n, capacity: 4, status: 'available' })),
  settings: { currencySymbol: '₹', taxes: [
    { name: 'CGST', percentage: 2.5 }, { name: 'SGST', percentage: 2.5 },
    { name: 'Service Charge', percentage: 5 } ] },
  orders: []
};

function loadData() {
  try {
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (d && Array.isArray(d.menuItems) && Array.isArray(d.orders)) return Object.assign({}, DEFAULTS, d);
  } catch (e) { /* first run */ }
  return JSON.parse(JSON.stringify(DEFAULTS));
}
let data = loadData();
let saveTimer = null;
function saveData() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DATA_FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(data, null, 2), err => {
      if (!err) fs.rename(tmp, DATA_FILE, () => {});
    });
  }, 50);
}
saveData();

const sessions = new Map(); // token -> expiry ms
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function isAdmin(req) {
  const t = parseCookies(req).restront_admin;
  return !!(t && sessions.get(t) > Date.now());
}
function sendJson(res, code, obj, headers) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8' };

function loginPage(error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Admin login — Restaurant POS</title>
<style>body{font-family:system-ui,sans-serif;background:#fff7ed;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
.card{background:#fff;border:1px solid #fed7aa;border-radius:16px;padding:28px;width:min(92vw,360px);box-shadow:0 4px 20px rgba(0,0,0,.08)}
h1{margin:0 0 4px;font-size:1.3rem}.muted{color:#6b7280;font-size:.9rem}.err{color:#b91c1c}
label{font-weight:600;display:block;margin:14px 0 4px}input{width:100%;box-sizing:border-box;padding:11px;border:1px solid #d1d5db;border-radius:10px;font-size:1rem}
button{width:100%;margin-top:18px;background:#f97316;color:#fff;border:0;border-radius:12px;padding:13px;font-size:1rem;font-weight:700;cursor:pointer}</style></head>
<body><form class="card" id="f"><h1>🔒 Admin login</h1><p class="muted">POS / admin only. Customers ordering from a table do not need a password.</p>
${error ? '<p class="err">' + error + '</p>' : ''}
<label for="u">Username</label><input id="u" value="admin" autocomplete="username" required>
<label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required autofocus>
<button>Login</button><p class="muted" id="msg"></p></form>
<script>document.getElementById('f').addEventListener('submit',async function(e){e.preventDefault();
var r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({username:document.getElementById('u').value,password:document.getElementById('p').value})});
if(r.ok){location.href='/';}else{document.getElementById('msg').textContent='Wrong username or password.';}});</script>
</body></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  try {
    // ---------- Public customer APIs (no password, ordering only) ----------
    if (p === '/api/menu' && req.method === 'GET') {
      return sendJson(res, 200, { name: data.name, menuItems: data.menuItems,
        categories: data.categories, tables: data.tables.map(t => ({ number: t.number, capacity: t.capacity })),
        settings: data.settings, serverMode: true });
    }
    if (p === '/api/orders' && req.method === 'POST') {
      const body = await readBody(req);
      const tableNumber = parseInt(body.tableNumber, 10);
      if (!tableNumber || tableNumber < 1) return sendJson(res, 400, { error: 'Valid table number required' });
      if (!Array.isArray(body.items) || !body.items.length) return sendJson(res, 400, { error: 'No items' });
      const items = [];
      for (const it of body.items) {
        const menuItem = data.menuItems.find(m => m.id === it.id);
        const qty = Math.min(99, Math.max(1, parseInt(it.quantity, 10) || 0));
        if (!menuItem || !qty) return sendJson(res, 400, { error: 'Unknown menu item: ' + it.id });
        items.push({ id: menuItem.id, name: menuItem.name, price: menuItem.price, quantity: qty });
      }
      const order = {
        id: 'ORD-' + Date.now().toString().slice(-6) + crypto.randomBytes(2).toString('hex').toUpperCase(),
        items, customerName: String(body.customerName || ('Table ' + tableNumber + ' customer')).slice(0, 80),
        customerPhone: String(body.customerPhone || '').slice(0, 30),
        orderType: 'dine-in', tableNumber, date: new Date().toISOString(),
        status: 'pending', kitchenStatus: 'pending', source: 'customer-table',
        notes: String(body.notes || '').slice(0, 500)
      };
      data.orders.push(order);
      let tbl = data.tables.find(t => t.number === tableNumber);
      if (!tbl) { tbl = { number: tableNumber, capacity: 4, status: 'available' }; data.tables.push(tbl); }
      tbl.status = 'occupied'; tbl.currentOrderId = order.id; tbl.orderId = order.id;
      saveData();
      return sendJson(res, 201, { ok: true, order });
    }
    const statusMatch = p.match(/^\/api\/orders\/([\w-]+)\/status$/);
    if (statusMatch && req.method === 'GET') {
      const order = data.orders.find(o => o.id === statusMatch[1]);
      if (!order) return sendJson(res, 404, { error: 'Order not found' });
      return sendJson(res, 200, { id: order.id, status: order.status,
        kitchenStatus: order.kitchenStatus, tableNumber: order.tableNumber });
    }

    // ---------- Admin auth ----------
    if (p === '/api/admin/login' && req.method === 'POST') {
      const body = await readBody(req);
      const okUser = String(body.username || '') === ADMIN_USER;
      const okPass = crypto.timingSafeEqual(
        crypto.createHash('sha256').update(String(body.password || '')).digest(),
        crypto.createHash('sha256').update(ADMIN_PASSWORD).digest());
      if (!okUser || !okPass) return sendJson(res, 401, { error: 'Wrong username or password' });
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, Date.now() + 12 * 60 * 60 * 1000);
      return sendJson(res, 200, { ok: true }, {
        'Set-Cookie': 'restront_admin=' + token + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200' });
    }
    if (p === '/api/admin/logout' && req.method === 'POST') {
      sessions.delete(parseCookies(req).restront_admin);
      return sendJson(res, 200, { ok: true }, {
        'Set-Cookie': 'restront_admin=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    }
    if (p === '/api/admin/session' && req.method === 'GET') {
      return sendJson(res, 200, { admin: isAdmin(req), serverMode: true });
    }

    // ---------- Admin-only APIs ----------
    if (p.startsWith('/api/admin/')) {
      if (!isAdmin(req)) return sendJson(res, 401, { error: 'Admin login required' });
      if (p === '/api/admin/orders' && req.method === 'GET') {
        return sendJson(res, 200, { orders: data.orders }); // full order history / memory
      }
      if (p === '/api/admin/data' && req.method === 'GET') return sendJson(res, 200, data);
      if (p === '/api/admin/data' && (req.method === 'PUT' || req.method === 'POST')) {
        const body = await readBody(req);
        if (!body || !Array.isArray(body.menuItems) || !Array.isArray(body.orders)) {
          return sendJson(res, 400, { error: 'Invalid restaurant data' });
        }
        // Merge orders by id so a customer order that just arrived is never lost
        // when the POS pushes its (slightly older) copy.
        const byId = new Map(body.orders.map(o => [o.id, o]));
        for (const o of data.orders) if (!byId.has(o.id)) byId.set(o.id, o);
        data = Object.assign({}, data, body, { orders: [...byId.values()] });
        saveData();
        return sendJson(res, 200, { ok: true, orders: data.orders.length });
      }
      const orderMatch = p.match(/^\/api\/admin\/orders\/([\w-]+)$/);
      if (orderMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
        const body = await readBody(req);
        const order = data.orders.find(o => o.id === orderMatch[1]);
        if (!order) return sendJson(res, 404, { error: 'Order not found' });
        if (body.status) order.status = String(body.status);
        if (body.kitchenStatus) order.kitchenStatus = String(body.kitchenStatus);
        saveData();
        return sendJson(res, 200, { ok: true, order });
      }
      return sendJson(res, 404, { error: 'Not found' });
    }
    if (p.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found' });

    // ---------- Static files ----------
    let file = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
    if (file === 'data.json' || file === 'server.js' || file.startsWith('.git')) {
      res.writeHead(404); return res.end('Not found');
    }
    const full = path.normalize(path.join(ROOT, file));
    if (!full.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
    // Admin pages need login on LAN; customer ordering page is open.
    const isCustomerPage = file === 'order.html';
    if (file.endsWith('.html') && !isCustomerPage && !isAdmin(req)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(loginPage());
    }
    fs.readFile(full, (err, content) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
        'Cache-Control': 'no-store' });
      res.end(content);
    });
  } catch (e) {
    sendJson(res, 400, { error: String(e && e.message || e) });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Restaurant POS same-WiFi server running.');
  console.log('  Admin POS : http://localhost:' + PORT + '/   (login ' + ADMIN_USER + ' / ' +
    (ADMIN_PASSWORD === 'admin' ? 'admin  <-- CHANGE IT: ADMIN_PASSWORD=... node server.js' : '********') + ')');
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log('  Same WiFi : http://' + net.address + ':' + PORT + '/');
        console.log('  Customer  : http://' + net.address + ':' + PORT + '/order.html?table=1');
        console.log('  Table QRs : http://' + net.address + ':' + PORT + '/order.html?staff=1');
      }
    }
  }
  console.log('Orders/history saved in data.json (memory survives restarts).');
});
