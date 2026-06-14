import { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Users,
  Send,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  AlertCircle,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { analytics, campaigns, approvals } from '@/api';
import type { DashboardStats, RealtimeSendData, Campaign, Approval, ChannelStats } from '../../shared/types.js';
import ChartCard from '@/components/ui/ChartCard';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  trend: number;
  trendLabel: string;
  color: string;
}

function StatCard({ title, value, icon, trend, trendLabel, color }: StatCardProps) {
  const isPositive = trend >= 0;

  return (
    <div className="glass-card-hover p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-400 mb-1">{title}</p>
          <p className="text-3xl font-bold text-white">{value}</p>
          <div className="flex items-center gap-1 mt-2">
            {isPositive ? (
              <TrendingUp className="w-4 h-4 text-green-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-red-400" />
            )}
            <span
              className={cn(
                'text-sm font-medium',
                isPositive ? 'text-green-400' : 'text-red-400'
              )}
            >
              {isPositive ? '+' : ''}
              {trend}%
            </span>
            <span className="text-sm text-gray-500 ml-1">{trendLabel}</span>
          </div>
        </div>
        <div
          className={cn(
            'w-12 h-12 rounded-xl flex items-center justify-center',
            color
          )}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

interface PendingApprovalItemProps {
  approval: Approval;
}

function PendingApprovalItem({ approval }: PendingApprovalItemProps) {
  const typeLabels: Record<string, string> = {
    campaign: '活动审批',
    template: '模板审批',
    budget: '预算审批',
  };

  return (
    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer group">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
          <AlertCircle className="w-5 h-5 text-yellow-400" />
        </div>
        <div>
          <p className="text-sm font-medium text-white">
            {approval.businessData?.name || typeLabels[approval.type] || '待审批事项'}
          </p>
          <p className="text-xs text-gray-400">
            {typeLabels[approval.type] || '审批'} ·{' '}
            {format(new Date(approval.createdAt), 'MM-dd HH:mm', { locale: zhCN })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge status="pending" />
        <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-white transition-colors" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [realtimeData, setRealtimeData] = useState<RealtimeSendData[]>([]);
  const [channelStats, setChannelStats] = useState<ChannelStats[]>([]);
  const [recentCampaigns, setRecentCampaigns] = useState<Campaign[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<Approval[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [overview, realtime, pending, campaignList] = await Promise.all([
          analytics.getOverview(),
          analytics.getRealtime(),
          approvals.getPending(),
          campaigns.getList({ page: 1, pageSize: 5 }),
        ]);

        setStats(overview);
        setRealtimeData(realtime);
        setPendingApprovals(pending);
        setRecentCampaigns(campaignList.list);

        const mockChannelStats: ChannelStats[] = [
          { name: '邮件', value: 45, color: '#3b82f6' },
          { name: '短信', value: 25, color: '#06b6d4' },
          { name: '推送', value: 20, color: '#8b5cf6' },
          { name: '微信', value: 10, color: '#10b981' },
        ];
        setChannelStats(mockChannelStats);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const trendChartOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(15, 23, 42, 0.9)',
      borderColor: 'rgba(255, 255, 255, 0.1)',
      textStyle: {
        color: '#fff',
      },
      formatter: (params: Array<{ name: string; value: number }>) => {
        return `${params[0].name}<br/>发送量: ${params[0].value}`;
      },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: realtimeData.map((d) => d.time),
      axisLine: {
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.1)',
        },
      },
      axisLabel: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 11,
      },
    },
    yAxis: {
      type: 'value',
      axisLine: {
        show: false,
      },
      axisTick: {
        show: false,
      },
      splitLine: {
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.05)',
        },
      },
      axisLabel: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 11,
      },
    },
    series: [
      {
        name: '发送量',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: {
          color: '#3b82f6',
        },
        lineStyle: {
          width: 3,
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#3b82f6' },
              { offset: 1, color: '#06b6d4' },
            ],
          },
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
        data: realtimeData.map((d) => d.count),
      },
    ],
  };

  const pieChartOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(15, 23, 42, 0.9)',
      borderColor: 'rgba(255, 255, 255, 0.1)',
      textStyle: {
        color: '#fff',
      },
      formatter: '{b}: {c}%',
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      textStyle: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
      },
      itemWidth: 12,
      itemHeight: 12,
      itemGap: 16,
    },
    series: [
      {
        name: '渠道分布',
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 8,
          borderColor: 'transparent',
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
          itemStyle: {
            shadowBlur: 20,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)',
          },
        },
        data: channelStats.map((c) => ({
          value: c.value,
          name: c.name,
          itemStyle: { color: c.color },
        })),
      },
    ],
  };

  const barChartOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(15, 23, 42, 0.9)',
      borderColor: 'rgba(255, 255, 255, 0.1)',
      textStyle: {
        color: '#fff',
      },
      axisPointer: {
        type: 'shadow',
      },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true,
    },
    xAxis: {
      type: 'value',
      axisLine: {
        show: false,
      },
      axisTick: {
        show: false,
      },
      splitLine: {
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.05)',
        },
      },
      axisLabel: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 11,
      },
    },
    yAxis: {
      type: 'category',
      data: recentCampaigns.map((c) => c.name.substring(0, 8) + (c.name.length > 8 ? '...' : '')),
      axisLine: {
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.1)',
        },
      },
      axisLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 11,
      },
    },
    series: [
      {
        name: '转化率',
        type: 'bar',
        barWidth: '50%',
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#06b6d4' },
              { offset: 1, color: '#3b82f6' },
            ],
          },
          borderRadius: [0, 4, 4, 0],
        },
        data: recentCampaigns.map(() => Math.floor(Math.random() * 40) + 10),
      },
    ],
  };

  const campaignColumns = [
    {
      key: 'name',
      title: '活动名称',
      render: (row: Record<string, unknown>) => {
        const campaign = row as unknown as Campaign;
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Send className="w-4 h-4 text-blue-400" />
            </div>
            <span className="text-white font-medium">{campaign.name}</span>
          </div>
        );
      },
    },
    {
      key: 'type',
      title: '类型',
      render: (row: Record<string, unknown>) => {
        const campaign = row as unknown as Campaign;
        return (
          <span className="text-gray-400">
            {campaign.type === 'scheduled' ? '定时发送' : campaign.type === 'triggered' ? '触发发送' : '周期发送'}
          </span>
        );
      },
    },
    {
      key: 'status',
      title: '状态',
      render: (row: Record<string, unknown>) => {
        const campaign = row as unknown as Campaign;
        return <StatusBadge status={campaign.status} />;
      },
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row: Record<string, unknown>) => {
        const campaign = row as unknown as Campaign;
        return (
          <span className="text-gray-400">
            {format(new Date(campaign.createdAt), 'yyyy-MM-dd HH:mm', { locale: zhCN })}
          </span>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-120px)]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="总用户数"
          value={stats?.totalUsers?.toLocaleString() || 0}
          icon={<Users className="w-6 h-6 text-blue-400" />}
          trend={12.5}
          trendLabel="较上周"
          color="bg-blue-500/20"
        />
        <StatCard
          title="今日发送量"
          value={stats?.todaySent?.toLocaleString() || 0}
          icon={<Send className="w-6 h-6 text-cyan-400" />}
          trend={8.3}
          trendLabel="较昨日"
          color="bg-cyan-500/20"
        />
        <StatCard
          title="转化率"
          value={`${stats?.conversionRate || 0}%`}
          icon={<TrendingUp className="w-6 h-6 text-emerald-400" />}
          trend={-2.1}
          trendLabel="较上周"
          color="bg-emerald-500/20"
        />
        <StatCard
          title="活跃活动数"
          value={stats?.runningCampaigns || 0}
          icon={<Activity className="w-6 h-6 text-purple-400" />}
          trend={5}
          trendLabel="较上周"
          color="bg-purple-500/20"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="24小时发送趋势"
          subtitle="实时监控消息发送情况"
        >
          <ReactECharts
            option={trendChartOption}
            style={{ height: '100%', width: '100%' }}
            opts={{ renderer: 'canvas' }}
          />
        </ChartCard>
        <ChartCard
          title="渠道分布"
          subtitle="各渠道发送量占比"
        >
          <ReactECharts
            option={pieChartOption}
            style={{ height: '100%', width: '100%' }}
            opts={{ renderer: 'canvas' }}
          />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartCard
            title="活动效果排行"
            subtitle="按转化率排序"
          >
            <ReactECharts
              option={barChartOption}
              style={{ height: '100%', width: '100%' }}
              opts={{ renderer: 'canvas' }}
            />
          </ChartCard>
        </div>

        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white">待审批事项</h3>
              <p className="text-sm text-gray-400 mt-1">需要您处理的审批</p>
            </div>
            {pendingApprovals.length > 0 && (
              <span className="px-2.5 py-1 bg-red-500/20 text-red-400 text-xs font-medium rounded-full">
                {pendingApprovals.length}
              </span>
            )}
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Clock className="w-12 h-12 text-gray-600 mb-3" />
              <p className="text-gray-400">暂无待审批事项</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-thin">
              {pendingApprovals.map((approval) => (
                <PendingApprovalItem key={approval.id} approval={approval} />
              ))}
            </div>
          )}
        </div>
      </div>

      <ChartCard
        title="最近活动"
        subtitle="最新创建的营销活动"
        className="lg:col-span-3"
      >
        <DataTable<Record<string, unknown>>
          columns={campaignColumns}
          data={recentCampaigns as unknown as Record<string, unknown>[]}
          loading={loading}
        />
      </ChartCard>
    </div>
  );
}
