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
  Share2,
  Bot,
  Link2,
  MoreHorizontal,
  Plus,
  Settings,
  Activity,
  Loader2,
  Power,
  PowerOff
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { channels as channelsApi } from '@/api'
import type { Channel, ChannelType, ChannelStatus } from '../../shared/types'
import { cn } from '@/lib/utils'

const channelSchema = z.object({
  name: z.string().min(1, '渠道名称不能为空'),
  type: z.enum(['email', 'sms', 'push', 'wechat', 'dingtalk', 'webhook', 'other'], {
    required_error: '请选择渠道类型'
  }),
  dailyLimit: z.coerce.number().min(1, '每日发送限制必须大于0'),
  config: z.object({
    apiKey: z.string().optional(),
    apiSecret: z.string().optional(),
    endpoint: z.string().optional(),
    fromAddress: z.string().optional(),
    fromName: z.string().optional(),
    appId: z.string().optional(),
    appSecret: z.string().optional(),
    webhookUrl: z.string().optional(),
  }).optional(),
})

type ChannelFormData = z.infer<typeof channelSchema>

const channelTypeOptions = [
  { value: 'email', label: '邮件', icon: Mail, color: 'from-blue-500 to-cyan-500' },
  { value: 'sms', label: '短信', icon: MessageSquare, color: 'from-green-500 to-emerald-500' },
  { value: 'push', label: '推送', icon: Bell, color: 'from-purple-500 to-pink-500' },
  { value: 'wechat', label: '微信', icon: MessageCircle, color: 'from-green-600 to-green-500' },
  { value: 'dingtalk', label: '钉钉', icon: Bot, color: 'from-blue-600 to-blue-500' },
  { value: 'webhook', label: 'Webhook', icon: Link2, color: 'from-orange-500 to-amber-500' },
  { value: 'other', label: '其他', icon: Share2, color: 'from-gray-500 to-slate-500' },
]

const getChannelTypeInfo = (type: ChannelType) => {
  return channelTypeOptions.find(opt => opt.value === type) || channelTypeOptions[channelTypeOptions.length - 1]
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
      dailyLimit: 1000,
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
      dailyLimit: 1000,
      config: {},
    })
    setModalOpen(true)
  }

  const handleEdit = (channel: Channel) => {
    setEditingChannel(channel)
    reset({
      name: channel.name,
      type: channel.type,
      dailyLimit: channel.dailyLimit,
      config: channel.config as any,
    })
    setModalOpen(true)
  }

  const handleTest = async (channel: Channel) => {
    setTestingChannelId(channel.id)
    try {
      const result = await channelsApi.test(channel.id)
      if (result.success) {
        toast.success('渠道测试成功')
      } else {
        toast.error(result.message || '渠道测试失败')
      }
    } catch (error) {
      toast.error('渠道测试失败')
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

    switch (type) {
      case 'email':
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  SMTP 服务器
                </label>
                <input
                  type="text"
                  {...register('config.endpoint')}
                  className="input-field"
                  placeholder="smtp.example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  端口
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="465"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  发件人邮箱
                </label>
                <input
                  type="email"
                  {...register('config.fromAddress')}
                  className="input-field"
                  placeholder="noreply@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  发件人名称
                </label>
                <input
                  type="text"
                  {...register('config.fromName')}
                  className="input-field"
                  placeholder="营销云"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  API Key
                </label>
                <input
                  type="text"
                  {...register('config.apiKey')}
                  className="input-field"
                  placeholder="请输入 API Key"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  API Secret
                </label>
                <input
                  type="password"
                  {...register('config.apiSecret')}
                  className="input-field"
                  placeholder="请输入 API Secret"
                />
              </div>
            </div>
          </>
        )
      case 'sms':
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Access Key ID
                </label>
                <input
                  type="text"
                  {...register('config.apiKey')}
                  className="input-field"
                  placeholder="请输入 Access Key"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Access Key Secret
                </label>
                <input
                  type="password"
                  {...register('config.apiSecret')}
                  className="input-field"
                  placeholder="请输入 Secret"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                短信签名
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="【公司名称】"
              />
            </div>
          </>
        )
      case 'wechat':
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  AppID
                </label>
                <input
                  type="text"
                  {...register('config.appId')}
                  className="input-field"
                  placeholder="请输入 AppID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  AppSecret
                </label>
                <input
                  type="password"
                  {...register('config.appSecret')}
                  className="input-field"
                  placeholder="请输入 AppSecret"
                />
              </div>
            </div>
          </>
        )
      case 'dingtalk':
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  AppKey
                </label>
                <input
                  type="text"
                  {...register('config.appId')}
                  className="input-field"
                  placeholder="请输入 AppKey"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  AppSecret
                </label>
                <input
                  type="password"
                  {...register('config.appSecret')}
                  className="input-field"
                  placeholder="请输入 AppSecret"
                />
              </div>
            </div>
          </>
        )
      case 'webhook':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Webhook URL
            </label>
            <input
              type="url"
              {...register('config.webhookUrl')}
              className="input-field"
              placeholder="https://example.com/webhook"
            />
          </div>
        )
      default:
        return null
    }
  }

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
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">渠道管理</h2>
            <p className="text-gray-400 mt-1">管理所有消息发送渠道的配置和状态</p>
          </div>
          <Button onClick={handleCreate}>
            <Plus className="w-4 h-4" />
            添加渠道
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {channels.map((channel) => {
            const typeInfo = getChannelTypeInfo(channel.type)
            const TypeIcon = typeInfo.icon
            const usagePercent = channel.dailyLimit > 0
              ? Math.min(100, (channel.usedToday / channel.dailyLimit) * 100)
              : 0

            return (
              <div
                key={channel.id}
                className="glass-card-hover p-6"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center',
                      typeInfo.color
                    )}>
                      <TypeIcon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{channel.name}</h3>
                      <p className="text-sm text-gray-400">{typeInfo.label}</p>
                    </div>
                  </div>
                  <div className="relative">
                    <button className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 mb-4">
                  <StatusBadge status={channel.status} />
                  <button
                    onClick={() => handleToggle(channel)}
                    disabled={togglingChannelId === channel.id}
                    className={cn(
                      'flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors',
                      channel.status === 'active'
                        ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30'
                        : 'bg-green-500/20 text-green-400 hover:bg-green-500/30',
                      togglingChannelId === channel.id && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    {togglingChannelId === channel.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : channel.status === 'active' ? (
                      <>
                        <PowerOff className="w-3 h-3" />
                        禁用
                      </>
                    ) : (
                      <>
                        <Power className="w-3 h-3" />
                        启用
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-3 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">今日使用</span>
                    <span className="text-white font-medium">
                      {channel.usedToday.toLocaleString()} / {channel.dailyLimit.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        usagePercent > 90 ? 'bg-red-500' : usagePercent > 70 ? 'bg-yellow-500' : 'bg-green-500'
                      )}
                      style={{ width: `${usagePercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-white/10">
                  <button
                    onClick={() => handleEdit(channel)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                    配置
                  </button>
                  <button
                    onClick={() => handleTest(channel)}
                    disabled={testingChannelId === channel.id || channel.status !== 'active'}
                    className={cn(
                      'flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                      channel.status === 'active'
                        ? 'text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10'
                        : 'text-gray-600 cursor-not-allowed',
                      testingChannelId === channel.id && 'opacity-50'
                    )}
                  >
                    {testingChannelId === channel.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Activity className="w-4 h-4" />
                    )}
                    测试
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {channels.length === 0 && (
          <div className="glass-card p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
              <Share2 className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">暂无渠道</h3>
            <p className="text-gray-400 mb-4">点击上方按钮添加您的第一个发送渠道</p>
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" />
              添加渠道
            </Button>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingChannel ? '编辑渠道' : '添加渠道'}
        className="max-w-3xl"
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
              {editingChannel ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                渠道名称 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className={cn('input-field', errors.name && 'border-red-500/50')}
                placeholder="请输入渠道名称"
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
                {...register('type')}
                className={cn('select-field', errors.type && 'border-red-500/50')}
              >
                {channelTypeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {errors.type && (
                <p className="mt-1 text-sm text-red-400">{errors.type.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              每日发送限制 <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              {...register('dailyLimit')}
              className={cn('input-field', errors.dailyLimit && 'border-red-500/50')}
              placeholder="1000"
            />
            {errors.dailyLimit && (
              <p className="mt-1 text-sm text-red-400">{errors.dailyLimit.message}</p>
            )}
          </div>

          <div className="pt-4 border-t border-white/10">
            <h4 className="text-sm font-medium text-white mb-4">渠道配置</h4>
            <div className="space-y-4">
              {renderConfigFields()}
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
