import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Play,
  Pause,
  Plus,
  Edit,
  Trash2,
  Clock,
  Calendar,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreHorizontal,
  AlertCircle,
  CheckCircle,
  Zap
} from 'lucide-react'
import { format } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { scheduler as schedulerApi } from '@/api'
import type { ScheduledJob, JobStatus, JobType } from '../../shared/types'
import { cn } from '@/lib/utils'

const jobSchema = z.object({
  name: z.string().min(1, '任务名称不能为空'),
  type: z.enum(['scheduled', 'triggered', 'api', 'data_sync'], {
    required_error: '请选择任务类型'
  }),
  cronExpression: z.string().optional(),
  config: z.object({
    campaignId: z.string().optional(),
    triggerCondition: z.string().optional(),
    apiEndpoint: z.string().optional(),
    syncSource: z.string().optional(),
    syncTarget: z.string().optional(),
  }).optional()
})

type JobFormData = z.infer<typeof jobSchema>

const typeOptions: { value: JobType; label: string; icon: any; color: string }[] = [
  { value: 'scheduled', label: '定时任务', icon: Calendar, color: 'bg-blue-500/20 text-blue-400' },
  { value: 'triggered', label: '触发任务', icon: Zap, color: 'bg-yellow-500/20 text-yellow-400' },
  { value: 'api', label: 'API 任务', icon: MoreHorizontal, color: 'bg-green-500/20 text-green-400' },
  { value: 'data_sync', label: '数据同步', icon: RefreshCw, color: 'bg-purple-500/20 text-purple-400' },
]

const getTypeInfo = (type: JobType) => {
  return typeOptions.find(opt => opt.value === type) || typeOptions[0]
}

const cronPresets = [
  { label: '每分钟', value: '* * * * *' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每天 0 点', value: '0 0 * * *' },
  { label: '每天 9 点', value: '0 9 * * *' },
  { label: '每周一 9 点', value: '0 9 * * 1' },
  { label: '每月 1 号 0 点', value: '0 0 1 * *' },
]

export default function Scheduler() {
  const [jobs, setJobs] = useState<ScheduledJob[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [logModalOpen, setLogModalOpen] = useState(false)
  const [editingJob, setEditingJob] = useState<ScheduledJob | null>(null)
  const [selectedJob, setSelectedJob] = useState<ScheduledJob | null>(null)
  const [logs, setLogs] = useState<Array<{ id: string; time: string; status: string; message: string }>>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      name: '',
      type: 'scheduled',
      cronExpression: '0 9 * * *',
      config: {}
    }
  })

  const selectedType = watch('type')

  const fetchJobs = async () => {
    setLoading(true)
    try {
      const result = await schedulerApi.getList({ page, pageSize })
      setJobs(result.list)
      setTotal(result.total)
    } catch (error) {
      toast.error('获取任务列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchJobs()
  }, [page])

  const handleCreate = () => {
    setEditingJob(null)
    reset({
      name: '',
      type: 'scheduled',
      cronExpression: '0 9 * * *',
      config: {}
    })
    setModalOpen(true)
  }

  const handleEdit = (job: ScheduledJob) => {
    setEditingJob(job)
    reset({
      name: job.name,
      type: job.type,
      cronExpression: job.cronExpression,
      config: job.config as any
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除该任务吗？')) return
    setProcessingId(id)
    try {
      await schedulerApi.delete(id)
      toast.success('删除成功')
      fetchJobs()
    } catch (error) {
      toast.error('删除失败')
    } finally {
      setProcessingId(null)
    }
  }

  const handleExecute = async (job: ScheduledJob) => {
    setProcessingId(job.id)
    try {
      await schedulerApi.execute(job.id)
      toast.success('任务已执行')
      fetchJobs()
    } catch (error) {
      toast.error('执行失败')
    } finally {
      setProcessingId(null)
    }
  }

  const handlePause = async (job: ScheduledJob) => {
    setProcessingId(job.id)
    try {
      await schedulerApi.pause(job.id)
      toast.success('任务已暂停')
      fetchJobs()
    } catch (error) {
      toast.error('暂停失败')
    } finally {
      setProcessingId(null)
    }
  }

  const handleViewLogs = async (job: ScheduledJob) => {
    setSelectedJob(job)
    setLogModalOpen(true)
    setLogsLoading(true)
    try {
      const result = await schedulerApi.getLogs(job.id)
      setLogs(result)
    } catch (error) {
      toast.error('获取日志失败')
    } finally {
      setLogsLoading(false)
    }
  }

  const onSubmit = async (data: JobFormData) => {
    try {
      if (editingJob) {
        await schedulerApi.update(editingJob.id, data as any)
        toast.success('任务更新成功')
      } else {
        await schedulerApi.create({
          ...data,
          createdBy: 'user-1',
          status: 'active'
        } as any)
        toast.success('任务创建成功')
      }
      setModalOpen(false)
      fetchJobs()
    } catch (error) {
      toast.error(editingJob ? '更新任务失败' : '创建任务失败')
    }
  }

  const columns = [
    {
      key: 'name',
      title: '任务名称',
      render: (row: ScheduledJob) => {
        const typeInfo = getTypeInfo(row.type)
        const TypeIcon = typeInfo.icon
        return (
          <div className="flex items-center gap-3">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', typeInfo.color)}>
              <TypeIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="font-medium text-white">{row.name}</div>
              <div className="text-xs text-gray-400">{typeInfo.label}</div>
            </div>
          </div>
        )
      }
    },
    {
      key: 'status',
      title: '状态',
      render: (row: ScheduledJob) => <StatusBadge status={row.status} />
    },
    {
      key: 'cron',
      title: '调度规则',
      render: (row: ScheduledJob) => (
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-gray-500" />
          <code className="text-sm text-cyan-400 bg-cyan-500/10 px-2 py-1 rounded">
            {row.cronExpression || '-'}
          </code>
        </div>
      )
    },
    {
      key: 'lastRun',
      title: '上次运行',
      render: (row: ScheduledJob) => (
        <span className="text-gray-300">
          {row.lastRunAt ? format(new Date(row.lastRunAt), 'yyyy-MM-dd HH:mm', { locale: zhCN }) : '-'}
        </span>
      )
    },
    {
      key: 'nextRun',
      title: '下次运行',
      render: (row: ScheduledJob) => (
        <span className="text-gray-300">
          {row.nextRunAt ? format(new Date(row.nextRunAt), 'yyyy-MM-dd HH:mm', { locale: zhCN }) : '-'}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: ScheduledJob) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleViewLogs(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="查看日志"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          <button
            onClick={() => row.status === 'paused' ? handleExecute(row) : handlePause(row)}
            disabled={processingId === row.id}
            className={cn(
              'p-2 rounded-lg transition-colors',
              processingId === row.id
                ? 'text-gray-600 cursor-not-allowed'
                : row.status === 'paused'
                ? 'text-gray-400 hover:text-green-400 hover:bg-green-500/10'
                : 'text-gray-400 hover:text-yellow-400 hover:bg-yellow-500/10'
            )}
            title={row.status === 'paused' ? '启动' : '暂停'}
          >
            {processingId === row.id ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : row.status === 'paused' ? (
              <Play className="w-4 h-4" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => handleEdit(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="编辑"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(row.id)}
            disabled={processingId === row.id}
            className={cn(
              'p-2 rounded-lg transition-colors',
              processingId === row.id
                ? 'text-gray-600 cursor-not-allowed'
                : 'text-gray-400 hover:text-red-400 hover:bg-red-500/10'
            )}
            title="删除"
          >
            {processingId === row.id ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        </div>
      )
    }
  ]

  const totalPages = Math.ceil(total / pageSize)

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-400" />
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-red-400" />
      case 'running':
        return <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
      default:
        return <Clock className="w-4 h-4 text-gray-400" />
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-120px)]">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">调度中心</h2>
            <p className="text-gray-400 mt-1">管理定时任务和调度配置</p>
          </div>
          <Button onClick={handleCreate}>
            <Plus className="w-4 h-4" />
            新建任务
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">运行中</p>
                <p className="text-2xl font-bold text-white">
                  {jobs.filter(j => j.status === 'active').length}
                </p>
              </div>
            </div>
          </div>
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                <Pause className="w-5 h-5 text-yellow-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">已暂停</p>
                <p className="text-2xl font-bold text-white">
                  {jobs.filter(j => j.status === 'paused').length}
                </p>
              </div>
            </div>
          </div>
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">已完成</p>
                <p className="text-2xl font-bold text-white">
                  {jobs.filter(j => j.status === 'completed').length}
                </p>
              </div>
            </div>
          </div>
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">执行失败</p>
                <p className="text-2xl font-bold text-white">
                  {jobs.filter(j => j.status === 'failed').length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <DataTable
            columns={columns}
            data={jobs}
            loading={loading}
          />

          {!loading && total > 0 && (
            <div className="flex items-center justify-between mt-6 pt-6 border-t border-white/10">
              <span className="text-sm text-gray-400">
                共 {total} 条记录，第 {page} / {totalPages} 页
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className={cn(
                    'p-2 rounded-lg transition-colors',
                    page === 1
                      ? 'text-gray-600 cursor-not-allowed'
                      : 'text-gray-400 hover:text-white hover:bg-white/10'
                  )}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const pageNum = Math.max(1, Math.min(page - 2, totalPages - 4)) + i
                  if (pageNum > totalPages) return null
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={cn(
                        'w-10 h-10 rounded-lg text-sm font-medium transition-colors',
                        page === pageNum
                          ? 'bg-blue-500 text-white'
                          : 'text-gray-400 hover:text-white hover:bg-white/10'
                      )}
                    >
                      {pageNum}
                    </button>
                  )
                })}
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className={cn(
                    'p-2 rounded-lg transition-colors',
                    page === totalPages
                      ? 'text-gray-600 cursor-not-allowed'
                      : 'text-gray-400 hover:text-white hover:bg-white/10'
                  )}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingJob ? '编辑任务' : '新建任务'}
        className="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              取消
            </Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingJob ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                任务名称 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className={cn('input-field', errors.name && 'border-red-500/50')}
                placeholder="请输入任务名称"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-400">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                任务类型 <span className="text-red-400">*</span>
              </label>
              <select
                {...register('type')}
                className={cn('select-field', errors.type && 'border-red-500/50')}
              >
                {typeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {errors.type && (
                <p className="mt-1 text-sm text-red-400">{errors.type.message}</p>
              )}
            </div>
          </div>

          {selectedType === 'scheduled' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Cron 表达式
              </label>
              <div className="space-y-3">
                <input
                  type="text"
                  {...register('cronExpression')}
                  className="input-field font-mono"
                  placeholder="0 9 * * *"
                />
                <div className="flex flex-wrap gap-2">
                  {cronPresets.map(preset => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => reset({ ...watch(), cronExpression: preset.value })}
                      className="px-3 py-1 text-xs rounded-full bg-white/10 text-gray-300 hover:bg-white/20 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedType === 'triggered' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                触发条件
              </label>
              <textarea
                {...register('config.triggerCondition')}
                className="input-field min-h-[80px] resize-none"
                placeholder="请输入触发条件描述"
              />
            </div>
          )}

          {selectedType === 'api' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                API 端点
              </label>
              <input
                type="text"
                {...register('config.apiEndpoint')}
                className="input-field"
                placeholder="https://api.example.com/webhook"
              />
            </div>
          )}

          {selectedType === 'data_sync' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  数据源
                </label>
                <input
                  type="text"
                  {...register('config.syncSource')}
                  className="input-field"
                  placeholder="MySQL, PostgreSQL, etc."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  同步目标
                </label>
                <input
                  type="text"
                  {...register('config.syncTarget')}
                  className="input-field"
                  placeholder="Elasticsearch, Redis, etc."
                />
              </div>
            </div>
          )}
        </form>
      </Modal>

      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title={`执行日志 - ${selectedJob?.name}`}
        className="max-w-2xl"
      >
        {logsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            <span className="ml-3 text-gray-400">加载中...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            暂无执行日志
          </div>
        ) : (
          <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-thin">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {getStatusIcon(log.status)}
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white">
                        {log.status === 'success' ? '执行成功' : log.status === 'failed' ? '执行失败' : '执行中'}
                      </span>
                      <span className="text-xs text-gray-500">
                        {format(new Date(log.time), 'yyyy-MM-dd HH:mm:ss', { locale: zhCN })}
                      </span>
                    </div>
                    <p className="text-sm text-gray-400 mt-1">{log.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
