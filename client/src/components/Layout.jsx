import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, isLoggedIn, logout, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleLogout() {
    closeMenu();
    logout();
  }

  const navLinks = [
    { to: '/products', label: 'Browse' },
    ...(isLoggedIn ? [{ to: '/sell', label: 'Sell' }] : []),
    ...(isLoggedIn ? [{ to: '/my-listings', label: 'My listings' }] : []),
  ];

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" onClick={closeMenu}>
            <span className="brand-mark" aria-hidden="true">C</span>
            CampusMart
          </Link>
          <nav className="main-nav" aria-label="Main">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="auth-actions">
            {loading ? (
              <span className="muted">...</span>
            ) : isLoggedIn ? (
              <>
                <span className="user-greeting">Hi, {user.name.split(' ')[0]}</span>
                <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Sign up
                </Link>
              </>
            )}
            <button
              type="button"
              className="header-burger"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="burger-icon" aria-hidden="true">
                <span />
              </span>
            </button>
          </div>
        </div>
        <div id="mobile-menu" className={`header-drawer${menuOpen ? ' open' : ''}`}>
          <nav aria-label="Mobile">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to} onClick={closeMenu}>
                {link.label}
              </NavLink>
            ))}
            {!isLoggedIn && (
              <>
                <NavLink to="/login" onClick={closeMenu}>
                  Log in
                </NavLink>
                <NavLink to="/register" onClick={closeMenu}>
                  Sign up
                </NavLink>
              </>
            )}
          </nav>
          {isLoggedIn && (
            <div className="drawer-auth">
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Link to="/" className="brand">
                <span className="brand-mark" aria-hidden="true">C</span>
                CampusMart
              </Link>
              <p className="footer-tagline">
                The student-to-student marketplace built for the UPES campus. List it, find it,
                meet on campus.
              </p>
            </div>
            <div>
              <h3 className="footer-heading">Marketplace</h3>
              <ul className="footer-links">
                <li>
                  <Link to="/products">Browse listings</Link>
                </li>
                <li>
                  <Link to={isLoggedIn ? '/sell' : '/register'}>Start selling</Link>
                </li>
                <li>
                  <Link to={isLoggedIn ? '/my-listings' : '/login'}>My listings</Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="footer-heading">Account</h3>
              <ul className="footer-links">
                {isLoggedIn ? (
                  <>
                    <li>
                      <Link to="/my-listings">Dashboard</Link>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="footer-note"
                        onClick={handleLogout}
                        style={{
                          background: 'none',
                          border: 0,
                          padding: 0,
                          cursor: 'pointer',
                          color: 'inherit',
                          font: 'inherit',
                        }}
                      >
                        Log out
                      </button>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link to="/login">Log in</Link>
                    </li>
                    <li>
                      <Link to="/register">Create account</Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} CampusMart. Exclusively for UPES students.</span>
            <span>Your campus. Your marketplace. Your community.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
