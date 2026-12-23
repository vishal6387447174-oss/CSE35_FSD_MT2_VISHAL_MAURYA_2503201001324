import React from 'react';

const ProductCard = React.memo(function ProductCard({
  product,
  quantityInCart,
  isAdding,
  onAddToCart,
  onQuickView,
  priority = false,
}) {
  const price = Number(product.price) || 0;
  const discountPct = Number(product.discountPercentage) || 0;
  const discountedPrice =
    discountPct > 0 ? price * (1 - discountPct / 100) : price;
  const outOfStock = product.stock === 0;

  return (
    <article className="product-card">
      <div
        className="product-media"
        onClick={() => onQuickView(product.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onQuickView(product.id);
          }
        }}
        aria-label={`Inspect ${product.title}`}
      >
        <img
          src={product.thumbnail}
          alt={product.title}
          className="product-img"
          loading={priority ? "eager" : "lazy"}
          width="320"
          height="240"
        />

        {discountPct >= 1 && (
          <span className="badge badge-discount">
            -{Math.round(discountPct)}% OFF
          </span>
        )}

        {quantityInCart > 0 && (
          <span className="badge badge-incart">{quantityInCart} in cart</span>
        )}
      </div>

      <div className="product-content">
        <div className="product-meta">
          <span className="product-category">
            {(product.category || 'general').replace(/-/g, ' ')}
          </span>
          <span className="product-rating" aria-label={`Rated ${product.rating} out of 5`}>
            &#9733; {Number(product.rating || 0).toFixed(1)}
          </span>
        </div>

        <h3 className="product-name">
          <button
            type="button"
            className="product-title-link"
            onClick={() => onQuickView(product.id)}
          >
            {product.title}
          </button>
        </h3>

        <p className="product-desc">{product.description}</p>

        <div className="product-price-row">
          <span className="price-now">${discountedPrice.toFixed(2)}</span>
          {discountPct >= 1 && (
            <span className="price-was">${price.toFixed(2)}</span>
          )}
        </div>

        <div className="product-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onQuickView(product.id)}
          >
            Details
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isAdding || outOfStock}
            onClick={() => onAddToCart(product.id, 1)}
          >
            {outOfStock
              ? 'Out of Stock'
              : isAdding
              ? 'Adding...'
              : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
});

export default ProductCard;