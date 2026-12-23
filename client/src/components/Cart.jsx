import React, { useState } from 'react';
import CartItem from './CartItem.jsx';

export default function Cart({
  items,
  summary,
  loading,
  busy,
  isMobileOpen,
  onCloseMobile,
  onIncreaseItem,
  onDecreaseItem,
  onRemoveItem,
  onClearCart,
}) {
  const [demoNotice, setDemoNotice] = useState(false);

  const handleCheckoutDemo = () => {
    setDemoNotice(true);
    setTimeout(() => setDemoNotice(false), 4500);
  };

  const totalQty = summary?.totalQuantity || 0;

  return (
    <>
      {isMobileOpen && (
        <div
          className="cart-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="shopping-cart-panel"
        className={`cart-panel ${isMobileOpen ? 'mobile-open' : ''}`}
        aria-label="Shopping Cart"
      >
        <div className="cart-panel-header">
          <div>
            <h2 className="cart-heading">Shopping Cart</h2>
            <p className="cart-subheading">
              {totalQty === 0
                ? 'No items added yet'
                : `${totalQty} ${totalQty === 1 ? 'item' : 'items'} in your bag`}
            </p>
          </div>

          <div className="cart-header-controls">
            {items.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-subtle"
                disabled={busy}
                onClick={onClearCart}
              >
                Clear Cart
              </button>
            )}
            <button
              type="button"
              className="cart-close-mobile"
              onClick={onCloseMobile}
              aria-label="Close shopping cart"
            >
              &times;
            </button>
          </div>
        </div>

        <div className="cart-items-region">
          {loading && items.length === 0 ? (
            <div className="cart-empty-state">
              <p>Loading your saved cart...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="cart-empty-state">
              <div className="empty-bag-icon" aria-hidden="true">
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
              <h3>Your cart is empty</h3>
              <p>
                Explore the catalog and add products to see live server-calculated
                totals and savings.
              </p>
            </div>
          ) : (
            <ul className="cart-item-list">
              {items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  busy={busy}
                  onIncrease={onIncreaseItem}
                  onDecrease={onDecreaseItem}
                  onRemove={onRemoveItem}
                />
              ))}
            </ul>
          )}
        </div>

        <section className="cart-summary-card" aria-label="Cart Summary">
          <h3 className="summary-title">Order Summary</h3>

          <dl className="summary-list">
            <div className="summary-row">
              <dt>Total Items</dt>
              <dd>{totalQty}</dd>
            </div>

            <div className="summary-row">
              <dt>Subtotal</dt>
              <dd>${Number(summary?.subtotal || 0).toFixed(2)}</dd>
            </div>

            <div className="summary-row savings">
              <dt>Estimated Savings</dt>
              <dd>-${Number(summary?.estimatedSavings || 0).toFixed(2)}</dd>
            </div>

            <div className="summary-row final">
              <dt>Final Total</dt>
              <dd>${Number(summary?.finalTotal || 0).toFixed(2)}</dd>
            </div>
          </dl>

          <button
            type="button"
            className="btn btn-checkout"
            disabled={items.length === 0 || busy}
            onClick={handleCheckoutDemo}
          >
            Checkout (Demo)
          </button>

          {demoNotice && (
            <p className="checkout-demo-note" role="status">
              Demo placeholder only  -  no payment processing is performed in this
              application.
            </p>
          )}
        </section>
      </aside>
    </>
  );
}