# Restaurant POS

A responsive restaurant point-of-sale and billing web app for day-to-day operations.

**Live site:** https://ganta-ganta.github.io/restront/

## Features

- Dashboard with today's orders, revenue, active tables and pending orders
- Table management and occupied-table tracking
- New orders and tablet order booking
- **Customer table ordering:** customers scan a table QR code, browse the menu, add items/quantities/notes and place an order for their table
- Kitchen view for preparing and completing orders
- Menu and category management
- Reports and order history
- Printable receipts
- Restaurant, currency and tax settings
- Data export/import and optional Firebase authentication/sync

## Customer table ordering

- Customer link example: https://ganta-ganta.github.io/restront/order.html?table=1
- Staff QR codes (one per table, print and place on tables): https://ganta-ganta.github.io/restront/order.html?staff=1
- Customer orders are saved into the same order store as the POS with status `pending`, source `customer-table`, the table number and kitchen notes, and the table is marked occupied. Staff see them in **Dashboard** (pending/recent) and **Kitchen** (Mark Ready / Complete) — refresh the POS to pick up new orders.
- Note: on the GitHub Pages link (static demo) data is stored in the browser (`localStorage`), so orders placed on a customer's own phone appear on that device only. For real multi-device use in the restaurant, use **same-WiFi mode** below (or configure Firebase).

## Same-WiFi mode (real restaurant use: shared orders + history)

GitHub Pages cannot sync between phones. Run the included dependency-free Node.js server on the restaurant PC/tablet instead — customers on the same WiFi order with no password, admin POS is password-protected, and all orders/history are stored in `data.json` on that PC (memory survives restarts; back this file up).

1. Install Node.js on the restaurant PC, download/clone this repo, then run:

   ```bash
   node server.js
   ```

2. The server prints the LAN addresses. Example (your PC IP will differ):

   - Admin POS: `http://192.168.1.10:3000/` — login username **`admin`**, password **`admin`**
   - Customer Table 1: `http://192.168.1.10:3000/order.html?table=1`
   - Print table QR codes: `http://192.168.1.10:3000/order.html?staff=1` (open this on the restaurant PC after admin login, so QR codes contain the PC's LAN IP)

3. Customers join the restaurant WiFi, scan their table QR, and order — no password, table number fixed from the QR. Orders appear in the admin POS Dashboard / Kitchen / Order History within a few seconds, and stay in history in `data.json`.

4. **Change the admin password** (default `admin`/`admin` is only for first setup):

   ```bash
   ADMIN_PASSWORD=your-strong-password node server.js
   # optional: ADMIN_USER=owner PORT=3000
   ```

   On Windows PowerShell: `$env:ADMIN_PASSWORD="your-strong-password"; node server.js`

Security notes: customer APIs expose only the menu, placing an order, and that order's status. Admin pages and order history require the admin session cookie. Keep the server on the restaurant LAN only — do not port-forward it to the internet. If phones cannot connect, allow Node.js through the PC firewall and make sure the PC IP does not change (reserve it in the router, or reprint QR codes if it does).

## Run locally (static demo)

Open `index.html` in a browser, or serve the folder with any static file server. The static/GitHub Pages POS shows a demo admin gate (`admin` / `admin`, client-side only — not real security) and keeps data in that browser.

## Configuration

Update the restaurant name, address, contact details, currency and taxes in **Settings** before using receipts. The values currently in the app are editable placeholders.

Firebase is optional and is not configured by default. Add your own Firebase configuration in **Firebase Login** if you want authentication and cloud sync. Never commit private service-account credentials or other secrets to this repository.

## Project status

Portfolio/demo project. Review security rules, backups, tax settings and payment workflows before using it for a live business.
