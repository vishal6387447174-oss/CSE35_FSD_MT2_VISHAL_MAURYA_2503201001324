/**
 * Frontend API Service Layer
 * Strictly communicates ONLY with the Express backend.
 * React NEVER calls DummyJSON directly.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }

  return payload;
}

/* ===========================
 * Product Endpoints
 * =========================== */

// GET /products
export function fetchProducts(limit = 80, skip = 0) {
  return apiRequest(`/products?limit=${limit}&skip=${skip}`);
}

// GET /products/:id
export function fetchProductById(id) {
  return apiRequest(`/products/${id}`);
}

// GET /products/search?q=...
export function searchProducts(query) {
  return apiRequest(`/products/search?q=${encodeURIComponent(query)}`);
}

/* ===========================
 * Shopping Cart Endpoints
 * =========================== */

// GET /cart
export function fetchCart() {
  return apiRequest('/cart');
}

// POST /cart
export function addCartItem(productId, quantity = 1) {
  return apiRequest('/cart', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
}

// PUT /cart/:id
export function updateCartItem(id, quantity) {
  return apiRequest(`/cart/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ quantity }),
  });
}

// DELETE /cart/:id
export function removeCartItem(id) {
  return apiRequest(`/cart/${id}`, {
    method: 'DELETE',
  });
}

// DELETE /cart
export function clearCartItems() {
  return apiRequest('/cart', {
    method: 'DELETE',
  });
}

// GET /cart/summary
export function fetchCartSummary() {
  return apiRequest('/cart/summary');
}