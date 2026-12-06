import { CalendarDays, LayoutDashboard, Menu, Search } from 'lucide-react';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import styleCss from './layout.module.css';

interface MobileNavDockProps {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onOpenPalette: () => void;
}

/**
 * Floating one-handed bottom navigation dock shown only on mobile viewports
 * (<= 700px), replacing the narrow desktop collapsed icon rail so page content
 * gets full horizontal width.
 */
const MobileNavDock: React.FC<MobileNavDockProps> = ({
  menuOpen,
  onToggleMenu,
  onOpenPalette,
}) => {
  const { pathname } = useLocation();
  const isHome = pathname === '/dashboard';
  const isBookings = pathname.startsWith('/booking-calendar') || pathname.startsWith('/my-bookings');

  return (
    <nav className={styleCss.mobileDock} aria-label="Quick mobile navigation">
      <Link
        to="/dashboard"
        aria-current={isHome ? 'page' : undefined}
        className={`${styleCss.mobileDockItem} ${isHome ? styleCss.mobileDockItemActive : ''}`}
      >
        <LayoutDashboard size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Home</span>
      </Link>

      <Link
        to="/booking-calendar"
        aria-current={isBookings ? 'page' : undefined}
        className={`${styleCss.mobileDockItem} ${isBookings ? styleCss.mobileDockItemActive : ''}`}
      >
        <CalendarDays size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Bookings</span>
      </Link>

      <button
        type="button"
        className={styleCss.mobileDockItem}
        aria-label="Quick jump search"
        onClick={onOpenPalette}
      >
        <Search size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Jump</span>
      </button>

      <button
        type="button"
        className={`${styleCss.mobileDockItem} ${menuOpen ? styleCss.mobileDockItemActive : ''}`}
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        onClick={onToggleMenu}
      >
        <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Menu</span>
      </button>
    </nav>
  );
};

export default React.memo(MobileNavDock);
