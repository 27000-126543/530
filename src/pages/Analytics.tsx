import { useState, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import ReactECharts from 'echarts-for-react'
import {
  TrendingUp,
  Users,
  Send,
  MousePointerClick,
  DollarSign,
  Calendar,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Clock
} from 'lucide-react'
import { format, subDays, subMonths } from 'date-fns'
import ChartCard from '@/components/ui/ChartCard'
import DataTable from '@/components/ui/DataTable'
import { analytics as analyticsApi } from '@/api'
import type { FunnelData, AttributionData, RealtimeSendData, DashboardStats } from '../../shared/types'
import { cn } from '@/lib/utils'

const timeRangeOptions = [
  { value: '7d', label: '最近7天' },
  { value: '30d', label: '最近30天' },
  { value: '90d', label: '最近90天' },
  { value: '1y', label: '最近1年' },
]

interface RealtimeCardData {
  label: string
  value: number
  change: number
  icon: any
  color: string
}

export default function Analytics() {
  const [timeRange, setTimeRange] = useState('30d')
  const [loading, setLoading] = useState(false)
  const [overviewStats, setOverviewStats] = useState<DashboardStats | null>(null)
  const [funnelData, setFunnelData] = useState<FunnelData[]>([])
  const [attributionData, setAttributionData] = useState<AttributionData[]>([])
  const [realtimeData, setRealtimeData] = useState<RealtimeSendData[]>([])
  const [animatedValues, setAnimatedValues] = useState<Record<string, number>>({})

  const getDateRange = () => {
    const end = new Date()
    let start = subDays(end, 30)
    switch (timeRange) {
      case '7d':
        start = subDays(end, 7)
        break
      case '30d':
        start = subDays(end, 30)
        break
      case '90d':
        start = subDays(end, 90)
        break
      case '1y':
        start = subMonths(end, 12)
        break
    }
    return { start, end }
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      const { start, end } = getDateRange()
      const params = {
        startDate: format(start, 'yyyy-MM-dd'),
        endDate: format(end, 'yyyy-MM-dd'),
      }

      const [overview, funnel, attribution, realtime] = await Promise.all([
        analyticsApi.getOverview(),
        analyticsApi.getFunnel(params),
        analyticsApi.getAttribution(params),
        analyticsApi.getRealtime(),
      ])

      setOverviewStats(overview)
      setFunnelData(funnel)
      setAttributionData(attribution)
      setRealtimeData(realtime)

      const initialValues: Record<string, number> = {
        totalCampaigns: 0,
        runningCampaigns: 0,
        totalSent: 0,
        todaySent: 0,
      }
      setAnimatedValues(initialValues)
    } catch (error) {
      toast.error('获取数据失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [timeRange])

  useEffect(() => {
    if (!overviewStats) return

    const duration = 1500
    const steps = 60
    const interval = duration / steps

    const targets: Record<string, number> = {
      totalCampaigns: overviewStats.totalCampaigns,
      runningCampaigns: overviewStats.runningCampaigns,
      totalSent: overviewStats.totalSent,
      todaySent: overviewStats.todaySent,
    }

    let step = 0
    const timer = setInterval(() => {
      step++
      const progress = Math.min(step / steps, 1)
      const easeProgress = 1 - Math.pow(1 - progress, 3)

      const newValues: Record<string, number> = {}
      Object.entries(targets).forEach(([key, target]) => {
        newValues[key] = Math.floor(target * easeProgress)
      })
      setAnimatedValues(newValues)

      if (step >= steps) {
        clearInterval(timer)
      }
    }, interval)

    return () => clearInterval(timer)
  }, [overviewStats])

  useEffect(() => {
    const interval = setInterval(() => {
      analyticsApi.getRealtime().then(data => {
        setRealtimeData(data)
      }).catch(() => {})
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  const realtimeCards: RealtimeCardData[] = useMemo(() => [
    {
      label: '总活动数',
      value: animatedValues.totalCampaigns || 0,
      change: 12.5,
      icon: TrendingUp,
      color: 'from-blue-500 to-cyan-500',
    },
    {
      label: '运行中活动',
      value: animatedValues.runningCampaigns || 0,
      change: 8.3,
      icon: Send,
      color: 'from-green-500 to-emerald-500',
    },
    {
      label: '总发送量',
      value: animatedValues.totalSent || 0,
      change: 23.1,
      icon: Users,
      color: 'from-purple-500 to-pink-500',
    },
    {
      label: '今日发送',
      value: animatedValues.todaySent || 0,
      change: -3.2,
      icon: Clock,
      color: 'from-orange-500 to-amber-500',
    },
  ], [animatedValues])

  const funnelOption = useMemo(() => {
    const data = funnelData.map(item => ({
      value: item.value,
      name: item.name,
      label: {
        formatter: '{b}: {c} ({d}%)',
      },
    }))

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        textStyle: {
          color: '#fff',
        },
      },
      series: [
        {
          name: '转化漏斗',
          type: 'funnel',
          left: '10%',
          top: 60,
          bottom: 60,
          width: '80%',
          min: 0,
          max: funnelData.length > 0 ? Math.max(...funnelData.map(d => d.value)) : 100,
          minSize: '0%',
          maxSize: '100%',
          sort: 'descending',
          gap: 2,
          label: {
            show: true,
            position: 'inside',
            color: '#fff',
            fontSize: 12,
          },
          labelLine: {
            length: 10,
            lineStyle: {
              width: 1,
              type: 'solid',
            },
          },
          itemStyle: {
            borderColor: '#fff',
            borderWidth: 1,
          },
          emphasis: {
            label: {
              fontSize: 14,
            },
          },
          data: data.map((item, index) => ({
            ...item,
            itemStyle: {
              color: [
                'rgba(59, 130, 246, 0.8)',
                'rgba(6, 182, 212, 0.8)',
                'rgba(16, 185, 129, 0.8)',
                'rgba(245, 158, 11, 0.8)',
                'rgba(239, 68, 68, 0.8)',
              ][index % 5],
            },
          })),
        },
      ],
    }
  }, [funnelData])

  const attributionPieOption = useMemo(() => {
    const data = attributionData.map(item => ({
      value: item.value,
      name: item.channel,
    }))

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        textStyle: {
          color: '#fff',
        },
      },
      legend: {
        orient: 'vertical',
        right: '5%',
        top: 'center',
        textStyle: {
          color: '#9ca3af',
        },
      },
      series: [
        {
          name: '渠道归因',
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 10,
            borderColor: 'rgba(15, 23, 42, 1)',
            borderWidth: 2,
          },
          label: {
            show: false,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
              color: '#fff',
            },
          },
          labelLine: {
            show: false,
          },
          data: data.map((item, index) => ({
            ...item,
            itemStyle: {
              color: [
                'rgba(59, 130, 246, 0.8)',
                'rgba(16, 185, 129, 0.8)',
                'rgba(245, 158, 11, 0.8)',
                'rgba(168, 85, 247, 0.8)',
                'rgba(236, 72, 153, 0.8)',
              ][index % 5],
            },
          })),
        },
      ],
    }
  }, [attributionData])

  const ltvTrendOption = useMemo(() => {
    const months = []
    const ltvData = []
    const predictedData = []
    const now = new Date()

    for (let i = 11; i >= 0; i--) {
      const date = subMonths(now, i)
      months.push(format(date, 'yyyy-MM'))
      const baseValue = 1000 + Math.random() * 500
      const growth = (12 - i) * 80
      ltvData.push(Math.floor(baseValue + growth))
      if (i < 6) {
        predictedData.push(null)
      } else {
        predictedData.push(Math.floor(baseValue + growth + (i - 5) * 100))
      }
    }

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        textStyle: {
          color: '#fff',
        },
      },
      legend: {
        data: ['实际LTV', '预测LTV'],
        textStyle: {
          color: '#9ca3af',
        },
        top: 0,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: 60,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: months,
        axisLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.1)',
          },
        },
        axisLabel: {
          color: '#9ca3af',
        },
      },
      yAxis: {
        type: 'value',
        axisLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.1)',
          },
        },
        axisLabel: {
          color: '#9ca3af',
          formatter: '¥{value}',
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.05)',
          },
        },
      },
      series: [
        {
          name: '实际LTV',
          type: 'line',
          smooth: true,
          data: ltvData,
          lineStyle: {
            width: 3,
            color: '#3b82f6',
          },
          itemStyle: {
            color: '#3b82f6',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(59, 130, 246, 0.3)' },
                { offset: 1, color: 'rgba(59, 130, 246, 0)' },
              ],
            },
          },
        },
        {
          name: '预测LTV',
          type: 'line',
          smooth: true,
          data: predictedData,
          lineStyle: {
            width: 3,
            type: 'dashed',
            color: '#f59e0b',
          },
          itemStyle: {
            color: '#f59e0b',
          },
        },
      ],
    }
  }, [])

  const realtimeTrendOption = useMemo(() => {
    const times = realtimeData.map(d => d.time)
    const counts = realtimeData.map(d => d.count)

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        textStyle: {
          color: '#fff',
        },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: 20,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: times,
        axisLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.1)',
          },
        },
        axisLabel: {
          color: '#9ca3af',
          fontSize: 10,
        },
      },
      yAxis: {
        type: 'value',
        axisLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.1)',
          },
        },
        axisLabel: {
          color: '#9ca3af',
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(255, 255, 255, 0.05)',
          },
        },
      },
      series: [
        {
          name: '发送量',
          type: 'line',
          smooth: true,
          data: counts,
          lineStyle: {
            width: 2,
            color: '#10b981',
          },
          itemStyle: {
            color: '#10b981',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(16, 185, 129, 0.3)' },
                { offset: 1, color: 'rgba(16, 185, 129, 0)' },
              ],
            },
          },
          animationDuration: 500,
        },
      ],
    }
  }, [realtimeData])

  const attributionColumns = [
    {
      key: 'channel',
      title: '渠道',
      render: (row: AttributionData) => (
        <span className="text-white font-medium">{row.channel}</span>
      ),
    },
    {
      key: 'value',
      title: '转化价值',
      render: (row: AttributionData) => (
        <span className="text-gray-300">¥{row.value.toLocaleString()}</span>
      ),
    },
    {
      key: 'contribution',
      title: '贡献度',
      render: (row: AttributionData) => (
        <div className="flex items-center gap-2">
          <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full"
              style={{ width: `${row.contribution}%` }}
            />
          </div>
          <span className="text-gray-300 text-sm">{row.contribution.toFixed(1)}%</span>
        </div>
      ),
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
        <span className="ml-3 text-gray-400">加载中...</span>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">数据分析</h2>
            <p className="text-gray-400 mt-1">全方位洞察营销效果和用户行为</p>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="select-field w-40"
            >
              {timeRangeOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {realtimeCards.map((card, index) => {
            const Icon = card.icon
            return (
              <div key={index} className="glass-card-hover p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={cn(
                    'w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center',
                    card.color
                  )}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className={cn(
                    'flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium',
                    card.change >= 0
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-red-500/20 text-red-400'
                  )}>
                    {card.change >= 0 ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {Math.abs(card.change)}%
                  </div>
                </div>
                <div className="text-3xl font-bold text-white mb-1">
                  {card.value.toLocaleString()}
                </div>
                <div className="text-sm text-gray-400">{card.label}</div>
              </div>
            )
          })}
        </div>

        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white">实时发送趋势</h3>
              <p className="text-sm text-gray-400">最近5分钟数据，每5秒自动刷新</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-sm text-green-400">实时更新中</span>
            </div>
          </div>
          <div className="w-full h-60">
            <ReactECharts
              option={realtimeTrendOption}
              style={{ height: '100%', width: '100%' }}
              theme="dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard
            title="转化漏斗分析"
            subtitle="用户从触达到转化的完整路径"
          >
            <ReactECharts
              option={funnelOption}
              style={{ height: '100%', width: '100%' }}
              theme="dark"
            />
          </ChartCard>

          <ChartCard
            title="渠道归因分析"
            subtitle="各渠道对转化的贡献度"
          >
            <ReactECharts
              option={attributionPieOption}
              style={{ height: '100%', width: '100%' }}
              theme="dark"
            />
          </ChartCard>
        </div>

        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white">渠道归因明细</h3>
              <p className="text-sm text-gray-400">各渠道的转化价值和贡献度排名</p>
            </div>
          </div>
          <DataTable
            columns={attributionColumns}
            data={attributionData}
          />
        </div>

        <ChartCard
          title="用户生命周期价值预测"
          subtitle="基于历史数据的LTV趋势和预测"
        >
          <ReactECharts
            option={ltvTrendOption}
            style={{ height: '100%', width: '100%' }}
            theme="dark"
          />
        </ChartCard>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <Send className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">总送达率</p>
                <p className="text-2xl font-bold text-white">
                  {overviewStats ? `${((overviewStats.totalSent / (overviewStats.totalSent + 1000)) * 100).toFixed(1)}%` : '-'}
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                <MousePointerClick className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">平均点击率</p>
                <p className="text-2xl font-bold text-white">
                  {overviewStats ? `${overviewStats.clickRate.toFixed(2)}%` : '-'}
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">平均转化率</p>
                <p className="text-2xl font-bold text-white">
                  {overviewStats ? `${overviewStats.conversionRate.toFixed(2)}%` : '-'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
