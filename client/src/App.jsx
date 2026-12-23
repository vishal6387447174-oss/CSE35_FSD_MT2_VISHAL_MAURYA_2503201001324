import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addCartItem,
  clearCartItems,
  fetchCart,
  fetchCartSummary,
  fetchProductById,
  fetchProducts,
  removeCartItem,
  searchProducts,
  updateCartItem,
} from './api.js';
import Header from './components/Header.jsx';
import ProductCard from './components/ProductCard.jsx';
import Cart from './components/Cart.jsx';

const INITIAL_SUMMARY = {
  totalQuantity: 0,
  uniqueItems: 0,
  subtotal: 0,
  estimatedSavings: 0,
  finalTotal: 0,
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeViewFilter, setActiveViewFilter] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  const [cartItems, setCartItems] = useState([]);
  const [cartSummary, setCartSummary] = useState(INITIAL_SUMMARY);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartBusy, setCartBusy] = useState(false);
  const [addingProductId, setAddingProductId] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailQty, setDetailQty] = useState(1);

  const [feedback, setFeedback] = useState(null);
  const feedbackTimerRef = useRef(null);

  const showFeedback = useCallback((message, type = 'success') => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback({ message, type });
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 2800);
  }, []);

  const syncCartAndSummary = useCallback(async () => {
    const [cartRes, summaryRes] = await Promise.all([
      fetchCart(),
      fetchCartSummary(),
    ]);
    setCartItems(Array.isArray(cartRes.items) ? cartRes.items : []);
    setCartSummary(summaryRes || INITIAL_SUMMARY);
  }, []);

  const loadCatalog = useCallback(async (query = '') => {
    setProductsLoading(true);
    setProductsError('');
    try {
      const trimmed = query.trim();
      const data = trimmed
        ? await searchProducts(trimmed)
        : await fetchProducts(80, 0);
      setProducts(Array.isArray(data.products) ? data.products : []);
    } catch (err) {
      setProductsError(err.message || 'Unable to load products from Express API.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await syncCartAndSummary();
      } catch (err) {
        if (active) showFeedback(err.message || 'Could not load saved cart', 'error');
      } finally {
        if (active) setCartLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [syncCartAndSummary, showFeedback]);

  useEffect(() => {
    const delay = searchQuery.trim() ? 300 : 0;
    const timer = setTimeout(() => loadCatalog(searchQuery), delay);
    return () => clearTimeout(timer);
  }, [searchQuery, loadCatalog]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDetailModalOpen(false);
        setMobileCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return Array.from(set);
  }, [products]);

  useEffect(() => {
    if (selectedCategory !== 'all' && !categories.includes(selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [categories, selectedCategory]);

  const cartQtyMap = useMemo(() => {
    const map = new Map();
    for (const item of cartItems) map.set(item.id, item.quantity);
    return map;
  }, [cartItems]);

  const displayedProducts = useMemo(() => {
    let list = products;
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (activeViewFilter === 'deals') {
      list = list.filter((p) => Number(p.discountPercentage || 0) >= 10);
    } else if (activeViewFilter === 'top-rated') {
      list = list.filter((p) => Number(p.rating || 0) >= 4.2);
    }

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating-desc') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === 'discount-desc') sorted.sort((a, b) => (b.discountPercentage || 0) - (a.discountPercentage || 0));
    return sorted;
  }, [products, selectedCategory, activeViewFilter, sortBy]);

  const handleQuickView = useCallback(async (productId) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setDetailProduct(null);
    setDetailQty(1);
    try {
      const data = await fetchProductById(productId);
      setDetailProduct(data);
    } catch (err) {
      setDetailError(err.message || 'Unable to load product details');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleAddToCart = useCallback(
    async (productId, quantity = 1) => {
      setAddingProductId(productId);
      try {
        await addCartItem(productId, quantity);
        await syncCartAndSummary();
        showFeedback('Added to cart');
      } catch (err) {
        showFeedback(err.message || 'Failed to add product to cart', 'error');
      } finally {
        setAddingProductId(null);
      }
    },
    [syncCartAndSummary, showFeedback]
  );

  const handleIncreaseItem = useCallback(
    async (item) => {
      setCartBusy(true);
      try {
        await updateCartItem(item.id, item.quantity + 1);
        await syncCartAndSummary();
      } catch (err) {
        showFeedback(err.message || 'Could not increase quantity', 'error');
      } finally {
        setCartBusy(false);
      }
    },
    [syncCartAndSummary, showFeedback]
  );

  const handleDecreaseItem = useCallback(
    async (item) => {
      setCartBusy(true);
      try {
        if (item.quantity <= 1) {
          await removeCartItem(item.id);
          showFeedback(`Removed ${item.title}`);
        } else {
          await updateCartItem(item.id, item.quantity - 1);
        }
        await syncCartAndSummary();
      } catch (err) {
        showFeedback(err.message || 'Could not update quantity', 'error');
      } finally {
        setCartBusy(false);
      }
    },
    [syncCartAndSummary, showFeedback]
  );

  const handleRemoveItem = useCallback(
    async (id) => {
      setCartBusy(true);
      try {
        await removeCartItem(id);
        await syncCartAndSummary();
        showFeedback('Item removed from cart');
      } catch (err) {
        showFeedback(err.message || 'Could not remove item', 'error');
      } finally {
        setCartBusy(false);
      }
    },
    [syncCartAndSummary, showFeedback]
  );

  const handleClearCart = useCallback(async () => {
    setCartBusy(true);
    try {
      await clearCartItems();
      await syncCartAndSummary();
      showFeedback('Cart cleared');
    } catch (err) {
      showFeedback(err.message || 'Could not clear cart', 'error');
    } finally {
      setCartBusy(false);
    }
  }, [syncCartAndSummary, showFeedback]);

  const handleResetHome = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('all');
    setActiveViewFilter('all');
    setSortBy('featured');
  }, []);

  const handleCartNavClick = useCallback(() => {
    if (window.innerWidth < 1024) {
      setMobileCartOpen(true);
    } else {
      const panel = document.getElementById('shopping-cart-panel');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const detailPrice = Number(detailProduct?.price) || 0;
  const detailDiscount = Number(detailProduct?.discountPercentage) || 0;
  const detailFinalPrice =
    detailDiscount > 0 ? detailPrice * (1 - detailDiscount / 100) : detailPrice;

  return (
    <div className="app-layout">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={loadCatalog}
        onClearSearch={() => setSearchQuery('')}
        cartCount={cartSummary.totalQuantity || 0}
        onCartClick={handleCartNavClick}
        activeViewFilter={activeViewFilter}
        onSelectViewFilter={setActiveViewFilter}
        onResetHome={handleResetHome}
      />

      <div className="workspace-shell">
        <main className="catalog-column">
          <section className="store-banner" aria-label="Store highlights">
            <div className="banner-copy">
              <span className="banner-eyebrow">CURATED CATALOG</span>
              <h1>Modern essentials, delivered seamlessly.</h1>
              <p>
                Live catalog search, real-time server-persisted cart, and instant
                discount savings powered by Express REST APIs.
              </p>
            </div>
            <div className="banner-metrics">
              <div className="metric-box">
                <span className="metric-value">{displayedProducts.length}</span>
                <span className="metric-label">Products Shown</span>
              </div>
              <div className="metric-box">
                <span className="metric-value">{cartSummary.totalQuantity || 0}</span>
                <span className="metric-label">Items in Cart</span>
              </div>
            </div>
          </section>

          <section className="catalog-toolbar" aria-label="Filter and sort products">
            <div className="category-scroll" role="tablist" aria-label="Product categories">
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'all'}
                className={`filter-chip ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('all')}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  className={`filter-chip ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat.replace(/-/g, ' ')}
                </button>
              ))}
            </div>

            <div className="sort-control">
              <label htmlFor="catalog-sort">Sort:</label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating-desc">Highest Rated</option>
                <option value="discount-desc">Biggest Discount</option>
              </select>
            </div>
          </section>

          <div className="results-status-bar">
            <span>
              {searchQuery.trim()
                ? `Search results for "${searchQuery.trim()}"  -  ${displayedProducts.length} found`
                : `Showing ${displayedProducts.length} products`}
            </span>
            {(searchQuery.trim() || selectedCategory !== 'all' || activeViewFilter !== 'all') && (
              <button
                type="button"
                className="text-reset-btn"
                onClick={handleResetHome}
              >
                Reset filters
              </button>
            )}
          </div>

          {productsLoading ? (
            <div className="product-grid" aria-busy="true" aria-label="Loading catalog">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="skeleton-card">
                  <div className="skeleton-shimmer skeleton-media" />
                  <div className="skeleton-shimmer skeleton-line" />
                  <div className="skeleton-shimmer skeleton-line short" />
                  <div className="skeleton-shimmer skeleton-btn" />
                </div>
              ))}
            </div>
          ) : productsError ? (
            <div className="feedback-panel error" role="alert">
              <h2>Unable to load products</h2>
              <p>{productsError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadCatalog(searchQuery)}
              >
                Retry Request
              </button>
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="feedback-panel">
              <h2>No matching products found</h2>
              <p>
                {searchQuery.trim()
                  ? `We couldn't find any items matching "${searchQuery.trim()}". Try searching for "phone", "laptop", or "fragrance".`
                  : 'No products match the currently active category or filter.'}
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResetHome}
              >
                Show All Products
              </button>
            </div>
          ) : (
            <section className="product-grid" aria-label="Product listing">
              {displayedProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantityInCart={cartQtyMap.get(product.id) || 0}
                  isAdding={addingProductId === product.id}
                  onAddToCart={handleAddToCart}
                  onQuickView={handleQuickView}
                  priority={idx < 6}
                />
              ))}
            </section>
          )}
        </main>

        <Cart
          items={cartItems}
          summary={cartSummary}
          loading={cartLoading}
          busy={cartBusy}
          isMobileOpen={mobileCartOpen}
          onCloseMobile={() => setMobileCartOpen(false)}
          onIncreaseItem={handleIncreaseItem}
          onDecreaseItem={handleDecreaseItem}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
        />
      </div>

      {detailModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Product details"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalOpen(false);
          }}
        >
          <div className="detail-modal">
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setDetailModalOpen(false)}
              aria-label="Close product details"
            >
              &times;
            </button>

            {detailLoading ? (
              <div className="modal-state">
                <p>Loading product details from Express API...</p>
              </div>
            ) : detailError ? (
              <div className="modal-state">
                <h3>Could not load product</h3>
                <p>{detailError}</p>
              </div>
            ) : detailProduct ? (
              <div className="detail-modal-grid">
                <div className="detail-media-box">
                  <img
                    src={detailProduct.images?.[0] || detailProduct.thumbnail}
                    alt={detailProduct.title}
                  />
                </div>
                <div className="detail-info">
                  <span className="product-category">
                    {(detailProduct.category || '').replace(/-/g, ' ')}
                  </span>
                  <h2>{detailProduct.title}</h2>
                  <p className="detail-desc">{detailProduct.description}</p>

                  <div className="product-price-row">
                    <span className="price-now" style={{ fontSize: '1.55rem' }}>
                      ${detailFinalPrice.toFixed(2)}
                    </span>
                    {detailDiscount >= 1 && (
                      <>
                        <span className="price-was">${detailPrice.toFixed(2)}</span>
                        <span className="savings-chip">-{Math.round(detailDiscount)}% OFF</span>
                      </>
                    )}
                  </div>

                  <dl className="detail-specs">
                    <div>
                      <dt>Brand</dt>
                      <dd>{detailProduct.brand || 'Independent'}</dd>
                    </div>
                    <div>
                      <dt>Rating</dt>
                      <dd>&#9733; {Number(detailProduct.rating || 0).toFixed(1)} / 5</dd>
                    </div>
                    <div>
                      <dt>Availability</dt>
                      <dd>{detailProduct.stock} in stock</dd>
                    </div>
                    <div>
                      <dt>SKU</dt>
                      <dd>{detailProduct.sku || `PRD-${detailProduct.id}`}</dd>
                    </div>
                  </dl>

                  <div className="detail-actions">
                    <div className="qty-stepper">
                      <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                      >
                        &#8722;
                      </button>
                      <span className="stepper-value">{detailQty}</span>
                      <button
                        type="button"
                        className="stepper-btn"
                        onClick={() =>
                          setDetailQty((q) => Math.min(detailProduct.stock || 99, q + 1))
                        }
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      disabled={detailProduct.stock === 0}
                      onClick={() => {
                        handleAddToCart(detailProduct.id, detailQty);
                        setDetailModalOpen(false);
                      }}
                    >
                      Add {detailQty} to Cart
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`toast-banner ${feedback.type === 'error' ? 'error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {feedback.message}
        </div>
      )}
    </div>
  );
}