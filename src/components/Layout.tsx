import { ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Megaphone,
  Radio,
  FileText,
  BarChart3,
  Users,
  CheckSquare,
  Shield,
  Clock,
  Activity,
  Settings,
  Bell,
  Search,
  Menu,
  X
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface LayoutProps {
  children: ReactNode
}

interface NavItem {
  path: string
  label: string
  icon: ReactNode
}

const navItems: NavItem[] = [
  { path: '/dashboard', label: '首页', icon: <LayoutDashboard className="w-5 h-5" /> },
  { path: '/campaigns', label: '营销活动', icon: <Megaphone className="w-5 h-5" /> },
  { path: '/channels', label: '渠道管理', icon: <Radio className="w-5 h-5" /> },
  { path: '/templates', label: '模板中心', icon: <FileText className="w-5 h-5" /> },
  { path: '/audiences', label: '用户分群', icon: <Users className="w-5 h-5" /> },
  { path: '/analytics', label: '数据分析', icon: <BarChart3 className="w-5 h-5" /> },
  { path: '/approvals', label: '审批中心', icon: <CheckSquare className="w-5 h-5" /> },
  { path: '/permissions', label: '权限管理', icon: <Shield className="w-5 h-5" /> },
  { path: '/scheduler', label: '调度中心', icon: <Clock className="w-5 h-5" /> },
  { path: '/monitor', label: '系统监控', icon: <Activity className="w-5 h-5" /> },
]

const pageTitleMap: Record<string, string> = {
  '/dashboard': '首页概览',
  '/campaigns': '营销活动管理',
  '/channels': '渠道管理',
  '/templates': '模板中心',
  '/audiences': '用户分群',
  '/analytics': '数据分析',
  '/approvals': '审批中心',
  '/permissions': '权限管理',
  '/scheduler': '调度中心',
  '/monitor': '系统监控',
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const currentTitle = pageTitleMap[location.pathname] || '营销自动化平台'

  return (
    <div className="min-h-screen bg-grid">
      <div className="flex min-h-screen">
        <aside
          className={cn(
            'fixed lg:static inset-y-0 left-0 z-40 transition-all duration-300',
            'bg-sidebar-background/80 backdrop-blur-xl border-r border-sidebar-border',
            sidebarOpen ? 'w-64' : 'w-20',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          )}
        >
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
                  <Megaphone className="w-5 h-5 text-white" />
                </div>
                {sidebarOpen && (
                  <span className="text-xl font-bold tech-gradient-text">营销云</span>
                )}
              </div>
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="hidden lg:block p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto scrollbar-thin">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'sidebar-item',
                      isActive ? 'sidebar-item-active' : 'sidebar-item-inactive',
                      !sidebarOpen && 'justify-center lg:px-2'
                    )
                  }
                >
                  {item.icon}
                  {sidebarOpen && <span>{item.label}</span>}
                </NavLink>
              ))}
            </nav>

            <div className="p-4 border-t border-sidebar-border">
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    'sidebar-item',
                    isActive ? 'sidebar-item-active' : 'sidebar-item-inactive',
                    !sidebarOpen && 'justify-center lg:px-2'
                  )
                }
              >
                <Settings className="w-5 h-5" />
                {sidebarOpen && <span>系统设置</span>}
              </NavLink>
            </div>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="glass-card border-b border-white/10 sticky top-0 z-20">
            <div className="flex items-center justify-between px-6 py-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div>
                  <h1 className="text-xl font-semibold text-white">{currentTitle}</h1>
                  <p className="text-sm text-gray-400">欢迎回来，管理员</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="hidden md:flex items-center gap-2 bg-white/5 rounded-xl px-4 py-2 border border-white/10">
                  <Search className="w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="搜索..."
                    className="bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none w-48"
                  />
                </div>
                <button className="relative p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
                  <Bell className="w-5 h-5" />
                  <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                </button>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-semibold">
                  管
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-6 overflow-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
