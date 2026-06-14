import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import {
  Activity,
  Cpu,
  Database,
  Server,
  HardDrive,
  Wifi,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Clock,
  TrendingUp,
  TrendingDown,
  Loader2,
  MoreHorizontal,
  Globe,
  Shield,
  Zap
} from 'lucide-react'
import { format } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import * as echarts from 'echarts'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { monitor as monitorApi } from '@/api'
import type { SystemMetrics, ServiceStatus, Alert } from '../../shared/types'
import { cn } from '@/lib/utils'

const chartColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

export default function Monitor() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null)
  const [services, setServices] = useState<ServiceStatus[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'services' | 'alerts'>('overview')
  const cpuChartRef = useState<HTMLDivElement | null>(null)
  const memoryChartRef = useState<HTMLDivElement | null>(null)
  const networkChartRef = useState<HTMLDivElement | null>(null)

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const [metricsData, servicesData, alertsData] = await Promise.all([
        monitorApi.getMetrics(),
        monitorApi.getServices(),
        monitorApi.getAlerts()
      ])
      setMetrics(metricsData)
      setServices(servicesData)
      setAlerts(alertsData)
    } catch (error) {
      toast.error('获取监控数据失败')
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchData(false)
    setRefreshing(false)
    toast.success('刷新成功')
  }

  useEffect(() => {
    fetchData()
    const interval = setInterval(() => fetchData(false), 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!metrics || !cpuChartRef[0] || !memoryChartRef[0] || !networkChartRef[0]) return

    const cpuChart = echarts.init(cpuChartRef[0])
    const memoryChart = echarts.init(memoryChartRef[0])
    const networkChart = echarts.init(networkChartRef[0])

    const commonLineOption = {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        textStyle: { color: '#fff' }
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: metrics.history.map((h: any) => format(new Date(h.time), 'HH:mm', { locale: zhCN })),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
        axisLabel: { color: 'rgba(255,255,255,0.5)' }
      },
      yAxis: {
        type: 'value',
        max: 100,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
        axisLabel: { color: 'rgba(255,255,255,0.5)' }
      }
    }

    cpuChart.setOption({
      ...commonLineOption,
      series: [{
        type: 'line',
        smooth: true,
        symbol: 'none',
        name: 'CPU',
        data: metrics.history.map((h: any) => h.cpu),
        lineStyle: { color: chartColors[0], width: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(59, 130, 246, 0.3)' },
            { offset: 1, color: 'rgba(59, 130, 246, 0.05)' }
          ])
        }
      }]
    })

    memoryChart.setOption({
      ...commonLineOption,
      series: [{
        type: 'line',
        smooth: true,
        symbol: 'none',
        name: '内存',
        data: metrics.history.map((h: any) => h.memory),
        lineStyle: { color: chartColors[1], width: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(16, 185, 129, 0.3)' },
            { offset: 1, color: 'rgba(16, 185, 129, 0.05)' }
          ])
        }
      }]
    })

    networkChart.setOption({
      ...commonLineOption,
      yAxis: { ...commonLineOption.yAxis, max: undefined },
      series: [{
        type: 'line',
        smooth: true,
        symbol: 'none',
        name: '网络',
        data: metrics.history.map((h: any) => h.network),
        lineStyle: { color: chartColors[2], width: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(245, 158, 11, 0.3)' },
            { offset: 1, color: 'rgba(245, 158, 11, 0.05)' }
          ])
        }
      }]
    })

    const handleResize = () => {
      cpuChart.resize()
      memoryChart.resize()
      networkChart.resize()
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      cpuChart.dispose()
      memoryChart.dispose()
      networkChart.dispose()
    }
  }, [metrics])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-400" />
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-400" />
      case 'critical':
        return <XCircle className="w-5 h-5 text-red-400" />
      default:
        return <Activity className="w-5 h-5 text-gray-400" />
    }
  }

  const getServiceIcon = (name: string) => {
    const lowerName = name.toLowerCase()
    if (lowerName.includes('api') || lowerName.includes('server')) return <Server className="w-5 h-5" />
    if (lowerName.includes('db') || lowerName.includes('data')) return <Database className="w-5 h-5" />
    if (lowerName.includes('web')) return <Globe className="w-5 h-5" />
    if (lowerName.includes('auth') || lowerName.includes('security')) return <Shield className="w-5 h-5" />
    if (lowerName.includes('cache') || lowerName.includes('redis')) return <Zap className="w-5 h-5" />
    return <Server className="w-5 h-5" />
  }

  const getProgressColor = (value: number) => {
    if (value >= 90) return 'bg-red-500'
    if (value >= 70) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-120px)]">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    )
  }

  const tabs = [
    { key: 'overview' as const, label: '总览', icon: Activity },
    { key: 'services' as const, label: '服务状态', icon: Server },
    { key: 'alerts' as const, label: '告警中心', icon: AlertTriangle },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">系统监控</h2>
          <p className="text-gray-400 mt-1">实时监控系统运行状态和性能指标</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            最后更新: {format(new Date(), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}
          </span>
          <Button variant="secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
            刷新
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl w-fit">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200',
                activeTab === tab.key
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'overview' && metrics && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Cpu className="w-5 h-5 text-blue-400" />
                </div>
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full flex items-center gap-1',
                  metrics.cpu > 80 ? 'bg-red-500/20 text-red-400' : metrics.cpu > 60 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'
                )}>
                  {metrics.cpu > 80 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {metrics.cpu > 80 ? '偏高' : '正常'}
                </span>
              </div>
              <p className="text-sm text-gray-400">CPU 使用率</p>
              <p className="text-3xl font-bold text-white mt-1">{metrics.cpu.toFixed(1)}%</p>
              <div className="mt-4 h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-500', getProgressColor(metrics.cpu))}
                  style={{ width: `${metrics.cpu}%` }}
                />
              </div>
            </div>

            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <HardDrive className="w-5 h-5 text-green-400" />
                </div>
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full flex items-center gap-1',
                  metrics.memory > 85 ? 'bg-red-500/20 text-red-400' : metrics.memory > 70 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'
                )}>
                  {metrics.memory > 85 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {metrics.memory > 85 ? '偏高' : '正常'}
                </span>
              </div>
              <p className="text-sm text-gray-400">内存使用率</p>
              <p className="text-3xl font-bold text-white mt-1">{metrics.memory.toFixed(1)}%</p>
              <div className="mt-4 h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-500', getProgressColor(metrics.memory))}
                  style={{ width: `${metrics.memory}%` }}
                />
              </div>
            </div>

            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Wifi className="w-5 h-5 text-yellow-400" />
                </div>
                <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  活跃
                </span>
              </div>
              <p className="text-sm text-gray-400">网络流量</p>
              <p className="text-3xl font-bold text-white mt-1">{metrics.network.toFixed(1)} <span className="text-lg font-normal text-gray-400">MB/s</span></p>
              <div className="mt-4 h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-yellow-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(metrics.network * 5, 100)}%` }}
                />
              </div>
            </div>

            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                  <Database className="w-5 h-5 text-purple-400" />
                </div>
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full flex items-center gap-1',
                  metrics.disk > 90 ? 'bg-red-500/20 text-red-400' : metrics.disk > 75 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'
                )}>
                  {metrics.disk > 90 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {metrics.disk > 90 ? '偏高' : '正常'}
                </span>
              </div>
              <p className="text-sm text-gray-400">磁盘使用率</p>
              <p className="text-3xl font-bold text-white mt-1">{metrics.disk.toFixed(1)}%</p>
              <div className="mt-4 h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-500', getProgressColor(metrics.disk))}
                  style={{ width: `${metrics.disk}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="glass-card p-6">
              <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-blue-400" />
                CPU 趋势
              </h3>
              <div ref={(el) => { if (el) cpuChartRef[0] = el }} className="h-48" />
            </div>
            <div className="glass-card p-6">
              <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-green-400" />
                内存趋势
              </h3>
              <div ref={(el) => { if (el) memoryChartRef[0] = el }} className="h-48" />
            </div>
            <div className="glass-card p-6">
              <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-yellow-400" />
                网络趋势
              </h3>
              <div ref={(el) => { if (el) networkChartRef[0] = el }} className="h-48" />
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2">
              <Server className="w-4 h-4 text-purple-400" />
              服务状态
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {services.slice(0, 8).map((service) => {
                const Icon = getServiceIcon(service.name)
                return (
                  <div
                    key={service.id}
                    className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center',
                        service.status === 'healthy' ? 'bg-green-500/20 text-green-400' :
                        service.status === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-red-500/20 text-red-400'
                      )}>
                        {Icon}
                      </div>
                      {getStatusIcon(service.status)}
                    </div>
                    <h4 className="text-sm font-medium text-white">{service.name}</h4>
                    <p className="text-xs text-gray-400 mt-1">
                      {service.status === 'healthy' ? '运行正常' : service.status === 'warning' ? '性能下降' : '服务异常'}
                    </p>
                    {service.responseTime !== undefined && (
                      <p className="text-xs text-gray-500 mt-2">
                        响应时间: {service.responseTime}ms
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}

      {activeTab === 'services' && (
        <div className="glass-card p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">服务名称</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">状态</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">响应时间</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">CPU 使用率</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">内存使用率</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">最后心跳</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">操作</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center',
                          service.status === 'healthy' ? 'bg-green-500/20 text-green-400' :
                          service.status === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-red-500/20 text-red-400'
                        )}>
                          {getServiceIcon(service.name)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{service.name}</p>
                          <p className="text-xs text-gray-400">{service.version}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status={service.status} />
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-sm text-gray-300">{service.responseTime}ms</span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={cn('h-full rounded-full', getProgressColor(service.cpu))}
                            style={{ width: `${service.cpu}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-300 w-12">{service.cpu.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={cn('h-full rounded-full', getProgressColor(service.memory))}
                            style={{ width: `${service.memory}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-300 w-12">{service.memory.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-sm text-gray-300">
                        {format(new Date(service.lastHeartbeat), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <button className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'alerts' && (
        <div className="space-y-4">
          {alerts.length === 0 ? (
            <div className="glass-card p-12 text-center">
              <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
              <p className="text-lg font-medium text-white">暂无告警</p>
              <p className="text-gray-400 mt-2">所有系统运行正常</p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  'glass-card p-6 border-l-4',
                  alert.severity === 'critical' ? 'border-red-500' :
                  alert.severity === 'warning' ? 'border-yellow-500' :
                  'border-blue-500'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0',
                      alert.severity === 'critical' ? 'bg-red-500/20 text-red-400' :
                      alert.severity === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-blue-500/20 text-blue-400'
                    )}>
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <h4 className="text-lg font-medium text-white">{alert.title}</h4>
                        <span className={cn(
                          'text-xs px-2 py-1 rounded-full',
                          alert.severity === 'critical' ? 'bg-red-500/20 text-red-400' :
                          alert.severity === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-blue-500/20 text-blue-400'
                        )}>
                          {alert.severity === 'critical' ? '严重' : alert.severity === 'warning' ? '警告' : '提示'}
                        </span>
                      </div>
                      <p className="text-gray-400 mt-2">{alert.message}</p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <Server className="w-4 h-4" />
                          {alert.serviceName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {format(new Date(alert.createdAt), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {alert.status === 'active' && (
                      <>
                        <Button variant="secondary" size="sm">
                          查看详情
                        </Button>
                        <Button size="sm">
                          处理
                        </Button>
                      </>
                    )}
                    {alert.status === 'acknowledged' && (
                      <span className="text-sm text-yellow-400">处理中</span>
                    )}
                    {alert.status === 'resolved' && (
                      <span className="text-sm text-green-400 flex items-center gap-1">
                        <CheckCircle className="w-4 h-4" />
                        已解决
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
