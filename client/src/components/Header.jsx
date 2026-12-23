import React, { useState } from 'react';

export default function Header({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
  cartCount,
  onCartClick,
  activeViewFilter,
  onSelectViewFilter,
  onResetHome,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearchSubmit(searchQuery);
  };

  const handleNavClick = (filter) => {
    onSelectViewFilter(filter);
    setMobileMenuOpen(false);
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-left">
          <button
            type="button"
            className="brand-button"
            onClick={() => {
              onResetHome();
              setMobileMenuOpen(false);
            }}
            aria-label="VeloCart Home"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 6h2l2.4 10.2a1.5 1.5 0 0 0 1.46 1.15h7.84a1.5 1.5 0 0 0 1.45-1.12L21 9H7.2"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="20.5" r="1.4" fill="currentColor" />
                <circle cx="17.5" cy="20.5" r="1.4" fill="currentColor" />
              </svg>
            </span>
            <span className="brand-text">
              Velo<span>Cart</span>
            </span>
          </button>

          <nav className="desktop-nav" aria-label="Catalog filters">
            <button
              type="button"
              className={`nav-link ${activeViewFilter === 'all' ? 'active' : ''}`}
              onClick={() => handleNavClick('all')}
            >
              Catalog
            </button>
            <button
              type="button"
              className={`nav-link ${activeViewFilter === 'deals' ? 'active' : ''}`}
              onClick={() => handleNavClick('deals')}
            >
              Best Deals
            </button>
            <button
              type="button"
              className={`nav-link ${activeViewFilter === 'top-rated' ? 'active' : ''}`}
              onClick={() => handleNavClick('top-rated')}
            >
              Top Rated
            </button>
          </nav>
        </div>

        <form className="search-bar" role="search" onSubmit={handleSubmit}>
          <span className="search-icon" aria-hidden="true">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="Search products (e.g., phone, laptop, mascara)..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search products"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={onClearSearch}
              aria-label="Clear search query"
            >
              &times;
            </button>
          )}
        </form>

        <div className="header-actions">
          <button
            type="button"
            className="cart-nav-btn"
            onClick={onCartClick}
            aria-label={`View shopping cart, ${cartCount} items`}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span className="cart-nav-label">Cart</span>
            <span className="cart-count-pill">{cartCount}</span>
          </button>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              {mobileMenuOpen ? (
                <>
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </>
              ) : (
                <>
                  <path d="M4 7h16" />
                  <path d="M4 12h16" />
                  <path d="M4 17h16" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <button
            type="button"
            className={`mobile-nav-link ${activeViewFilter === 'all' ? 'active' : ''}`}
            onClick={() => handleNavClick('all')}
          >
            All Products
          </button>
          <button
            type="button"
            className={`mobile-nav-link ${activeViewFilter === 'deals' ? 'active' : ''}`}
            onClick={() => handleNavClick('deals')}
          >
            Best Deals
          </button>
          <button
            type="button"
            className={`mobile-nav-link ${activeViewFilter === 'top-rated' ? 'active' : ''}`}
            onClick={() => handleNavClick('top-rated')}
          >
            Top Rated
          </button>
          <button
            type="button"
            className="mobile-nav-link"
            onClick={() => {
              setMobileMenuOpen(false);
              onCartClick();
            }}
          >
            Open Cart ({cartCount})
          </button>
        </nav>
      )}
    </header>
  );
}