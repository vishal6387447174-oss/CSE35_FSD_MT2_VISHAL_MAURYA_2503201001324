import React from 'react';

const CartItem = React.memo(function CartItem({
  item,
  busy,
  onIncrease,
  onDecrease,
  onRemove,
}) {
  const unitPrice = Number(item.price) || 0;
  const discountPct = Number(item.discountPercentage) || 0;
  const discountedUnit =
    discountPct > 0 ? unitPrice * (1 - discountPct / 100) : unitPrice;
  const lineTotal = discountedUnit * item.quantity;

  return (
    <li className="cart-item">
      <img
        src={item.thumbnail}
        alt={item.title}
        className="cart-item-thumb"
        width="68"
        height="68"
      />

      <div className="cart-item-details">
        <div className="cart-item-header">
          <h4 className="cart-item-title">{item.title}</h4>
          <button
            type="button"
            className="icon-remove-btn"
            disabled={busy}
            onClick={() => onRemove(item.id)}
            aria-label={`Remove ${item.title} from cart`}
            title="Remove item"
          >
            &times;
          </button>
        </div>

        <div className="cart-item-submeta">
          <span>${discountedUnit.toFixed(2)} each</span>
          {discountPct >= 1 && (
            <span className="savings-chip">Save {Math.round(discountPct)}%</span>
          )}
        </div>

        <div className="cart-item-footer">
          <div className="qty-stepper" aria-label={`Quantity for ${item.title}`}>
            <button
              type="button"
              className="stepper-btn"
              disabled={busy}
              onClick={() => onDecrease(item)}
              aria-label={`Decrease quantity of ${item.title}`}
            >
              &#8722;
            </button>
            <span className="stepper-value" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className="stepper-btn"
              disabled={busy || item.quantity >= (item.stock || 99)}
              onClick={() => onIncrease(item)}
              aria-label={`Increase quantity of ${item.title}`}
            >
              +
            </button>
          </div>

          <span className="cart-item-line-total">${lineTotal.toFixed(2)}</span>
        </div>
      </div>
    </li>
  );
});

export default CartItem;