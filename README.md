# VeloCart — Responsive Shopping Cart Application (React + Express)

A modern, full-screen, responsive shopping cart application built from scratch using **React (Vite)** for the frontend and **Node.js + Express** for the backend, following a strict three-layer architecture with JSON file persistence.

---

## 1. Project Overview

**VeloCart** enables users to browse products, inspect item details, search the catalog in real time, and manage a persistent shopping cart with live subtotal, discount savings, and final total calculations.

- **Strict Frontend-Backend Separation**: React communicates **exclusively** with the Express backend. React never contacts DummyJSON directly.
- **Persistent Server Cart**: Cart state is stored in `server/data/cart.json` using Node's `fs/promises` module so items survive Express server restarts.
- **Responsive Full-Screen Layout**: Desktop displays a full-width product grid paired with a sticky right-hand Cart sidebar; tablet and mobile adapt seamlessly with a slide-over cart drawer and zero horizontal overflow.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, Modern CSS (Flexbox & CSS Grid) |
| **Backend** | Node.js, Express 5, CORS, `dotenv`, Native `fetch`, `fs/promises` |
| **Product Data Source** | [DummyJSON Products API](https://dummyjson.com/products) (accessed only by Express) |
| **Persistence** | Local JSON file (`server/data/cart.json`) |

---

## 3. Architecture Explanation

```text
+-------------------+         REST API (JSON)         +--------------------+        HTTPS (fetch)        +-------------------------+
|   React Client    |  ---------------------------->  |   Express Server   |  ------------------------->  |    DummyJSON API        |
|  (Vite :5173)     |  <----------------------------  |   (Node :5000)     |  <-------------------------  | dummyjson.com/products  |
+-------------------+                                 +--------------------+                              +-------------------------+
                                                                |
                                                                | fs/promises (atomic write)
                                                                v
                                                      +--------------------+
                                                      | server/data/       |
                                                      |   cart.json        |
                                                      +--------------------+
```

1. **Client Layer (`client/src/api.js`)**: Encapsulates every HTTP call to Express (`/products`, `/products/:id`, `/products/search`, `/cart`, `/cart/:id`, `/cart/summary`). UI components remain decoupled from network logic.
2. **Backend Layer (`server/server.js`)**: Validates all incoming parameters and payloads, proxies product reads/searches to DummyJSON with caching and error handling, computes authoritative cart summaries, and persists cart mutations to `server/data/cart.json`.
3. **External Catalog Layer (`https://dummyjson.com/products`)**: Supplies product metadata, images, pricing, ratings, stock, and discount percentages exclusively to Express.

---

## 4. Folder Structure

```text
.
├── server/
│   ├── data/
│   │   └── cart.json          # Persistent cart storage
│   ├── .env.example           # Backend environment template
│   ├── package.json
│   └── server.js              # Express REST API & error middleware
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx     # Brand, live search, mobile nav, cart badge
│   │   │   ├── ProductCard.jsx# Product tile with image, rating, discount, CTA
│   │   │   ├── CartItem.jsx   # Quantity stepper & remove controls
│   │   │   └── Cart.jsx       # Cart list, empty state, summary & demo checkout
│   │   ├── App.jsx            # State coordination, hooks & quick-view modal
│   │   ├── api.js             # Express-only API service module
│   │   ├── main.jsx           # React entry point
│   │   └── styles.css         # Full-screen responsive styling
│   ├── .env.example           # Frontend environment template
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── screenshots/
│   ├── 01-home-page.png
│   ├── 02-product-listing.png
│   ├── 03-search-results.png
│   ├── 04-product-details-modal.png
│   ├── 05-shopping-cart.png
│   ├── 06-mobile-view.png
│   └── 07-mobile-cart-drawer.png
└── README.md
└── README.md
```

---

## 5. Installation Instructions

### Prerequisites
- **Node.js** v18+ (v20/v24 recommended for native `fetch`)
- **npm** v9+

### Clone / Open the Project
```bash
cd FSD_MT2_1324
```

### Backend Setup
```bash
cd server
cp .env.example .env
npm install
npm start
```
The Express server starts on `http://localhost:5000` (use `npm run dev` for watch mode).

### Frontend Setup
Open a second terminal:
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 6. Environment Variables

### Backend (`server/.env`)
| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Port for the Express API server |
| `DUMMYJSON_BASE_URL` | `https://dummyjson.com/products` | Upstream product data source |
| `CORS_ORIGIN` | `*` | Allowed CORS origin(s), comma-separated |
| `UPSTREAM_TIMEOUT_MS` | `8000` | Timeout (ms) for DummyJSON requests |

### Frontend (`client/.env`)
| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `""` (Vite proxy) | Base URL of the Express backend (empty in dev uses Vite proxy to `http://127.0.0.1:5000`) |

---

## 7. API Documentation

### Product Endpoints

| Method | Endpoint | Description | Success Status |
|---|---|---|---|
| `GET` | `/products` | Fetch product catalog (`?limit=80&skip=0`) | `200 OK` |
| `GET` | `/products/:id` | Fetch single product by numeric ID | `200 OK` |
| `GET` | `/products/search?q=phone` | Search products via DummyJSON | `200 OK` |

### Shopping Cart Endpoints

| Method | Endpoint | Request Body | Description | Success Status |
|---|---|---|---|---|
| `POST` | `/cart` | `{ "productId": 1, "quantity": 2 }` | Add product (increments quantity if already present) | `201 Created` |
| `GET` | `/cart` | — | Return all persisted cart items and summary | `200 OK` |
| `PUT` | `/cart/:id` | `{ "quantity": 4 }` | Update quantity of an existing cart item | `200 OK` |
| `DELETE` | `/cart/:id` | — | Remove one item from the cart | `200 OK` |
| `DELETE` | `/cart` | — | Empty the entire cart | `200 OK` |
| `GET` | `/cart/summary` | — | Return `totalQuantity`, `uniqueItems`, `subtotal`, `estimatedSavings`, `finalTotal` | `200 OK` |

### Error Status Codes
- `400 Bad Request`: Invalid product ID, invalid quantity, or malformed JSON.
- `404 Not Found`: Product or cart item does not exist.
- `502 Bad Gateway` / `504 Gateway Timeout`: Upstream DummyJSON failure or timeout.
- `500 Internal Server Error`: Unexpected server failure.

---

## 8. Testing Instructions

With Express running on `http://localhost:5000`:

```bash
# 1. List products
curl http://localhost:5000/products

# 2. Get product by ID
curl http://localhost:5000/products/1

# 3. Search products
curl "http://localhost:5000/products/search?q=phone"

# 4. Add item to cart
curl -X POST http://localhost:5000/cart \
  -H "Content-Type: application/json" \
  -d '{"productId": 1, "quantity": 2}'

# 5. Add duplicate item (quantity increments instead of duplicating)
curl -X POST http://localhost:5000/cart \
  -H "Content-Type: application/json" \
  -d '{"productId": 1, "quantity": 1}'

# 6. View cart
curl http://localhost:5000/cart

# 7. Update item quantity
curl -X PUT http://localhost:5000/cart/1 \
  -H "Content-Type: application/json" \
  -d '{"quantity": 4}'

# 8. View cart summary
curl http://localhost:5000/cart/summary

# 9. Verify persistence: restart Express, then run GET /cart again
curl http://localhost:5000/cart

# 10. Remove single item
curl -X DELETE http://localhost:5000/cart/1

# 11. Clear entire cart
curl -X DELETE http://localhost:5000/cart

# 12. Invalid input checks (expect 400 / 404)
curl -i http://localhost:5000/products/abc
curl -i http://localhost:5000/products/999999
```

To verify frontend compilation:
```bash
cd client
npm run build
```

---

## 9. Screenshots

### 1. Home Page (Full-Screen Desktop)
![Home Page](./screenshots/01-home-page.png)

### 2. Product Listing Grid
![Product Listing](./screenshots/02-product-listing.png)

### 3. Live Product Search (`GET /products/search?q=phone`)
![Search Results](./screenshots/03-search-results.png)

### 4. Product Details Modal (`GET /products/:id`)
![Product Details](./screenshots/04-product-details-modal.png)

### 5. Shopping Cart & Order Summary
![Shopping Cart](./screenshots/05-shopping-cart.png)

### 6. Mobile Responsive View
![Mobile View](./screenshots/06-mobile-view.png)

### 7. Mobile Cart Drawer
![Mobile Cart Drawer](./screenshots/07-mobile-cart-drawer.png)
