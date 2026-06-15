import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Search,
  Filter,
  Eye,
  Edit,
  Send,
  History,
  Loader2,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageSquare,
  Bell,
  MessageCircle,
  Bot,
  Link2,
  Share2,
  Smartphone,
  Users,
  Briefcase,
  Zap,
  Phone,
  MessageSquareText,
  Inbox,
} from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { templates as templatesApi } from '@/api'
import type { Template, TemplateVersion, ChannelType, TemplateStatus } from '../../shared/types'
import { cn } from '@/lib/utils'

const TEMPLATE_CHANNEL_TYPES: readonly [ChannelType, ...ChannelType[]] = [
  'email',
  'sms',
  'push',
  'wechat',
  'dingtalk',
  'webhook',
  'other',
]

const templateSchema = z.object({
  name: z.string().min(1, '模板名称不能为空'),
  channelType: z.enum(TEMPLATE_CHANNEL_TYPES),
  category: z.string().min(1, '请选择模板分类'),
  content: z.string().min(1, '模板内容不能为空'),
  variables: z.array(z.object({
    name: z.string().min(1, '变量名不能为空'),
    type: z.enum(['string', 'number', 'date', 'boolean']),
    required: z.boolean(),
    defaultValue: z.any().optional(),
  })).optional(),
})

type TemplateFormData = z.infer<typeof templateSchema>

const channelTypeOptions = [
  { value: 'all', label: '全部渠道', icon: Share2 },
  { value: 'email', label: '邮件', icon: Mail },
  { value: 'sms', label: '短信', icon: MessageSquare },
  { value: 'push', label: '推送通知', icon: Bell },
  { value: 'wechat', label: '微信', icon: MessageCircle },
  { value: 'dingtalk', label: '钉钉', icon: Bot },
  { value: 'webhook', label: 'Webhook', icon: Link2 },
  { value: 'other', label: '其他', icon: Share2 },
]

const statusOptions: { value: TemplateStatus | 'all'; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'draft', label: '草稿' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已拒绝' },
]

const categoryOptions = [
  { value: 'marketing', label: '营销推广' },
  { value: 'notification', label: '通知提醒' },
  { value: 'transaction', label: '事务通知' },
  { value: 'welcome', label: '欢迎邮件' },
  { value: '用户运营', label: '用户运营' },
  { value: '用户关怀', label: '用户关怀' },
  { value: '系统通知', label: '系统通知' },
  { value: '安全验证', label: '安全验证' },
  { value: '服务通知', label: '服务通知' },
  { value: 'other', label: '其他' },
]

const getChannelTypeInfo = (type: ChannelType | 'all') => {
  return channelTypeOptions.find(opt => opt.value === type) || channelTypeOptions[0]
}

const getChannelTypeColorClass = (type: ChannelType): string => {
  const colors: Record<ChannelType, string> = {
    email: 'bg-blue-500/20 text-blue-400',
    sms: 'bg-green-500/20 text-green-400',
    push: 'bg-purple-500/20 text-purple-400',
    wechat: 'bg-green-600/20 text-green-400',
    dingtalk: 'bg-blue-600/20 text-blue-400',
    webhook: 'bg-orange-500/20 text-orange-400',
    other: 'bg-gray-500/20 text-gray-400',
  }
  return colors[type] || colors.other
}

const getChannelTypePlaceholder = (type: ChannelType): string => {
  const placeholders: Record<ChannelType, string> = {
    email: '请输入 HTML 内容或使用 {{变量名}} 插入动态内容，支持 HTML 标签...',
    sms: '请输入短信内容，长度控制在70字以内，使用 {{变量名}} 插入动态内容...',
    push: '请输入推送标题和内容，使用 {{变量名}} 插入动态内容，建议不超过50字...',
    wechat: '请输入微信模板消息内容，支持 Markdown 和 {{变量名}}...',
    dingtalk: '请输入钉钉消息内容，支持 Markdown 格式和 {{变量名}}...',
    webhook: '请输入 Webhook 请求体 (JSON格式)，使用 {{变量名}} 插入动态值...',
    other: '请输入自定义渠道消息内容，使用 {{变量名}}...',
  }
  return placeholders[type] || placeholders.other
}

export default function Templates() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [previewModalOpen, setPreviewModalOpen] = useState(false)
  const [versionModalOpen, setVersionModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null)
  const [versionList, setVersionList] = useState<TemplateVersion[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [previewContent, setPreviewContent] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [channelFilter, setChannelFilter] = useState<ChannelType | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<TemplateStatus | 'all'>('all')
  const [searchKeyword, setSearchKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<TemplateFormData>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: '',
      channelType: 'email',
      category: 'marketing',
      content: '',
      variables: [],
    }
  })

  const selectedChannelType = watch('channelType')

  const fetchTemplates = async () => {
    setLoading(true)
    try {
      const params = {
        page,
        pageSize,
        ...(searchKeyword && { keyword: searchKeyword }),
        ...(channelFilter !== 'all' && { channelType: channelFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
      }

      const result = await templatesApi.getList(params)
      setTemplates(result.list)
      setTotal(result.total)
    } catch (error) {
      toast.error('获取模板列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTemplates()
  }, [page, searchKeyword, channelFilter, statusFilter])

  const handleCreate = () => {
    setEditingTemplate(null)
    reset({
      name: '',
      channelType: 'email',
      category: 'marketing',
      content: '',
      variables: [],
    })
    setModalOpen(true)
  }

  const handleEdit = (template: Template) => {
    setEditingTemplate(template)
    reset({
      name: template.name,
      channelType: template.channelType,
      category: template.category,
      content: template.content,
      variables: template.variables,
    })
    setModalOpen(true)
  }

  const handlePreview = async (template: Template) => {
    setPreviewTemplate(template)
    setPreviewModalOpen(true)
    setPreviewLoading(true)
    try {
      const result = await templatesApi.preview(template.id)
      setPreviewContent(result.content)
    } catch (error) {
      toast.error('获取预览失败')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleSubmitApproval = async (template: Template) => {
    if (!confirm('确定要提交审核吗？')) return
    try {
      await templatesApi.submitApproval(template.id)
      toast.success('已提交审核')
      fetchTemplates()
    } catch (error) {
      toast.error('提交审核失败')
    }
  }

  const handleViewVersions = async (template: Template) => {
    setPreviewTemplate(template)
    setVersionModalOpen(true)
    setVersionsLoading(true)
    try {
      const result = await templatesApi.getVersions(template.id)
      setVersionList(result)
    } catch (error) {
      toast.error('获取版本历史失败')
    } finally {
      setVersionsLoading(false)
    }
  }

  const onSubmit = async (data: TemplateFormData) => {
    try {
      if (editingTemplate) {
        await templatesApi.update(editingTemplate.id, data as any)
        toast.success('模板更新成功')
      } else {
        await templatesApi.create({
          ...data,
          createdBy: 'user-1',
          version: 1,
          status: 'draft',
          variables: (data.variables || []) as any,
        } as any)
        toast.success('模板创建成功')
      }
      setModalOpen(false)
      fetchTemplates()
    } catch (error) {
      toast.error(editingTemplate ? '更新模板失败' : '创建模板失败')
    }
  }

  const renderPreviewContent = () => {
    if (previewLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          <span className="ml-3 text-gray-400">加载预览中...</span>
        </div>
      )
    }

    if (!previewContent) {
      return <div className="text-gray-400 text-center py-12">暂无预览内容</div>
    }

    if (previewTemplate?.channelType === 'email') {
      return (
        <div className="bg-white rounded-lg p-6 text-gray-800">
          <div
            dangerouslySetInnerHTML={{ __html: previewContent }}
            className="prose max-w-none"
          />
        </div>
      )
    }

    if (previewTemplate?.channelType === 'sms') {
      return (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 max-w-sm mx-auto">
          <div className="text-green-400 text-sm">
            {previewContent}
          </div>
        </div>
      )
    }

    if (previewTemplate?.channelType === 'wechat') {
      return (
        <div className="bg-gradient-to-br from-green-600/20 to-green-500/10 border border-green-500/30 rounded-lg p-5 max-w-md mx-auto">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-green-500/20">
            <MessageCircle className="w-4 h-4 text-green-400" />
            <span className="text-xs text-green-400/80">微信</span>
          </div>
          <div className="text-green-400 text-sm whitespace-pre-wrap">
            {previewContent}
          </div>
        </div>
      )
    }

    if (previewTemplate?.channelType === 'dingtalk') {
      return (
        <div className="bg-gradient-to-br from-sky-600/20 to-blue-500/10 border border-sky-500/30 rounded-lg p-5 max-w-md mx-auto">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-sky-500/20">
            <Bot className="w-4 h-4 text-sky-400" />
            <span className="text-xs text-sky-400/80">钉钉</span>
          </div>
          <div className="text-sky-300 text-sm whitespace-pre-wrap">
            {previewContent}
          </div>
        </div>
      )
    }

    if (previewTemplate?.channelType === 'other') {
      return (
        <div className="bg-gradient-to-br from-slate-600/20 to-gray-500/10 border border-slate-500/30 rounded-lg p-5 max-w-md mx-auto">
          <div className="text-slate-300 text-sm whitespace-pre-wrap">
            {previewContent}
          </div>
        </div>
      )
    }

    if (previewTemplate?.channelType === 'push') {
      return (
        <div className="bg-gradient-to-br from-indigo-600/20 to-purple-500/10 border border-indigo-500/30 rounded-lg p-5 max-w-md mx-auto">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-indigo-400 mt-1 flex-shrink-0" />
            <div className="flex-1">
              <div className="text-xs text-indigo-400/60 mb-1">通知预览</div>
              <div className="text-indigo-300 text-sm whitespace-pre-wrap">
                {previewContent}
              </div>
            </div>
          </div>
        </div>
      )
    }

    if (previewTemplate?.channelType === 'webhook') {
      return (
        <div className="bg-white rounded-lg p-6 text-gray-800">
          <div className="text-xs text-gray-500 mb-2 pb-2 border-b border-gray-200">Webhook Request Body</div>
          <pre className="text-xs font-mono bg-gray-50 p-3 rounded overflow-x-auto">
            {previewContent}
          </pre>
        </div>
      )
    }

    return (
      <div className="bg-white/5 rounded-lg p-4 text-white">
        <pre className="whitespace-pre-wrap text-sm">{previewContent}</pre>
      </div>
    )
  }

  const columns = [
    {
      key: 'name',
      title: '模板名称',
      render: (row: Template) => (
        <div>
          <div className="font-medium text-white">{row.name}</div>
          <div className="text-xs text-gray-400 mt-1">{row.category}</div>
        </div>
      )
    },
    {
      key: 'channelType',
      title: '渠道',
      render: (row: Template) => {
        const info = getChannelTypeInfo(row.channelType)
        const ChannelIcon = info.icon
        return (
          <div className="flex items-center gap-2">
          <span className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            getChannelTypeColorClass(row.channelType)
          )}>
            <ChannelIcon className="w-4 h-4" />
          </span>
          <span className="text-gray-300">{info.label}</span>
          </div>
        )
      }
    },
    {
      key: 'version',
      title: '版本',
      render: (row: Template) => (
        <span className="text-gray-300">v{row.version}.0</span>
      )
    },
    {
      key: 'status',
      title: '状态',
      render: (row: Template) => <StatusBadge status={row.status} />
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row: Template) => (
        <span className="text-gray-300">
          {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: Template) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handlePreview(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            title="预览"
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
          {row.status === 'draft' && (
            <button
              onClick={() => handleSubmitApproval(row)}
              className="p-2 rounded-lg text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10 transition-colors"
              title="提交审核"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => handleViewVersions(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 transition-colors"
            title="版本历史"
          >
            <History className="w-4 h-4" />
          </button>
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
                  placeholder="搜索模板名称..."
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
                  value={channelFilter}
                  onChange={(e) => {
                    setChannelFilter(e.target.value as ChannelType | 'all')
                    setPage(1)
                  }}
                  className="select-field w-full sm:w-40"
                >
                  {channelTypeOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as TemplateStatus | 'all')
                    setPage(1)
                  }}
                  className="select-field w-full sm:w-40"
                >
                  {statusOptions.map(opt => (
                    <option key={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" />
              新建模板
            </Button>
          </div>
        </div>

        <div className="glass-card p-6">
          <DataTable
            columns={columns}
            data={templates}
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
        title={editingTemplate ? '编辑模板' : '新建模板'}
        className="max-w-4xl"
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
              {editingTemplate ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
              模板名称 <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              {...register('name')}
              className={cn('input-field', errors.name && 'border-red-500/50')}
              placeholder="请输入模板名称"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              渠道类型 <span className="text-red-400">*</span>
            </label>
            <select
              {...register('channelType')}
              className={cn('select-field', errors.channelType && 'border-red-500/50')}
            >
              {channelTypeOptions.filter(o => o.value !== 'all').map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {errors.channelType && (
              <p className="mt-1 text-sm text-red-400">{String(errors.channelType?.message)}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              模板分类 <span className="text-red-400">*</span>
            </label>
            <select
              {...register('category')}
              className={cn('select-field', errors.category && 'border-red-500/50')}
            >
              {categoryOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-sm text-red-400">{errors.category.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            模板内容 <span className="text-red-400">*</span>
          </label>
          <textarea
            {...register('content')}
            className={cn(
              'input-field min-h-[300px] font-mono text-sm resize-none',
              errors.content && 'border-red-500/50'
            )}
            placeholder={getChannelTypePlaceholder(selectedChannelType || 'email')}
          />
          {errors.content && (
            <p className="mt-1 text-sm text-red-400">{errors.content.message}</p>
          )}
        </div>

        <div className="pt-4 border-t border-white/10">
          <h4 className="text-sm font-medium text-white mb-4">模板变量</h4>
          <div className="space-y-3">
            <div className="text-sm text-gray-400 mb-2">
              支持的变量格式:
            </div>
            <div className="flex flex-wrap gap-2">
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{username}}'}
              </code>
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{email}}'}
              </code>
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{orderId}}'}
              </code>
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{productName}}'}
              </code>
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{amount}}'}
              </code>
              <code className="px-2 py-1 bg-white/5 rounded text-xs text-cyan-400">
                {'{{verifyCode}}'}
              </code>
            </div>
          </div>
        </div>
        </form>
      </Modal>

      <Modal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={`预览 - ${previewTemplate?.name || ''}`}
        className="max-w-3xl"
      >
        {renderPreviewContent()}
      </Modal>

      <Modal
        open={versionModalOpen}
        onClose={() => setVersionModalOpen(false)}
        title={`版本历史 - ${previewTemplate?.name || ''}`}
        className="max-w-2xl"
      >
        {versionsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            <span className="ml-3 text-gray-400">加载中...</span>
          </div>
        ) : versionList.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            暂无版本历史
          </div>
        ) : (
          <div className="space-y-4 max-h-[400px] overflow-y-auto scrollbar-thin">
            {versionList.map((version, index) => (
              <div
                key={version.id}
                className={cn(
                  'p-4 rounded-xl border transition-colors',
                  index === 0
                    ? 'bg-blue-500/10 border-blue-500/30'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="text-white font-medium">v{version.version}.0</span>
                  {index === 0 && (
                    <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded-full">
                      当前版本
                    </span>
                  )}
                </div>
                <span className="text-sm text-gray-400">
                  {format(new Date(version.createdAt), 'yyyy-MM-dd HH:mm')}
                </span>
              </div>
              <div className="text-sm text-gray-300 mt-2">
                <pre className="whitespace-pre-wrap bg-black/30 rounded p-3 text-xs">
                  {version.content.substring(0, 200)}
                  {version.content.length > 200 && '...'}
                </pre>
              </div>
            </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
