import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Search,
  Check,
  X,
  UserPlus,
  ArrowRightLeft,
  Eye,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  Paperclip,
  MessageSquare,
  Loader2
} from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { approvals as approvalsApi } from '@/api'
import type { Approval, ApprovalNode, User } from '../../shared/types'
import { cn } from '@/lib/utils'

const approvalSchema = z.object({
  comment: z.string().optional(),
})

const addSignerSchema = z.object({
  userId: z.string().min(1, '请选择审批人'),
  nodeName: z.string().min(1, '请输入节点名称'),
})

const transferSchema = z.object({
  toUserId: z.string().min(1, '请选择转交人'),
})

type ApprovalFormData = z.infer<typeof approvalSchema>
type AddSignerFormData = z.infer<typeof addSignerSchema>
type TransferFormData = z.infer<typeof transferSchema>

const approvalTypeMap: Record<string, string> = {
  campaign: '活动审批',
  template: '模板审批',
  budget: '预算审批',
}

const mockUsers: User[] = [
  { id: 'user-1', username: '张三', email: 'zhangsan@example.com', phone: '13800138001', password: '', roleId: 'role-1', organizationId: 'org-1', departmentId: 'dept-1', status: 'active', createdAt: '2024-01-01T00:00:00Z' },
  { id: 'user-2', username: '李四', email: 'lisi@example.com', phone: '13800138002', password: '', roleId: 'role-2', organizationId: 'org-1', departmentId: 'dept-1', status: 'active', createdAt: '2024-01-02T00:00:00Z' },
  { id: 'user-3', username: '王五', email: 'wangwu@example.com', phone: '13800138003', password: '', roleId: 'role-2', organizationId: 'org-1', departmentId: 'dept-2', status: 'active', createdAt: '2024-01-03T00:00:00Z' },
  { id: 'user-4', username: '赵六', email: 'zhaoliu@example.com', phone: '13800138004', password: '', roleId: 'role-3', organizationId: 'org-1', departmentId: 'dept-2', status: 'active', createdAt: '2024-01-04T00:00:00Z' },
]

type TabType = 'pending' | 'initiated' | 'approved'

export default function Approvals() {
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>('pending')
  const [searchKeyword, setSearchKeyword] = useState('')
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [addSignerModalOpen, setAddSignerModalOpen] = useState(false)
  const [transferModalOpen, setTransferModalOpen] = useState(false)
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null)
  const [actionType, setActionType] = useState<'approve' | 'reject'>('approve')

  const {
    register: registerApproval,
    handleSubmit: handleSubmitApproval,
    reset: resetApproval,
    formState: { errors: errorsApproval, isSubmitting: isSubmittingApproval }
  } = useForm<ApprovalFormData>({
    resolver: zodResolver(approvalSchema),
    defaultValues: {
      comment: '',
    }
  })

  const {
    register: registerAddSigner,
    handleSubmit: handleSubmitAddSigner,
    reset: resetAddSigner,
    formState: { errors: errorsAddSigner, isSubmitting: isSubmittingAddSigner }
  } = useForm<AddSignerFormData>({
    resolver: zodResolver(addSignerSchema),
    defaultValues: {
      userId: '',
      nodeName: '',
    }
  })

  const {
    register: registerTransfer,
    handleSubmit: handleSubmitTransfer,
    reset: resetTransfer,
    formState: { errors: errorsTransfer, isSubmitting: isSubmittingTransfer }
  } = useForm<TransferFormData>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      toUserId: '',
    }
  })

  const fetchApprovals = async () => {
    setLoading(true)
    try {
      let result: Approval[] = []
      if (activeTab === 'pending') {
        result = await approvalsApi.getPending()
      } else if (activeTab === 'initiated') {
        result = await approvalsApi.getInitiated()
      } else {
        const all = await approvalsApi.getInitiated()
        result = all.filter(a => a.status === 'approved')
      }

      if (searchKeyword) {
        result = result.filter(a =>
          a.businessData?.name?.toLowerCase().includes(searchKeyword.toLowerCase()) ||
          approvalTypeMap[a.type]?.includes(searchKeyword)
        )
      }

      setApprovals(result)
    } catch (error) {
      toast.error('获取审批列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchApprovals()
  }, [activeTab, searchKeyword])

  const handleViewDetail = async (approval: Approval) => {
    try {
      const detail = await approvalsApi.getDetail(approval.id)
      setSelectedApproval(detail)
      setDetailModalOpen(true)
    } catch (error) {
      toast.error('获取审批详情失败')
    }
  }

  const handleOpenActionModal = (approval: Approval, type: 'approve' | 'reject') => {
    setSelectedApproval(approval)
    setActionType(type)
    resetApproval({ comment: '' })
    setActionModalOpen(true)
  }

  const handleOpenAddSignerModal = (approval: Approval) => {
    setSelectedApproval(approval)
    resetAddSigner({ userId: '', nodeName: '' })
    setAddSignerModalOpen(true)
  }

  const handleOpenTransferModal = (approval: Approval) => {
    setSelectedApproval(approval)
    resetTransfer({ toUserId: '' })
    setTransferModalOpen(true)
  }

  const onSubmitApproval = async (data: ApprovalFormData) => {
    if (!selectedApproval) return

    try {
      if (actionType === 'approve') {
        await approvalsApi.approve(selectedApproval.id, { comment: data.comment })
        toast.success('审批通过')
      } else {
        if (!data.comment) {
          toast.warning('驳回时必须填写意见')
          return
        }
        await approvalsApi.reject(selectedApproval.id, { comment: data.comment })
        toast.success('已驳回')
      }
      setActionModalOpen(false)
      fetchApprovals()
    } catch (error) {
      toast.error(actionType === 'approve' ? '审批失败' : '驳回失败')
    }
  }

  const onSubmitAddSigner = async (data: AddSignerFormData) => {
    if (!selectedApproval) return

    try {
      await approvalsApi.addSigner(selectedApproval.id, data as { userId: string; nodeName: string })
      toast.success('已添加审批人')
      setAddSignerModalOpen(false)
      fetchApprovals()
    } catch (error) {
      toast.error('添加审批人失败')
    }
  }

  const onSubmitTransfer = async (data: TransferFormData) => {
    if (!selectedApproval) return

    try {
      await approvalsApi.transfer(selectedApproval.id, {
        fromUserId: 'user-1',
        toUserId: data.toUserId
      })
      toast.success('已转交')
      setTransferModalOpen(false)
      fetchApprovals()
    } catch (error) {
      toast.error('转交失败')
    }
  }

  const columns = [
    {
      key: 'name',
      title: '事项名称',
      render: (row: Approval) => (
        <div>
          <div className="font-medium text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            {row.businessData?.name || '-'}
          </div>
          <div className="text-xs text-gray-400 mt-1 ml-6">
            {approvalTypeMap[row.type] || row.type}
          </div>
        </div>
      )
    },
    {
      key: 'type',
      title: '类型',
      render: (row: Approval) => (
        <span className="text-gray-300">{approvalTypeMap[row.type] || row.type}</span>
      )
    },
    {
      key: 'applicant',
      title: '申请人',
      render: (row: Approval) => (
        <span className="text-gray-300">{row.applicant?.username || '-'}</span>
      )
    },
    {
      key: 'createdAt',
      title: '申请时间',
      render: (row: Approval) => (
        <span className="text-gray-300">
          {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'status',
      title: '状态',
      render: (row: Approval) => <StatusBadge status={row.status} />
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: Approval) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleViewDetail(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="查看详情"
          >
            <Eye className="w-4 h-4" />
          </button>
          {activeTab === 'pending' && row.status === 'pending' && (
            <>
              <button
                onClick={() => handleOpenActionModal(row, 'approve')}
                className="p-2 rounded-lg text-gray-400 hover:text-green-400 hover:bg-green-500/10 transition-colors"
                title="通过"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleOpenActionModal(row, 'reject')}
                className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                title="驳回"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleOpenAddSignerModal(row)}
                className="p-2 rounded-lg text-gray-400 hover:text-yellow-400 hover:bg-yellow-500/10 transition-colors"
                title="加签"
              >
                <UserPlus className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleOpenTransferModal(row)}
                className="p-2 rounded-lg text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 transition-colors"
                title="转交"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ]

  const tabs: { key: TabType; label: string; icon: typeof Clock }[] = [
    { key: 'pending', label: '待我审批', icon: Clock },
    { key: 'initiated', label: '我发起的', icon: FileText },
    { key: 'approved', label: '我已审批', icon: CheckCircle },
  ]

  const renderApprovalTimeline = (nodes: ApprovalNode[]) => {
    return (
      <div className="relative">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex gap-4 pb-6 last:pb-0">
            <div className="relative flex flex-col items-center">
              <div className={cn(
                'w-3 h-3 rounded-full border-2',
                node.status === 'approved' && 'bg-green-400 border-green-400',
                node.status === 'rejected' && 'bg-red-400 border-red-400',
                node.status === 'pending' && 'bg-transparent border-yellow-400',
                node.status === 'skipped' && 'bg-gray-400 border-gray-400',
              )} />
              {index < nodes.length - 1 && (
                <div className={cn(
                  'w-0.5 flex-1 mt-1',
                  node.status === 'approved' ? 'bg-green-400/30' : 'bg-white/10'
                )} />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-white">{node.nodeName}</span>
                <StatusBadge status={node.status as any} text={
                  node.status === 'approved' ? '已通过' :
                  node.status === 'rejected' ? '已驳回' :
                  node.status === 'pending' ? '待审批' : '已跳过'
                } />
              </div>
              <div className="text-sm text-gray-400 mt-1">
                审批人：{node.approver?.username || '-'}{' '}
                {node.approvedAt && `· ${format(new Date(node.approvedAt), 'yyyy-MM-dd HH:mm')}`}
              </div>
              {node.comment && (
                <div className="mt-2 p-3 bg-white/5 rounded-lg border border-white/10">
                  <div className="text-xs text-gray-400 mb-1">审批意见：</div>
                  <div className="text-sm text-gray-300">{node.comment}</div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        <div className="glass-card p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl w-fit">
              {tabs.map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key)
                      setSearchKeyword('')
                    }}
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
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索审批事项..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="input-field pl-10 w-full sm:w-64"
              />
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <DataTable
            columns={columns}
            data={approvals}
            loading={loading}
          />
        </div>
      </div>

      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="审批详情"
        className="max-w-2xl"
        footer={
          <Button variant="secondary" onClick={() => setDetailModalOpen(false)}>
            关闭
          </Button>
        }
      >
        {selectedApproval && (
          <div className="space-y-6">
            <div className="p-4 bg-white/5 rounded-xl border border-white/10">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-white">
                  {selectedApproval.businessData?.name || '-'}
                </h3>
                <StatusBadge status={selectedApproval.status} />
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">审批类型：</span>
                  <span className="text-white">{approvalTypeMap[selectedApproval.type] || selectedApproval.type}</span>
                </div>
                <div>
                  <span className="text-gray-400">申请人：</span>
                  <span className="text-white">{selectedApproval.applicant?.username || '-'}</span>
                </div>
                <div>
                  <span className="text-gray-400">申请时间：</span>
                  <span className="text-white">{format(new Date(selectedApproval.createdAt), 'yyyy-MM-dd HH:mm')}</span>
                </div>
              </div>
              {selectedApproval.businessData?.description && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <span className="text-gray-400 text-sm">申请说明：</span>
                  <p className="text-white text-sm mt-1">{selectedApproval.businessData.description}</p>
                </div>
              )}
              {selectedApproval.businessData?.attachments && selectedApproval.businessData.attachments.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <div className="text-gray-400 text-sm mb-2 flex items-center gap-2">
                    <Paperclip className="w-4 h-4" />
                    附件
                  </div>
                  <div className="space-y-2">
                    {selectedApproval.businessData.attachments.map((file: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-white/5 rounded-lg">
                        <FileText className="w-4 h-4 text-blue-400" />
                        <span className="text-sm text-white">{file.name}</span>
                        <span className="text-xs text-gray-400">({file.size})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-300 mb-4 flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                审批流程
              </h4>
              {selectedApproval.nodes && renderApprovalTimeline(selectedApproval.nodes)}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={actionModalOpen}
        onClose={() => setActionModalOpen(false)}
        title={actionType === 'approve' ? '通过审批' : '驳回审批'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setActionModalOpen(false)}>
              取消
            </Button>
            <Button
              onClick={handleSubmitApproval(onSubmitApproval)}
              disabled={isSubmittingApproval}
              variant={actionType === 'approve' ? 'primary' : 'destructive'}
            >
              {isSubmittingApproval && <Loader2 className="w-4 h-4 animate-spin" />}
              {actionType === 'approve' ? '确认通过' : '确认驳回'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitApproval(onSubmitApproval)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              审批意见 {actionType === 'reject' && <span className="text-red-400">*</span>}
            </label>
            <textarea
              {...registerApproval('comment')}
              className={cn('input-field min-h-[100px] resize-none', errorsApproval.comment && 'border-red-500/50')}
              placeholder={actionType === 'approve' ? '请输入审批意见（选填）' : '请输入驳回原因（必填）'}
            />
            {errorsApproval.comment && (
              <p className="mt-1 text-sm text-red-400">{errorsApproval.comment.message}</p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={addSignerModalOpen}
        onClose={() => setAddSignerModalOpen(false)}
        title="添加审批人"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddSignerModalOpen(false)}>
              取消
            </Button>
            <Button
              onClick={handleSubmitAddSigner(onSubmitAddSigner)}
              disabled={isSubmittingAddSigner}
            >
              {isSubmittingAddSigner && <Loader2 className="w-4 h-4 animate-spin" />}
              确认添加
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitAddSigner(onSubmitAddSigner)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              节点名称 <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              {...registerAddSigner('nodeName')}
              className={cn('input-field', errorsAddSigner.nodeName && 'border-red-500/50')}
              placeholder="请输入节点名称，如：部门经理审批"
            />
            {errorsAddSigner.nodeName && (
              <p className="mt-1 text-sm text-red-400">{errorsAddSigner.nodeName.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              审批人 <span className="text-red-400">*</span>
            </label>
            <select
              {...registerAddSigner('userId')}
              className={cn('select-field', errorsAddSigner.userId && 'border-red-500/50')}
            >
              <option value="">请选择审批人</option>
              {mockUsers.map(user => (
                <option key={user.id} value={user.id}>{user.username}</option>
              ))}
            </select>
            {errorsAddSigner.userId && (
              <p className="mt-1 text-sm text-red-400">{errorsAddSigner.userId.message}</p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="转交审批"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferModalOpen(false)}>
              取消
            </Button>
            <Button
              onClick={handleSubmitTransfer(onSubmitTransfer)}
              disabled={isSubmittingTransfer}
            >
              {isSubmittingTransfer && <Loader2 className="w-4 h-4 animate-spin" />}
              确认转交
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitTransfer(onSubmitTransfer)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              转交人 <span className="text-red-400">*</span>
            </label>
            <select
              {...registerTransfer('toUserId')}
              className={cn('select-field', errorsTransfer.toUserId && 'border-red-500/50')}
            >
              <option value="">请选择转交人</option>
              {mockUsers.map(user => (
                <option key={user.id} value={user.id}>{user.username}</option>
              ))}
            </select>
            {errorsTransfer.toUserId && (
              <p className="mt-1 text-sm text-red-400">{errorsTransfer.toUserId.message}</p>
            )}
          </div>
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
            <p className="text-sm text-yellow-400">
              <XCircle className="w-4 h-4 inline mr-2" />
              转交后，该审批将由新的审批人处理，您将不再收到该审批的通知。
            </p>
          </div>
        </form>
      </Modal>
    </>
  )
}
