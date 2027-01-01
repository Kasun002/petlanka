import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { logout } from '../services/api/auth';
import SidebarContent from '../components/shell/SidebarContent';
import TopBar from '../components/shell/TopBar';

export default function AdminShell() {
  const { clearAuth } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // `main` is the scroll container and outlives routes: each page starts at the top.
  useEffect(() => {
    main.current!.scrollTop = 0;
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Offline or already expired: still sign out on this device.
    }
    clearAuth();
    navigate('/login', { replace: true });
  };

  return (
    <div className="h-dvh bg-surface flex overflow-hidden font-body">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* Sidebar — drawer on mobile, static on desktop */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-[236px] bg-white border-r border-black/[0.08]
        flex flex-col py-[22px] px-[14px] overflow-y-auto
        transition-transform duration-200 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:static lg:translate-x-0 lg:z-auto lg:flex-shrink-0
      `}>
        <SidebarContent onNavigate={closeSidebar} onLogout={handleLogout} />
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onOpenMenu={() => setSidebarOpen(true)} />

        {/* Page content */}
        <main ref={main} className="relative flex-1 overflow-y-auto p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
