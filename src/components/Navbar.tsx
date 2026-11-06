import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useTheme } from '../ThemeContext';
import { auth } from '../firebase';
import { Bus, User, LogOut, LayoutDashboard, Calendar, Sun, Moon, Ticket } from 'lucide-react';

export default function Navbar() {
  const { user, profile, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  return (
    <>
    <nav className="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 sticky top-0 z-50 transition-colors duration-300">
      <div className="container mx-auto px-4 flex h-16 items-center justify-between">
        <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2 font-bold text-xl tracking-tight text-blue-600 dark:text-blue-500">
          <Bus className="h-6 w-6" />
          <span>TransBook</span>
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all active:scale-95"
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5 text-amber-400" />}
          </button>

          {user ? (
            <>
              <Link to="/dashboard" className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                <Calendar className="h-4 w-4" />
                Bookings
              </Link>
              {isAdmin && (
                <Link to="/admin" className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  <LayoutDashboard className="h-4 w-4" />
                  Admin
                </Link>
              )}
              <div className="hidden sm:block h-6 w-px bg-neutral-200 dark:bg-neutral-800" />
              <div className="flex items-center gap-4">
                <Link 
                  to="/profile" 
                  className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors group"
                >
                  <User className="h-4 w-4 group-hover:scale-110 transition-transform" />
                  <span className="hidden lg:inline font-medium">{profile?.name || user.email}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  title="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-4">
              <Link to="/login" className="text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Login
              </Link>
              <Link
                to="/register"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>

    {/* Mobile bottom navigation: the top links are hidden on small screens */}
    {user && (
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {[
            { to: '/dashboard', label: 'Book', icon: Bus, active: location.pathname === '/dashboard' && !location.search.includes('history') },
            { to: '/dashboard?view=history', label: 'My Trips', icon: Ticket, active: location.search.includes('history') },
            ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: LayoutDashboard, active: location.pathname === '/admin' }] : []),
            { to: '/profile', label: 'Profile', icon: User, active: location.pathname === '/profile' },
          ].map(item => (
            <Link
              key={item.label}
              to={item.to}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${item.active ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-500 dark:text-neutral-400'}`}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    )}
    </>
  );
}
