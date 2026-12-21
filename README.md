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
- Note: without Firebase configured, data is stored in the browser (`localStorage`), so orders placed on a customer's own phone appear on that device only. Configure Firebase sync for real multi-device use.

## Run locally

This is a static site. Open `index.html` in a browser, or serve the folder with any static file server.

## Configuration

Update the restaurant name, address, contact details, currency and taxes in **Settings** before using receipts. The values currently in the app are editable placeholders.

Firebase is optional and is not configured by default. Add your own Firebase configuration in **Firebase Login** if you want authentication and cloud sync. Never commit private service-account credentials or other secrets to this repository.

## Project status

Portfolio/demo project. Review security rules, backups, tax settings and payment workflows before using it for a live business.
