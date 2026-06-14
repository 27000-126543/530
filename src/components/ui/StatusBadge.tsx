import { cn } from '@/lib/utils'

type StatusType = 'active' | 'inactive' | 'pending' | 'error' | 'running' | 'stopped' | 'draft' | 'approved' | 'rejected' | 'warmup' | 'paused' | 'completed' | 'calculating' | 'ready' | 'failed' | 'disabled' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'healthy' | 'warning' | 'critical'

interface StatusBadgeProps {
  status: StatusType
  text?: string
  className?: string
}

const statusTextMap: Record<StatusType, string> = {
  active: '活跃',
  inactive: '未激活',
  pending: '待处理',
  error: '错误',
  running: '运行中',
  stopped: '已停止',
  draft: '草稿',
  approved: '已通过',
  rejected: '已拒绝',
  warmup: '预热中',
  paused: '已暂停',
  completed: '已完成',
  calculating: '计算中',
  ready: '就绪',
  failed: '失败',
  disabled: '禁用',
  sent: '已发送',
  delivered: '已送达',
  opened: '已打开',
  clicked: '已点击',
  healthy: '健康',
  warning: '警告',
  critical: '严重'
}

export default function StatusBadge({ status, text, className }: StatusBadgeProps) {
  const displayText = text || statusTextMap[status] || status

  return (
    <span className={cn('status-badge', `status-badge-${status}`, className)}>
      <span className={cn(
        'w-1.5 h-1.5 rounded-full mr-2',
        status === 'active' && 'bg-green-400 animate-pulse',
        status === 'running' && 'bg-blue-400 animate-pulse',
        status === 'inactive' && 'bg-gray-400',
        status === 'pending' && 'bg-yellow-400',
        status === 'error' && 'bg-red-400',
        status === 'stopped' && 'bg-orange-400',
        status === 'draft' && 'bg-slate-400',
        status === 'approved' && 'bg-emerald-400',
        status === 'rejected' && 'bg-rose-400',
        status === 'warmup' && 'bg-cyan-400 animate-pulse',
        status === 'paused' && 'bg-amber-400',
        status === 'completed' && 'bg-emerald-400',
        status === 'calculating' && 'bg-blue-400 animate-pulse',
        status === 'ready' && 'bg-green-400',
        status === 'failed' && 'bg-red-400',
        status === 'disabled' && 'bg-gray-500',
        status === 'sent' && 'bg-blue-400',
        status === 'delivered' && 'bg-cyan-400',
        status === 'opened' && 'bg-emerald-400',
        status === 'clicked' && 'bg-purple-400',
        status === 'healthy' && 'bg-green-400 animate-pulse',
        status === 'warning' && 'bg-yellow-400',
        status === 'critical' && 'bg-red-400 animate-pulse'
      )} />
      {displayText}
    </span>
  )
}
