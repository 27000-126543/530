import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Search,
  Plus,
  Eye,
  Edit,
  Play,
  Pause,
  Square,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2
} from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { campaigns as campaignsApi, audiences as audiencesApi, channels as channelsApi } from '@/api'
import type { Campaign, Audience, Channel, CampaignStatus } from '../../shared/types'
import { cn } from '@/lib/utils'

const campaignSchema = z.object({
  name: z.string().min(1, '活动名称不能为空'),
  description: z.string().optional(),
  type: z.enum(['scheduled', 'triggered', 'recurring'], {
    required_error: '请选择活动类型'
  }),
  audienceId: z.string().min(1, '请选择目标用户'),
  startTime: z.string().min(1, '请选择开始时间'),
  endTime: z.string().min(1, '请选择结束时间'),
})

type CampaignFormData = z.infer<typeof campaignSchema>

const statusOptions: { value: CampaignStatus | 'all'; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'draft', label: '草稿' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'warmup', label: '预热中' },
  { value: 'running', label: '运行中' },
  { value: 'paused', label: '已暂停' },
  { value: 'completed', label: '已完成' },
  { value: 'stopped', label: '已停止' },
]

const typeOptions = [
  { value: 'scheduled', label: '定时发送' },
  { value: 'triggered', label: '触发发送' },
  { value: 'recurring', label: '周期发送' },
]

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [audienceList, setAudienceList] = useState<Audience[]>([])
  const [channelList, setChannelList] = useState<Channel[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'all'>('all')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<CampaignFormData>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      name: '',
      description: '',
      type: 'scheduled',
      audienceId: '',
      startTime: '',
      endTime: '',
    }
  })

  const fetchCampaigns = async () => {
    setLoading(true)
    try {
      const params = {
        page,
        pageSize,
        ...(searchKeyword && { keyword: searchKeyword }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
      }

      const result = await campaignsApi.getList(params)
      setCampaigns(result.list)
      setTotal(result.total)
    } catch (error) {
      toast.error('获取活动列表失败')
    } finally {
      setLoading(false)
    }
  }

  const fetchAudiences = async () => {
    try {
      const result = await audiencesApi.getList({ page: 1, pageSize: 100 })
      setAudienceList(result.list)
    } catch (error) {
      toast.error('获取用户分群失败')
    }
  }

  const fetchChannels = async () => {
    try {
      const result = await channelsApi.getList({ page: 1, pageSize: 100 })
      setChannelList(result.list)
    } catch (error) {
      toast.error('获取渠道列表失败')
    }
  }

  useEffect(() => {
    fetchCampaigns()
  }, [page, searchKeyword, statusFilter])

  useEffect(() => {
    fetchAudiences()
    fetchChannels()
  }, [])

  const handleCreate = () => {
    setEditingCampaign(null)
    reset()
    setModalOpen(true)
  }

  const handleEdit = (campaign: Campaign) => {
    setEditingCampaign(campaign)
    reset({
      name: campaign.name,
      description: campaign.description || '',
      type: campaign.type,
      audienceId: campaign.audienceId || '',
      startTime: campaign.startTime.split('T')[0],
      endTime: campaign.endTime.split('T')[0],
    })
    setModalOpen(true)
  }

  const handleView = (campaign: Campaign) => {
    toast.info(`查看活动: ${campaign.name}`)
  }

  const handleStart = async (campaign: Campaign) => {
    try {
      await campaignsApi.start(campaign.id)
      toast.success('活动已启动')
      fetchCampaigns()
    } catch (error) {
      toast.error('启动活动失败')
    }
  }

  const handlePause = async (campaign: Campaign) => {
    try {
      await campaignsApi.pause(campaign.id)
      toast.success('活动已暂停')
      fetchCampaigns()
    } catch (error) {
      toast.error('暂停活动失败')
    }
  }

  const handleStop = async (campaign: Campaign) => {
    if (!confirm('确定要停止该活动吗？停止后无法恢复。')) return
    try {
      await campaignsApi.stop(campaign.id)
      toast.success('活动已停止')
      fetchCampaigns()
    } catch (error) {
      toast.error('停止活动失败')
    }
  }

  const onSubmit = async (data: CampaignFormData) => {
    try {
      if (editingCampaign) {
        await campaignsApi.update(editingCampaign.id, data)
        toast.success('活动更新成功')
      } else {
        await campaignsApi.create({
          ...data,
          organizationId: 'org-1',
          projectId: 'proj-1',
          createdBy: 'user-1',
          flowConfig: [],
          status: 'draft',
        })
        toast.success('活动创建成功')
      }
      setModalOpen(false)
      fetchCampaigns()
    } catch (error) {
      toast.error(editingCampaign ? '更新活动失败' : '创建活动失败')
    }
  }

  const getChannelNames = (campaign: Campaign) => {
    if (!campaign.channels || campaign.channels.length === 0) return '-'
    return campaign.channels
      .map(c => channelList.find(ch => ch.id === c.channelId)?.name || '-')
      .join(', ')
  }

  const columns = [
    {
      key: 'name',
      title: '活动名称',
      render: (row: Campaign) => (
        <div>
          <div className="font-medium text-white">{row.name}</div>
          {row.description && (
            <div className="text-xs text-gray-400 mt-1">{row.description}</div>
          )}
        </div>
      )
    },
    {
      key: 'status',
      title: '状态',
      render: (row: Campaign) => <StatusBadge status={row.status} />
    },
    {
      key: 'channels',
      title: '渠道',
      render: (row: Campaign) => (
        <span className="text-gray-300">{getChannelNames(row)}</span>
      )
    },
    {
      key: 'audience',
      title: '目标用户',
      render: (row: Campaign) => (
        <span className="text-gray-300">
          {row.audience?.name || audienceList.find(a => a.id === row.audienceId)?.name || '-'}
        </span>
      )
    },
    {
      key: 'startTime',
      title: '开始时间',
      render: (row: Campaign) => (
        <span className="text-gray-300">
          {format(new Date(row.startTime), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'endTime',
      title: '结束时间',
      render: (row: Campaign) => (
        <span className="text-gray-300">
          {format(new Date(row.endTime), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: Campaign) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleView(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            title="查看"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleEdit(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="编辑"
          >
            <Edit className="w-4 h-4" />
          </button>
          {row.status === 'paused' && (
            <button
              onClick={() => handleStart(row)}
              className="p-2 rounded-lg text-gray-400 hover:text-green-400 hover:bg-green-500/10 transition-colors"
              title="启动"
            >
              <Play className="w-4 h-4" />
            </button>
          )}
          {row.status === 'running' && (
            <button
              onClick={() => handlePause(row)}
              className="p-2 rounded-lg text-gray-400 hover:text-yellow-400 hover:bg-yellow-500/10 transition-colors"
              title="暂停"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
          {(row.status === 'running' || row.status === 'paused') && (
            <button
              onClick={() => handleStop(row)}
              className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
              title="停止"
            >
              <Square className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ]

  const totalPages = Math.ceil(total / pageSize)

  return (
    <>
      <div className="space-y-6">
        <div className="glass-card p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="搜索活动名称..."
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value)
                    setPage(1)
                  }}
                  className="input-field pl-10 w-full sm:w-64"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as CampaignStatus | 'all')
                    setPage(1)
                  }}
                  className="select-field w-full sm:w-40"
                >
                  {statusOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" />
              创建活动
            </Button>
          </div>
        </div>

        <div className="glass-card p-6">
          <DataTable
            columns={columns}
            data={campaigns}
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
        title={editingCampaign ? '编辑活动' : '创建活动'}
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
              {editingCampaign ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              活动名称 <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              {...register('name')}
              className={cn('input-field', errors.name && 'border-red-500/50')}
              placeholder="请输入活动名称"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              活动描述
            </label>
            <textarea
              {...register('description')}
              className="input-field min-h-[80px] resize-none"
              placeholder="请输入活动描述"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                活动类型 <span className="text-red-400">*</span>
              </label>
              <select
                {...register('type')}
                className={cn('select-field', errors.type && 'border-red-500/50')}
              >
                <option value="">请选择类型</option>
                {typeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {errors.type && (
                <p className="mt-1 text-sm text-red-400">{errors.type.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                目标用户 <span className="text-red-400">*</span>
              </label>
              <select
                {...register('audienceId')}
                className={cn('select-field', errors.audienceId && 'border-red-500/50')}
              >
                <option value="">请选择用户分群</option>
                {audienceList.map(a => (
                  <option key={a.id} value={a.id}>{a.name} ({a.estimatedCount}人)</option>
                ))}
              </select>
              {errors.audienceId && (
                <p className="mt-1 text-sm text-red-400">{errors.audienceId.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                开始时间 <span className="text-red-400">*</span>
              </label>
              <input
                type="date"
                {...register('startTime')}
                className={cn('input-field', errors.startTime && 'border-red-500/50')}
              />
              {errors.startTime && (
                <p className="mt-1 text-sm text-red-400">{errors.startTime.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                结束时间 <span className="text-red-400">*</span>
              </label>
              <input
                type="date"
                {...register('endTime')}
                className={cn('input-field', errors.endTime && 'border-red-500/50')}
              />
              {errors.endTime && (
                <p className="mt-1 text-sm text-red-400">{errors.endTime.message}</p>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
