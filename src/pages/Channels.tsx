import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Mail,
  MessageSquare,
  Bell,
  MessageCircle,
  Bot,
  Share2,
  Link2,
  Plus,
  Settings,
  Loader2,
  Power,
  PowerOff,
  Zap,
  Inbox,
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { channels as channelsApi } from '@/api'
import type { Channel, ChannelType, ChannelStatus } from '../../shared/types'
import { cn } from '@/lib/utils'

const CHANNEL_TYPES: readonly [ChannelType, ...ChannelType[]] = [
  'email',
  'sms',
  'push',
  'wechat',
  'dingtalk',
  'webhook',
  'other',
]

const channelSchema = z.object({
  name: z.string().min(1, '渠道名称不能为空'),
  type: z.enum(CHANNEL_TYPES, {
    required_error: '请选择渠道类型'
  }),
  description: z.string().optional(),
  dailyLimit: z.coerce.number().min(1, '每日发送限制必须大于0'),
  rateLimit: z.coerce.number().min(0).optional(),
  config: z.record(z.any()).optional(),
})

type ChannelFormData = z.infer<typeof channelSchema>

const channelTypeOptions = [
  { value: 'email', label: '邮件', icon: Mail, color: 'from-blue-500 to-cyan-500' },
  { value: 'sms', label: '短信', icon: MessageSquare, color: 'from-green-500 to-emerald-500' },
  { value: 'push', label: '推送通知', icon: Bell, color: 'from-purple-500 to-pink-500' },
  { value: 'wechat', label: '微信', icon: MessageCircle, color: 'from-green-600 to-green-500' },
  { value: 'dingtalk', label: '钉钉', icon: Bot, color: 'from-blue-600 to-blue-500' },
  { value: 'webhook', label: 'Webhook', icon: Link2, color: 'from-orange-500 to-amber-500' },
  { value: 'other', label: '其他自定义', icon: Share2, color: 'from-gray-500 to-slate-500' },
]

const getChannelTypeInfo = (type: ChannelType) => {
  return channelTypeOptions.find(opt => opt.value === type) || channelTypeOptions[channelTypeOptions.length - 1]
}

const getChannelKeyFields = (channel: Channel): { label: string; value: string }[] => {
  const { type, config } = channel
  const fields: { label: string; value: string }[] = []
  switch (type) {
    case 'email':
      if (config.smtpHost) fields.push({ label: 'SMTP', value: `${config.smtpHost}:${config.port || '465'}` })
      if (config.fromAddress) fields.push({ label: '发件箱', value: config.fromAddress })
      break
    case 'sms':
      if (config.signName) fields.push({ label: '签名', value: config.signName })
      if (config.region) fields.push({ label: '区域', value: config.region })
      break
    case 'push':
      if (config.appKey) fields.push({ label: 'AppKey', value: String(config.appKey).substring(0, 8) + '...' })
      break
    case 'wechat':
      if (config.appId) fields.push({ label: 'AppID', value: config.appId })
      break
    case 'dingtalk':
      if (config.corpId) fields.push({ label: 'CorpID', value: String(config.corpId).substring(0, 10) + '...' })
      break
    case 'webhook':
      if (config.url) fields.push({ label: 'URL', value: String(config.url).substring(0, 25) + (String(config.url).length > 25 ? '...' : '') })
      if (config.method) fields.push({ label: 'Method', value: config.method })
      break
    default:
      fields.push({ label: '类型', value: '自定义' })
      break
  }
  if (channel.rateLimit) fields.push({ label: '速率', value: `${channel.rateLimit}/秒` })
  return fields
}

export default function Channels() {
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [testingChannelId, setTestingChannelId] = useState<string | null>(null)
  const [togglingChannelId, setTogglingChannelId] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ChannelFormData>({
    resolver: zodResolver(channelSchema),
    defaultValues: {
      name: '',
      type: 'email',
      description: '',
      dailyLimit: 10000,
      rateLimit: 100,
      config: {},
    }
  })
  const selectedType = watch('type')
  const fetchChannels = async () => {
    setLoading(true)
    try {
      const result = await channelsApi.getList({ page: 1, pageSize: 100 })
      setChannels(result.list)
    } catch (error) {
      toast.error('获取渠道列表失败')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    fetchChannels()
  }, [])
  const handleCreate = () => {
    setEditingChannel(null)
    reset({
      name: '',
      type: 'email',
      description: '',
      dailyLimit: 10000,
      rateLimit: 100,
      config: {},
    })
    setModalOpen(true)
  }
  const handleEdit = (channel: Channel) => {
    setEditingChannel(channel)
    reset({
      name: channel.name,
      type: channel.type,
      description: channel.description || '',
      dailyLimit: channel.dailyLimit,
      rateLimit: channel.rateLimit || 0,
      config: channel.config || {},
    })
    setModalOpen(true)
  }
  const handleTest = async (channel: Channel) => {
    setTestingChannelId(channel.id)
    try {
      const result: any = await channelsApi.test(channel.id)
      if (result.success) {
        toast.success(result.message || '渠道测试成功')
      } else {
        toast.error(result.message || '渠道测试失败')
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || '渠道测试失败'
      toast.error(msg)
    } finally {
      setTestingChannelId(null)
    }
  }
  const handleToggle = async (channel: Channel) => {
    const newStatus: ChannelStatus = channel.status === 'active' ? 'inactive' : 'active'
    setTogglingChannelId(channel.id)
    try {
      await channelsApi.update(channel.id, { status: newStatus })
      toast.success(`渠道已${newStatus === 'active' ? '启用' : '禁用'}`)
      fetchChannels()
    } catch (error) {
      toast.error('操作失败')
    } finally {
      setTogglingChannelId(null)
    }
  }
  const onSubmit = async (data: ChannelFormData) => {
    try {
      if (editingChannel) {
        await channelsApi.update(editingChannel.id, data)
        toast.success('渠道更新成功')
      } else {
        await channelsApi.create({
          ...data,
          status: 'inactive',
          usedToday: 0,
        })
        toast.success('渠道创建成功')
      }
      setModalOpen(false)
      fetchChannels()
    } catch (error) {
      toast.error(editingChannel ? '更新渠道失败' : '创建渠道失败')
    }
  }
  const renderConfigFields = () => {
    const type = selectedType || 'email'
    const inputClass = "input-field"
    const labelClass = "block text-sm font-medium text-gray-300 mb-2"
    const grid2Cols = "grid grid-cols-1 md:grid-cols-2 gap-4"
    const fieldWrapper = (child: React.ReactNode, label: string, required = false) => (
      <div>
        <label className={labelClass}>
          {label} {required && <span className="text-red-400">*</span>}
        </label>
        {child}
      </div>
    )
    switch (type) {
      case 'email':
        return (
          <div className="space-y-4">
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.smtpHost')} className={inputClass} placeholder="smtp.example.com" />,
                'SMTP 服务器地址'
              )}
              {fieldWrapper(
                <input type="number" {...register('config.port')} className={inputClass} placeholder="465" defaultValue={465} />,
                '端口号'
              )}
            </div>
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="email" {...register('config.username')} className={inputClass} placeholder="noreply@example.com" />,
                '登录账号'
              )}
              {fieldWrapper(
                <input type="password" {...register('config.password')} className={inputClass} placeholder="••••••••" />,
                '登录密码'
              )}
            </div>
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="email" {...register('config.fromAddress')} className={inputClass} placeholder="marketing@example.com" />,
                '发件邮箱'
              )}
              {fieldWrapper(
                <input type="text" {...register('config.fromName')} className={inputClass} placeholder="示例公司" />,
                '发件人名称'
              )}
            </div>
          </div>
        )
      case 'sms':
        return (
          <div className="space-y-4">
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.accessKey')} className={inputClass} placeholder="AccessKey ID" />,
                'AccessKey ID',
                true
              )}
              {fieldWrapper(
                <input type="password" {...register('config.accessSecret')} className={inputClass} placeholder="AccessKey Secret" />,
                'AccessKey Secret',
                true
              )}
            </div>
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.signName')} className={inputClass} placeholder="【示例公司】" />,
                '短信签名',
                true
              )}
              {fieldWrapper(
                <input type="text" {...register('config.region')} className={inputClass} defaultValue="cn-hangzhou" />,
                '服务区域'
              )}
            </div>
          </div>
        )
      case 'push':
        return (
          <div className="space-y-4">
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.appKey')} className={inputClass} placeholder="AppKey" />,
                'AppKey',
                true
              )}
              {fieldWrapper(
                <input type="password" {...register('config.masterSecret')} className={inputClass} placeholder="MasterSecret" />,
                'MasterSecret',
                true
              )}
            </div>
          </div>
        )
      case 'wechat':
        return (
          <div className="space-y-4">
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.appId')} className={inputClass} placeholder="wx****************" />,
                'AppID',
                true
              )}
              {fieldWrapper(
                <input type="password" {...register('config.appSecret')} className={inputClass} placeholder="AppSecret" />,
                'AppSecret',
                true
              )}
            </div>
          </div>
        )
      case 'dingtalk':
        return (
          <div className="space-y-4">
            <div className={grid2Cols}>
              {fieldWrapper(
                <input type="text" {...register('config.appKey')} className={inputClass} placeholder="AppKey" />,
                'AppKey',
                true
              )}
              {fieldWrapper(
                <input type="password" {...register('config.appSecret')} className={inputClass} placeholder="AppSecret" />,
                'AppSecret',
                true
              )}
            </div>
          </div>
        )
      case 'webhook':
        return (
          <div className="space-y-4">
            {fieldWrapper(
              <input type="url" {...register('config.url')} className={inputClass} placeholder="https://api.example.com/webhook" />,
              '回调 URL',
              true
            )}
            <div className={grid2Cols}>
              {fieldWrapper(
                <select {...register('config.method')} className={inputClass} defaultValue="POST">
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                </select>,
                '请求方法'
              )}
              {fieldWrapper(
                <input type="text" {...register('config.secret')} className={inputClass} placeholder="签名密钥（可选）" />,
                '签名密钥'
              )}
            </div>
          </div>
        )
      default:
        return (
          <div className="p-4 bg-slate-800/50 rounded-lg text-sm text-gray-400">
            <p>自定义渠道，可通过 API 接口发送消息。请在下方填写配置参数（JSON 格式）：</p>
            <textarea
              {...register('config.customParams')}
              className={cn(inputClass, "mt-3 min-h-[120px] font-mono text-xs")}
              placeholder='{"endpoint": "...", "headers": {}}'
            />
          </div>
        )
    }
  }
  const columns = [
    {
      key: 'name',
      title: '渠道名称',
      render: (channel: Channel) => {
        const typeInfo = getChannelTypeInfo(channel.type)
        const Icon = typeInfo.icon
        return (
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center bg-gradient-to-br text-white",
              typeInfo.color
            )}>
              <Icon size={20} />
            </div>
            <div>
              <div className="font-medium text-white">{channel.name}</div>
              <div className="text-xs text-gray-400">{typeInfo.label}</div>
            </div>
          </div>
        )
      }
    },
    {
      key: 'config',
      title: '关键信息',
      render: (channel: Channel) => (
        <div className="text-sm space-y-1">
          {getChannelKeyFields(channel).map((field, idx) => (
            <div key={idx} className="flex gap-2">
              <span className="text-gray-500">{field.label}:</span>
              <span className="text-gray-300 font-mono">{field.value}</span>
            </div>
          ))}
        </div>
      )
    },
    {
      key: 'status',
      title: '状态',
      render: (channel: Channel) => (
        <StatusBadge status={channel.status} />
      )
    },
    {
      key: 'usage',
      title: '今日使用',
      render: (channel: Channel) => {
        const percent = channel.dailyLimit > 0
          ? Math.min(100, Math.round((channel.usedToday / channel.dailyLimit) * 100))
          : 0
        return (
          <div className="space-y-1 w-32">
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">{channel.usedToday.toLocaleString()}</span>
              <span className="text-gray-500">/ {channel.dailyLimit.toLocaleString()}</span>
            </div>
            <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  percent > 90 ? 'bg-red-500' : percent > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )
      }
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right' as const,
      render: (channel: Channel) => (
        <div className="flex items-center gap-1 justify-end">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleTest(channel)}
            disabled={testingChannelId === channel.id || channel.status !== 'active'}
            title="测试连接"
          >
            {testingChannelId === channel.id ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Zap size={16} />
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggle(channel)}
            disabled={togglingChannelId === channel.id}
            title={channel.status === 'active' ? '禁用' : '启用'}
          >
            {togglingChannelId === channel.id ? (
              <Loader2 size={16} className="animate-spin" />
            ) : channel.status === 'active' ? (
              <Power size={16} />
            ) : (
              <PowerOff size={16} />
            )}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => handleEdit(channel)} title="编辑">
            <Settings size={16} />
          </Button>
        </div>
      )
    }
  ]
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">渠道管理</h1>
          <p className="text-gray-400 mt-1">配置消息发送渠道，包括邮件、短信、推送等</p>
        </div>
        <Button onClick={handleCreate}>
          <Plus size={18} />
          添加渠道
        </Button>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="animate-spin text-emerald-400" size={32} />
        </div>
      ) : (
        <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
          {channels.length === 0 ? (
            <div className="text-center py-16">
              <Inbox size={48} className="mx-auto text-gray-600 mb-4" />
              <p className="text-gray-400">暂无渠道配置</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={handleCreate}>
                创建第一个渠道
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {channels.map(channel => (
                <div key={channel.id} className="p-5 hover:bg-slate-800/30 transition-colors">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-3">
                      {columns[0].render(channel)}
                    </div>
                    <div className="md:col-span-4">
                      {columns[1].render(channel)}
                    </div>
                    <div className="md:col-span-2">
                      {columns[2].render(channel)}
                    </div>
                    <div className="md:col-span-2">
                      {columns[3].render(channel)}
                    </div>
                    <div className="md:col-span-1">
                      {columns[4].render(channel)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingChannel ? '编辑渠道' : '新建渠道'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                渠道名称 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className={cn("input-field", errors.name && "border-red-500")}
                placeholder="例如：阿里云短信、企业邮箱等"
              />
              {errors.name && <p className="text-red-400 text-xs mt-1">{String(errors.name.message)}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                渠道类型 <span className="text-red-400">*</span>
              </label>
              <select
                {...register('type')}
                className={cn("input-field", errors.type && "border-red-500")}
              >
                {channelTypeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {errors.type && <p className="text-red-400 text-xs mt-1">{String(errors.type.message)}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              描述
            </label>
            <textarea
              {...register('description')}
              className="input-field min-h-[60px]"
              placeholder="渠道用途说明（可选）"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                每日发送上限 <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                {...register('dailyLimit')}
                className={cn("input-field", errors.dailyLimit && "border-red-500")}
                placeholder="10000"
              />
              {errors.dailyLimit && <p className="text-red-400 text-xs mt-1">{String(errors.dailyLimit.message)}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                每秒速率限制
              </label>
              <input
                type="number"
                {...register('rateLimit')}
                className="input-field"
                placeholder="100"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800">
            <h3 className="text-sm font-medium text-gray-200 mb-4 flex items-center gap-2">
              <Settings size={16} className="text-emerald-400" />
              渠道配置
            </h3>
            {renderConfigFields()}
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)} disabled={isSubmitting}>
              取消
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {editingChannel ? '保存中...' : '创建中...'}
                </>
              ) : (
                editingChannel ? '保存修改' : '创建渠道'
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
