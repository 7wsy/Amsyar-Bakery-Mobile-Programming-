# Amsyar Bakery

An interactive web application for **Amsyar Bakery** supporting browsing and selecting orders, managing a shopping basket, completing payments, and viewing/tracking order history with digital receipts.

## Features

1. **Select Order (`Menu`)**
   - Browse 7 artisan bakery items across **Cakes**, **Pastries**, **Breads**, and **Gift Boxes**, each with bespoke studio photography.
   - Filter by category, search by keyword/tag, and sort by featured, price, or name.
   - Open any item to choose sizes/boxes, add special baking notes, adjust quantity, or quick-add straight to the basket.

2. **Buy Order (`Cart Drawer` & `Checkout`)**
   - Slide-over basket drawer with quantity controls, item removal, and free-delivery threshold tracking.
   - Switch between **Store Pickup (Free)** and **Delivery (RM 8.00, free over RM 80.00)**.
   - Promo codes supported:
     - `AMSYAR10` — 10% off your order
     - `FRESH15` — 15% off orders RM 60+
     - `SAVE8` — RM 8.00 off orders RM 40+

3. **Payment (`Checkout & Payment`)**
   - Four simulated payment methods:
     - **Credit / Debit Card** with live card preview, formatting, brand detection, and validation
     - **DuitNow QR / E-Wallet** with QR code display and live payable total
     - **FPX Online Banking** with Malaysian bank selector
     - **Pay at Counter / Cash on Delivery**
   - Instant payment confirmation modal with generated order ID (`AMB-XXXX`).

4. **View Orders (`My Orders`)**
   - Persisted order history in browser `localStorage` (pre-seeded with 2 sample orders).
   - Live order stats, status filters (`All Orders`, `In Progress`, `Completed`, `Cancelled`), and search.
   - Full receipt modal with baking status timeline, **Print Receipt**, **Advance Status**, **Cancel Order**, and one-click **Reorder**.

## How to Run

Open [index.html](index.html) directly in any modern web browser (Chrome, Edge, Firefox, or Safari). No installation, build step, or server required.
