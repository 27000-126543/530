import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Megaphone,
  Send,
  FileText,
  Users,
  BarChart3,
  CheckSquare,
  Shield,
  Clock,
  Activity,
  LogOut,
} from 'lucide-react';
import { useAppStore, useAuthStore } from '@/store';
import { cn } from '@/lib/utils';

const menuItems = [
  { path: '/dashboard', label: '仪表盘', icon: LayoutDashboard, key: 'dashboard' },
  { path: '/campaigns', label: '营销活动', icon: Megaphone, key: 'campaigns' },
  { path: '/channels', label: '渠道管理', icon: Send, key: 'channels' },
  { path: '/templates', label: '模板中心', icon: FileText, key: 'templates' },
  { path: '/audiences', label: '用户分群', icon: Users, key: 'audiences' },
  { path: '/analytics', label: '数据分析', icon: BarChart3, key: 'analytics' },
  { path: '/approvals', label: '审批中心', icon: CheckSquare, key: 'approvals' },
  { path: '/permissions', label: '权限管理', icon: Shield, key: 'permissions' },
  { path: '/scheduler', label: '调度中心', icon: Clock, key: 'scheduler' },
  { path: '/monitor', label: '系统监控', icon: Activity, key: 'monitor' },
];

export default function Sidebar() {
  const { sidebarCollapsed } = useAppStore();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
  };

  return (
    <aside
      className={cn(
        'h-screen flex flex-col bg-sidebar-background border-r border-sidebar-border transition-all duration-300',
        sidebarCollapsed ? 'w-20' : 'w-64'
      )}
    >
      <div className="flex items-center gap-3 px-4 py-6 border-b border-sidebar-border">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-lg">M</span>
        </div>
        {!sidebarCollapsed && (
          <div className="overflow-hidden">
            <h1 className="text-lg font-bold text-white whitespace-nowrap">营销中台</h1>
            <p className="text-xs text-gray-400 whitespace-nowrap">Marketing Platform</p>
          </div>
        )}
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto scrollbar-thin">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'sidebar-item',
                  isActive ? 'sidebar-item-active' : 'sidebar-item-inactive',
                  sidebarCollapsed && 'justify-center'
                )
              }
              onClick={() => useAppStore.getState().setCurrentPage(item.key)}
            >
              <Icon className={cn('w-5 h-5 flex-shrink-0', sidebarCollapsed && 'w-6 h-6')} />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <div className={cn('flex items-center gap-3 p-3', sidebarCollapsed && 'justify-center')}>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-medium">
              {user?.username?.charAt(0).toUpperCase() || 'U'}
            </span>
          </div>
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.username || '用户'}</p>
              <p className="text-xs text-gray-400 truncate">{user?.email || 'user@example.com'}</p>
            </div>
          )}
          {!sidebarCollapsed && (
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
        {sidebarCollapsed && (
          <button
            onClick={handleLogout}
            className="w-full mt-2 p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors flex items-center justify-center"
            title="退出登录"
          >
            <LogOut className="w-5 h-5" />
          </button>
        )}
      </div>
    </aside>
  );
}
