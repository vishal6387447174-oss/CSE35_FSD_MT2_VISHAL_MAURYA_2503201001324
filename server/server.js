require('dotenv').config();

const express = require('express');
const cors = require('cors');
const fs = require('fs/promises');
const path = require('path');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const DUMMYJSON_BASE_URL = (
  process.env.DUMMYJSON_BASE_URL || 'https://dummyjson.com/products'
).replace(/\/+$/, '');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const UPSTREAM_TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS) || 15000;
const PRODUCT_FIELDS = "id,title,description,category,price,discountPercentage,rating,stock,brand,sku,thumbnail,images";

const DATA_DIR = path.join(__dirname, 'data');
const CART_FILE = path.join(DATA_DIR, 'cart.json');

/* ============================================================================
 * Custom Application Error & Async Route Wrapper
 * ========================================================================== */
class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/* ============================================================================
 * Middleware
 * ========================================================================== */
app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((o) => o.trim()),
  })
);
app.use(express.json({ limit: '100kb' }));

/* ============================================================================
 * Short-TTL In-Memory Cache for DummyJSON Responses
 * ========================================================================== */
const CACHE_TTL_MS = 5 * 60 * 1000;
const upstreamCache = new Map();

function getCached(key) {
  const entry = upstreamCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    upstreamCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  upstreamCache.set(key, { data, timestamp: Date.now() });
}

/* ============================================================================
 * DummyJSON Upstream Fetch Helper (with 1 retry on transient network errors)
 * ========================================================================== */
async function fetchFromDummyJson(url, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        headers: { Accept: 'application/json' },
      });

      if (response.status === 404) {
        throw new AppError('Product not found in catalog', 404);
      }

      if (!response.ok) {
        throw new AppError(
          `Product catalog service returned HTTP ${response.status}`,
          502
        );
      }

      return await response.json();
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }

      const isLastAttempt = attempt === retries;
      if (isLastAttempt) {
        const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
        throw new AppError(
          isTimeout
            ? 'Product catalog service timed out. Please try again.'
            : 'Unable to reach product catalog service. Please check your connection.',
          isTimeout ? 504 : 502
        );
      }
    }
  }
}

/* ============================================================================
 * Persistent JSON Cart Store (server/data/cart.json)
 * ========================================================================== */
let writeQueue = Promise.resolve();

async function ensureCartFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(CART_FILE);
  } catch {
    await fs.writeFile(CART_FILE, '[]\n', 'utf8');
  }
}

async function readCart() {
  await ensureCartFile();
  const raw = await fs.readFile(CART_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(items) {
  const serialized = JSON.stringify(items, null, 2) + '\n';
  writeQueue = writeQueue.then(async () => {
    await ensureCartFile();
    const tempFile = `${CART_FILE}.tmp`;
    await fs.writeFile(tempFile, serialized, 'utf8');
    await fs.rename(tempFile, CART_FILE);
  });
  return writeQueue;
}

/* ============================================================================
 * Validation & Summary Calculation Helpers
 * ========================================================================== */
function parsePositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`${fieldName} must be a positive integer`, 400);
  }
  return num;
}

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateCartSummary(items) {
  const uniqueItems = items.length;
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  const estimatedSavings = items.reduce((sum, item) => {
    const discountPct = Number(item.discountPercentage) || 0;
    return sum + Number(item.price) * (discountPct / 100) * item.quantity;
  }, 0);

  const finalTotal = Math.max(0, subtotal - estimatedSavings);

  return {
    totalQuantity,
    uniqueItems,
    subtotal: roundCurrency(subtotal),
    estimatedSavings: roundCurrency(estimatedSavings),
    finalTotal: roundCurrency(finalTotal),
  };
}

/* ============================================================================
 * Health Route
 * ========================================================================== */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});


/* ============================================================================
 * Cached DummyJSON Image Proxy (/image?url=...)
 * Ensures React communicates 100% exclusively with Express and caches images
 * ========================================================================== */
const imageCache = new Map();

function toProxyImageUrl(url) {
  if (typeof url !== 'string' || !url) return '';
  if (url.startsWith('/image?url=')) return url;
  if (url.startsWith('https://cdn.dummyjson.com/')) {
    return `/image?url=${encodeURIComponent(url)}`;
  }
  return url;
}

function normalizeProductImages(product) {
  if (!product || typeof product !== 'object') return product;
  return {
    ...product,
    thumbnail: toProxyImageUrl(product.thumbnail),
    ...(Array.isArray(product.images)
      ? { images: product.images.map(toProxyImageUrl) }
      : {}),
  };
}

function normalizeCatalogPayload(data) {
  if (!data || !Array.isArray(data.products)) return data;
  return {
    ...data,
    products: data.products.map(normalizeProductImages),
  };
}

app.get(
  '/image',
  asyncHandler(async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!targetUrl.startsWith('https://cdn.dummyjson.com/')) {
      throw new AppError('Invalid image URL', 400);
    }

    const cached = imageCache.get(targetUrl);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(cached.buffer);
    }

    let lastErr = null;
    for (let attempt = 0; attempt <= 2; attempt += 1) {
      try {
        const response = await fetch(targetUrl, {
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
        if (!response.ok) {
          throw new AppError(`Upstream image status ${response.status}`, 502);
        }
        const contentType = response.headers.get('content-type') || 'image/webp';
        const buffer = Buffer.from(await response.arrayBuffer());
        imageCache.set(targetUrl, { buffer, contentType });
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(buffer);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof AppError ? lastErr : new AppError('Failed to fetch product image', 502);
  })
);

/* ============================================================================
 * Product Routes (Express -> DummyJSON)
 * ========================================================================== */

// GET /products - Retrieve products from DummyJSON
app.get(
  '/products',
  asyncHandler(async (req, res) => {
    const limit = req.query.limit ? parsePositiveInt(req.query.limit, 'limit') : 80;
    const skip =
      req.query.skip !== undefined
        ? Number(req.query.skip)
        : 0;

    if (!Number.isInteger(skip) || skip < 0) {
      throw new AppError('skip must be a non-negative integer', 400);
    }

    const cacheKey = `products:${limit}:${skip}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const rawData = await fetchFromDummyJson(
      `${DUMMYJSON_BASE_URL}?limit=${limit}&skip=${skip}&select=${PRODUCT_FIELDS}`
    );
    const data = normalizeCatalogPayload(rawData);

    setCached(cacheKey, data);
    if (Array.isArray(data.products)) {
      for (const product of data.products) {
        setCached(`product:${product.id}`, product);
      }
    }

    res.status(200).json(data);
  })
);

// GET /products/search?q=phone - Search products via DummyJSON
// Defined BEFORE /products/:id so "search" is never treated as an ID
app.get(
  '/products/search',
  asyncHandler(async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (!query) {
      const cachedAll = getCached('products:80:0');
      if (cachedAll) return res.status(200).json(cachedAll);

      const allData = normalizeCatalogPayload(await fetchFromDummyJson(`${DUMMYJSON_BASE_URL}?limit=80&select=${PRODUCT_FIELDS}`));
      setCached('products:80:0', allData);
      return res.status(200).json(allData);
    }

    const cacheKey = `search:${query.toLowerCase()}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const data = normalizeCatalogPayload(await fetchFromDummyJson(
      `${DUMMYJSON_BASE_URL}/search?q=${encodeURIComponent(query)}`
    ));

    setCached(cacheKey, data);
    if (Array.isArray(data.products)) {
      for (const product of data.products) {
        setCached(`product:${product.id}`, product);
      }
    }

    res.status(200).json(data);
  })
);

// GET /products/:id - Retrieve a product by ID
app.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'Product ID');

    const cacheKey = `product:${productId}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    const product = normalizeProductImages(await fetchFromDummyJson(`${DUMMYJSON_BASE_URL}/${productId}`));
    setCached(cacheKey, product);
    res.status(200).json(product);
  })
);

/* ============================================================================
 * Shopping Cart Routes (Persisted in server/data/cart.json)
 * ========================================================================== */

// GET /cart/summary - Return totals, subtotal, estimated savings, final total
app.get(
  '/cart/summary',
  asyncHandler(async (req, res) => {
    const items = await readCart();
    res.status(200).json(calculateCartSummary(items));
  })
);

// GET /cart - Return all cart items
app.get(
  '/cart',
  asyncHandler(async (req, res) => {
    const items = (await readCart()).map((item) => ({ ...item, thumbnail: toProxyImageUrl(item.thumbnail) }));
    res.status(200).json({
      items,
      summary: calculateCartSummary(items),
    });
  })
);

// POST /cart - Add item or increment existing quantity
app.post(
  '/cart',
  asyncHandler(async (req, res) => {
    const { productId: rawProductId, quantity: rawQuantity = 1 } = req.body || {};

    const productId = parsePositiveInt(rawProductId, 'productId');
    const quantity = parsePositiveInt(rawQuantity, 'quantity');

    // Validate product existence and fetch authoritative details via DummyJSON
    const cacheKey = `product:${productId}`;
    let product = getCached(cacheKey);
    if (!product) {
      product = normalizeProductImages(await fetchFromDummyJson(`${DUMMYJSON_BASE_URL}/${productId}`));
      setCached(cacheKey, product);
    }

    const items = await readCart();
    const maxStock = Number(product.stock) > 0 ? Number(product.stock) : 99;
    const existingItem = items.find((item) => item.id === product.id);

    if (existingItem) {
      existingItem.quantity = Math.min(existingItem.quantity + quantity, maxStock);
    } else {
      items.push({
        id: product.id,
        title: product.title,
        price: Number(product.price),
        discountPercentage: Number(product.discountPercentage) || 0,
        category: product.category || '',
        brand: product.brand || '',
        rating: Number(product.rating) || 0,
        stock: maxStock,
        thumbnail: toProxyImageUrl(product.thumbnail || ''),
        quantity: Math.min(quantity, maxStock),
      });
    }

    await writeCart(items);

    const updatedItem = items.find((item) => item.id === product.id);
    res.status(201).json({
      message: 'Product added to cart',
      item: updatedItem,
      items,
      summary: calculateCartSummary(items),
    });
  })
);

// PUT /cart/:id - Update quantity of an existing cart item
app.put(
  '/cart/:id',
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'Cart item ID');
    const quantity = parsePositiveInt(req.body?.quantity, 'quantity');

    const items = await readCart();
    const index = items.findIndex((item) => item.id === productId);

    if (index === -1) {
      throw new AppError('Cart item not found', 404);
    }

    const maxStock = Number(items[index].stock) > 0 ? Number(items[index].stock) : 99;
    items[index].quantity = Math.min(quantity, maxStock);

    await writeCart(items);

    res.status(200).json({
      message: 'Cart item quantity updated',
      item: items[index],
      items,
      summary: calculateCartSummary(items),
    });
  })
);

// DELETE /cart/:id - Remove individual product from cart
app.delete(
  '/cart/:id',
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'Cart item ID');

    const items = await readCart();
    const index = items.findIndex((item) => item.id === productId);

    if (index === -1) {
      throw new AppError('Cart item not found', 404);
    }

    const [removedItem] = items.splice(index, 1);
    await writeCart(items);

    res.status(200).json({
      message: 'Item removed from cart',
      removedItem,
      items,
      summary: calculateCartSummary(items),
    });
  })
);

// DELETE /cart - Empty the entire cart
app.delete(
  '/cart',
  asyncHandler(async (req, res) => {
    await writeCart([]);
    res.status(200).json({
      message: 'Cart cleared',
      items: [],
      summary: calculateCartSummary([]),
    });
  })
);

/* ============================================================================
 * 404 & Centralized Error Handling Middleware
 * ========================================================================== */
app.use((req, res) => {
  res.status(404).json({
    error: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request payload' });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && !(err instanceof AppError)
      ? 'Internal server error'
      : err.message;

  if (statusCode >= 500) {
    console.error(`[${new Date().toISOString()}] Server Error:`, err.message);
  }

  res.status(statusCode).json({
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
});

/* ============================================================================
 * Server Bootstrap
 * ========================================================================== */
ensureCartFile()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Express Shopping Cart API running on http://localhost:${PORT}`);
      console.log(`Product catalog source: ${DUMMYJSON_BASE_URL}`);
      console.log(`Cart persistence file: ${CART_FILE}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize cart storage:', err);
    process.exit(1);
  });