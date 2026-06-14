import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  Users,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X
} from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { audiences as audiencesApi } from '@/api'
import type { Audience, AudienceStatus } from '../../shared/types'
import { cn } from '@/lib/utils'

const audienceSchema = z.object({
  name: z.string().min(1, '分群名称不能为空'),
  description: z.string().optional(),
  rules: z.array(z.object({
    field: z.string().min(1, '字段不能为空'),
    operator: z.string().min(1, '操作符不能为空'),
    value: z.string().min(1, '值不能为空'),
    logic: z.enum(['and', 'or']).default('and')
  })).min(1, '至少需要一个规则')
})

type AudienceFormData = z.infer<typeof audienceSchema>

const statusOptions: { value: AudienceStatus | 'all'; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'calculating', label: '计算中' },
  { value: 'ready', label: '就绪' },
  { value: 'error', label: '错误' },
]

const fieldOptions = [
  { value: 'email', label: '邮箱' },
  { value: 'phone', label: '手机号' },
  { value: 'age', label: '年龄' },
  { value: 'gender', label: '性别' },
  { value: 'city', label: '城市' },
  { value: 'registerDate', label: '注册日期' },
  { value: 'lastActive', label: '最后活跃' },
]

const operatorOptions = [
  { value: 'equals', label: '等于' },
  { value: 'not_equals', label: '不等于' },
  { value: 'contains', label: '包含' },
  { value: 'not_contains', label: '不包含' },
  { value: 'greater_than', label: '大于' },
  { value: 'less_than', label: '小于' },
  { value: 'between', label: '在...之间' },
]

const logicOptions = [
  { value: 'and', label: '且' },
  { value: 'or', label: '或' },
]

export default function Audiences() {
  const [audiences, setAudiences] = useState<Audience[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAudience, setEditingAudience] = useState<Audience | null>(null)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<AudienceStatus | 'all'>('all')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const [calculatingId, setCalculatingId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting }
  } = useForm<AudienceFormData>({
    resolver: zodResolver(audienceSchema),
    defaultValues: {
      name: '',
      description: '',
      rules: [{ field: '', operator: '', value: '', logic: 'and' }]
    }
  })

  const fetchAudiences = async () => {
    setLoading(true)
    try {
      const params = {
        page,
        pageSize,
        ...(searchKeyword && { keyword: searchKeyword }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
      }

      const result = await audiencesApi.getList(params)
      setAudiences(result.list)
      setTotal(result.total)
    } catch (error) {
      toast.error('获取用户分群列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAudiences()
  }, [page, searchKeyword, statusFilter])

  const handleCreate = () => {
    setEditingAudience(null)
    reset({
      name: '',
      description: '',
      rules: [{ field: '', operator: '', value: '', logic: 'and' }]
    })
    setModalOpen(true)
  }

  const handleEdit = (audience: Audience) => {
    setEditingAudience(audience)
    reset({
      name: audience.name,
      description: audience.description || '',
      rules: audience.rules as any
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除该用户分群吗？')) return
    try {
      await audiencesApi.delete(id)
      toast.success('删除成功')
      fetchAudiences()
    } catch (error) {
      toast.error('删除失败')
    }
  }

  const handleCalculate = async (audience: Audience) => {
    setCalculatingId(audience.id)
    try {
      await audiencesApi.calculate(audience.id)
      toast.success('计算任务已启动')
      fetchAudiences()
    } catch (error) {
      toast.error('启动计算失败')
    } finally {
      setCalculatingId(null)
    }
  }

  const handleExport = async (audience: Audience) => {
    try {
      const blob = await audiencesApi.export(audience.id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${audience.name}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
      toast.success('导出成功')
    } catch (error) {
      toast.error('导出失败')
    }
  }

  const onSubmit = async (data: AudienceFormData) => {
    try {
      if (editingAudience) {
        await audiencesApi.update(editingAudience.id, data as any)
        toast.success('用户分群更新成功')
      } else {
        await audiencesApi.create({
          ...data,
          createdBy: 'user-1',
          estimatedCount: 0,
          status: 'calculating'
        } as any)
        toast.success('用户分群创建成功')
      }
      setModalOpen(false)
      fetchAudiences()
    } catch (error) {
      toast.error(editingAudience ? '更新用户分群失败' : '创建用户分群失败')
    }
  }

  const addRule = () => {
    const rules = control._formValues.rules || []
    reset({
      ...control._formValues,
      rules: [...rules, { field: '', operator: '', value: '', logic: 'and' }]
    })
  }

  const removeRule = (index: number) => {
    const rules = control._formValues.rules || []
    if (rules.length > 1) {
      reset({
        ...control._formValues,
        rules: rules.filter((_: any, i: number) => i !== index)
      })
    }
  }

  const columns = [
    {
      key: 'name',
      title: '分群名称',
      render: (row: Audience) => (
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
      render: (row: Audience) => <StatusBadge status={row.status} />
    },
    {
      key: 'estimatedCount',
      title: '预估人数',
      render: (row: Audience) => (
        <span className="text-gray-300">{row.estimatedCount?.toLocaleString() || '-'}</span>
      )
    },
    {
      key: 'actualCount',
      title: '实际人数',
      render: (row: Audience) => (
        <span className="text-gray-300">{row.actualCount?.toLocaleString() || '-'}</span>
      )
    },
    {
      key: 'ruleCount',
      title: '规则数',
      render: (row: Audience) => (
        <span className="text-gray-300">{row.rules?.length || 0} 条</span>
      )
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row: Audience) => (
        <span className="text-gray-300">
          {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: Audience) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCalculate(row)}
            disabled={calculatingId === row.id}
            className={cn(
              'p-2 rounded-lg transition-colors',
              calculatingId === row.id
                ? 'text-gray-600 cursor-not-allowed'
                : 'text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10'
            )}
            title="计算人数"
          >
            <RefreshCw className={cn('w-4 h-4', calculatingId === row.id && 'animate-spin')} />
          </button>
          <button
            onClick={() => handleExport(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-green-400 hover:bg-green-500/10 transition-colors"
            title="导出"
          >
            <Download className="w-4 h-4" />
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
            className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ]

  const totalPages = Math.ceil(total / pageSize)

  const renderRuleFields = () => {
    const rules = control._formValues.rules || []
    return rules.map((rule: any, index: number) => (
      <div key={index} className="flex items-end gap-3 p-4 bg-white/5 rounded-xl">
        {index > 0 && (
          <div className="w-16">
            <select
              {...register(`rules.${index}.logic` as const)}
              className="select-field"
            >
              {logicOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        )}
        {index === 0 && <div className="w-16" />}
        <div className="flex-1 grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              字段
            </label>
            <select
              {...register(`rules.${index}.field` as const)}
              className={cn('select-field', errors.rules?.[index]?.field && 'border-red-500/50')}
            >
              <option value="">请选择字段</option>
              {fieldOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              操作符
            </label>
            <select
              {...register(`rules.${index}.operator` as const)}
              className={cn('select-field', errors.rules?.[index]?.operator && 'border-red-500/50')}
            >
              <option value="">请选择操作符</option>
              {operatorOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              值
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                {...register(`rules.${index}.value` as const)}
                className={cn('select-field flex-1', errors.rules?.[index]?.value && 'border-red-500/50')}
                placeholder="请输入值"
              />
              {rules.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRule(index)}
                  className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    ))
  }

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
                  placeholder="搜索分群名称..."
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
                    setStatusFilter(e.target.value as AudienceStatus | 'all')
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
              新建分群
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">总用户数</p>
                <p className="text-2xl font-bold text-white">
                  {audiences.reduce((sum, a) => sum + (a.actualCount || 0), 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">分群数量</p>
                <p className="text-2xl font-bold text-white">{total}</p>
              </div>
            </div>
          </div>
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-yellow-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">计算中</p>
                <p className="text-2xl font-bold text-white">
                  {audiences.filter(a => a.status === 'calculating').length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <DataTable
            columns={columns}
            data={audiences}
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
        title={editingAudience ? '编辑用户分群' : '新建用户分群'}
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
              {editingAudience ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                分群名称 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className={cn('input-field', errors.name && 'border-red-500/50')}
                placeholder="请输入分群名称"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-400">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                描述
              </label>
              <input
                type="text"
                {...register('description')}
                className="input-field"
                placeholder="请输入分群描述"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-medium text-white">分群规则</h4>
              <Button type="button" variant="secondary" size="sm" onClick={addRule}>
                <Plus className="w-4 h-4" />
                添加规则
              </Button>
            </div>
            <div className="space-y-3">
              {renderRuleFields()}
            </div>
            {errors.rules && (
              <p className="mt-2 text-sm text-red-400">至少需要一条有效规则</p>
            )}
          </div>
        </form>
      </Modal>
    </>
  )
}
