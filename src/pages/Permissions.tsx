import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Check,
  Building2,
  Users,
  Shield,
  Settings,
  UserPlus,
  CheckSquare,
  Square,
  Loader2
} from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import StatusBadge from '@/components/ui/StatusBadge'
import { permissions as permissionsApi } from '@/api'
import type { Organization, Role, User, Permission } from '../../shared/types'
import { cn } from '@/lib/utils'

const roleSchema = z.object({
  name: z.string().min(1, '角色名称不能为空'),
  code: z.string().min(1, '角色编码不能为空'),
  description: z.string().optional(),
})

const userSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  email: z.string().email('请输入有效的邮箱地址'),
  phone: z.string().min(1, '手机号不能为空'),
  roleId: z.string().min(1, '请选择角色'),
  organizationId: z.string().min(1, '请选择组织'),
  departmentId: z.string().min(1, '请选择部门'),
  password: z.string().min(6, '密码至少6位').optional(),
  status: z.enum(['active', 'disabled']).default('active'),
})

type RoleFormData = z.infer<typeof roleSchema>
type UserFormData = z.infer<typeof userSchema>

type TabType = 'roles' | 'users' | 'permissions'

interface TreeNode extends Organization {
  expanded?: boolean
  children?: TreeNode[]
}

interface PermissionTreeNode extends Permission {
  children?: PermissionTreeNode[]
  checked?: boolean
  indeterminate?: boolean
}

export default function Permissions() {
  const [activeTab, setActiveTab] = useState<TabType>('roles')
  const [orgTree, setOrgTree] = useState<TreeNode[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [allPermissions, setAllPermissions] = useState<Permission[]>([])
  const [permissionTree, setPermissionTree] = useState<PermissionTreeNode[]>([])
  const [loading, setLoading] = useState(false)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [total, setTotal] = useState(0)

  const [roleModalOpen, setRoleModalOpen] = useState(false)
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [permissionModalOpen, setPermissionModalOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [selectedRoleForPermission, setSelectedRoleForPermission] = useState<Role | null>(null)
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])

  const {
    register: registerRole,
    handleSubmit: handleSubmitRole,
    reset: resetRole,
    formState: { errors: errorsRole, isSubmitting: isSubmittingRole }
  } = useForm<RoleFormData>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: '',
      code: '',
      description: '',
    }
  })

  const {
    register: registerUser,
    handleSubmit: handleSubmitUser,
    reset: resetUser,
    formState: { errors: errorsUser, isSubmitting: isSubmittingUser }
  } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      username: '',
      email: '',
      phone: '',
      roleId: '',
      organizationId: '',
      departmentId: '',
      status: 'active',
    }
  })

  const fetchOrgTree = async () => {
    try {
      const data = await permissionsApi.getOrgTree()
      const treeWithExpanded = data.map(item => ({
        ...item,
        expanded: true,
        children: item.children?.map(child => ({
          ...child,
          expanded: true,
          children: child.children?.map(grandchild => ({
            ...grandchild,
            expanded: true
          }))
        }))
      })) as TreeNode[]
      setOrgTree(treeWithExpanded)
      if (treeWithExpanded.length > 0 && !selectedOrgId) {
        setSelectedOrgId(treeWithExpanded[0].id)
      }
    } catch (error) {
      toast.error('获取组织架构失败')
    }
  }

  const fetchRoles = async () => {
    try {
      const data = await permissionsApi.getRoles()
      setRoles(data)
    } catch (error) {
      toast.error('获取角色列表失败')
    }
  }

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const params = {
        page,
        pageSize,
        ...(searchKeyword && { keyword: searchKeyword }),
        ...(selectedOrgId && { organizationId: selectedOrgId }),
      }
      const result = await permissionsApi.getUsers(params)
      setUsers(result.list)
      setTotal(result.total)
    } catch (error) {
      toast.error('获取用户列表失败')
    } finally {
      setLoading(false)
    }
  }

  const fetchPermissions = async () => {
    try {
      const data = await permissionsApi.getPermissions()
      setAllPermissions(data)
    } catch (error) {
      toast.error('获取权限列表失败')
    }
  }

  useEffect(() => {
    fetchOrgTree()
    fetchRoles()
    fetchPermissions()
  }, [])

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers()
    }
  }, [activeTab, page, searchKeyword, selectedOrgId])

  const toggleTreeNode = (nodeId: string) => {
    const toggleNode = (nodes: TreeNode[]): TreeNode[] => {
      return nodes.map(node => {
        if (node.id === nodeId) {
          return { ...node, expanded: !node.expanded }
        }
        if (node.children) {
          return { ...node, children: toggleNode(node.children) }
        }
        return node
      })
    }
    setOrgTree(toggleNode(orgTree))
  }

  const handleCreateRole = () => {
    setEditingRole(null)
    resetRole({ name: '', code: '', description: '' })
    setRoleModalOpen(true)
  }

  const handleEditRole = (role: Role) => {
    setEditingRole(role)
    resetRole({
      name: role.name,
      code: role.code,
      description: role.description || '',
    })
    setRoleModalOpen(true)
  }

  const handleDeleteRole = async (id: string) => {
    if (!confirm('确定要删除该角色吗？删除后关联的用户将失去该角色权限。')) return
    try {
      await permissionsApi.deleteRole(id)
      toast.success('角色已删除')
      fetchRoles()
    } catch (error) {
      toast.error('删除角色失败')
    }
  }

  const handleConfigurePermission = (role: Role) => {
    setSelectedRoleForPermission(role)
    setSelectedPermissions(role.permissions?.map(p => p.id) || [])
    buildPermissionTree(allPermissions, role.permissions?.map(p => p.id) || [])
    setPermissionModalOpen(true)
  }

  const buildPermissionTree = (perms: Permission[], selectedIds: string[]) => {
    const map = new Map<string, PermissionTreeNode>()
    const roots: PermissionTreeNode[] = []

    perms.forEach(perm => {
      map.set(perm.id, { ...perm, checked: selectedIds.includes(perm.id), children: [] })
    })

    perms.forEach(perm => {
      const node = map.get(perm.id)!
      const parentId = perm.code.split('.').slice(0, -1).join('.')
      const parent = map.get(parentId)
      if (parent) {
        parent.children!.push(node)
      } else {
        roots.push(node)
      }
    })

    const updateIndeterminate = (nodes: PermissionTreeNode[]): void => {
      nodes.forEach(node => {
        if (node.children && node.children.length > 0) {
          updateIndeterminate(node.children)
          const allChecked = node.children.every(c => c.checked)
          const someChecked = node.children.some(c => c.checked || c.indeterminate)
          if (allChecked) {
            node.checked = true
            node.indeterminate = false
          } else if (someChecked) {
            node.checked = false
            node.indeterminate = true
          } else {
            node.checked = false
            node.indeterminate = false
          }
        }
      })
    }

    updateIndeterminate(roots)
    setPermissionTree(roots)
  }

  const handlePermissionCheck = (permId: string, checked: boolean) => {
    const updateTree = (nodes: PermissionTreeNode[]): PermissionTreeNode[] => {
      return nodes.map(node => {
        if (node.id === permId) {
          const updatedNode = { ...node, checked, indeterminate: false }
          if (updatedNode.children) {
            const updateChildren = (children: PermissionTreeNode[]): PermissionTreeNode[] => {
              return children.map(child => ({
                ...child,
                checked,
                indeterminate: false,
                children: child.children ? updateChildren(child.children) : undefined
              }))
            }
            updatedNode.children = updateChildren(updatedNode.children)
          }
          return updatedNode
        }
        if (node.children) {
          const updatedChildren = updateTree(node.children)
          const allChecked = updatedChildren.every(c => c.checked)
          const someChecked = updatedChildren.some(c => c.checked || c.indeterminate)
          return {
            ...node,
            children: updatedChildren,
            checked: allChecked ? true : false,
            indeterminate: !allChecked && someChecked ? true : false
          }
        }
        return node
      })
    }

    const newTree = updateTree(permissionTree)
    setPermissionTree(newTree)

    const collectChecked = (nodes: PermissionTreeNode[]): string[] => {
      const ids: string[] = []
      nodes.forEach(node => {
        if (node.checked) ids.push(node.id)
        if (node.children) ids.push(...collectChecked(node.children))
      })
      return ids
    }
    setSelectedPermissions(collectChecked(newTree))
  }

  const onSubmitRole = async (data: RoleFormData) => {
    try {
      if (editingRole) {
        await permissionsApi.updateRole(editingRole.id, data)
        toast.success('角色更新成功')
      } else {
        await permissionsApi.createRole({
          ...data,
          createdAt: new Date().toISOString(),
        })
        toast.success('角色创建成功')
      }
      setRoleModalOpen(false)
      fetchRoles()
    } catch (error) {
      toast.error(editingRole ? '更新角色失败' : '创建角色失败')
    }
  }

  const handleSavePermissions = async () => {
    if (!selectedRoleForPermission) return
    try {
      await permissionsApi.updateRole(selectedRoleForPermission.id, {
        permissions: allPermissions.filter(p => selectedPermissions.includes(p.id))
      })
      toast.success('权限配置成功')
      setPermissionModalOpen(false)
      fetchRoles()
    } catch (error) {
      toast.error('保存权限失败')
    }
  }

  const handleCreateUser = () => {
    setEditingUser(null)
    resetUser({
      username: '',
      email: '',
      phone: '',
      roleId: '',
      organizationId: selectedOrgId || '',
      departmentId: '',
      status: 'active',
    })
    setUserModalOpen(true)
  }

  const handleEditUser = (user: User) => {
    setEditingUser(user)
    resetUser({
      username: user.username,
      email: user.email,
      phone: user.phone,
      roleId: user.roleId,
      organizationId: user.organizationId,
      departmentId: user.departmentId,
      status: user.status,
    })
    setUserModalOpen(true)
  }

  const handleDeleteUser = async (id: string) => {
    if (!confirm('确定要删除该用户吗？')) return
    try {
      await permissionsApi.deleteUser(id)
      toast.success('用户已删除')
      fetchUsers()
    } catch (error) {
      toast.error('删除用户失败')
    }
  }

  const onSubmitUser = async (data: UserFormData) => {
    try {
      if (editingUser) {
        const { password, ...updateData } = data
        await permissionsApi.updateUser(editingUser.id, updateData)
        toast.success('用户更新成功')
      } else {
        if (!data.password) {
          toast.warning('请设置用户密码')
          return
        }
        await permissionsApi.createUser(data as any)
        toast.success('用户创建成功')
      }
      setUserModalOpen(false)
      fetchUsers()
    } catch (error) {
      toast.error(editingUser ? '更新用户失败' : '创建用户失败')
    }
  }

  const renderOrgTree = (nodes: TreeNode[], level = 0) => {
    return nodes.map(node => (
      <div key={node.id}>
        <div
          onClick={() => {
            if (node.children && node.children.length > 0) {
              toggleTreeNode(node.id)
            }
            setSelectedOrgId(node.id)
          }}
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200',
            selectedOrgId === node.id
              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              : 'text-gray-300 hover:bg-white/5',
            level > 0 && 'ml-4'
          )}
        >
          {node.children && node.children.length > 0 ? (
            node.expanded ? (
              <ChevronDown className="w-4 h-4 flex-shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 flex-shrink-0" />
            )
          ) : (
            <span className="w-4 h-4" />
          )}
          {node.type === 'org' && <Building2 className="w-4 h-4 flex-shrink-0 text-blue-400" />}
          {node.type === 'department' && <Users className="w-4 h-4 flex-shrink-0 text-green-400" />}
          {node.type === 'project' && <Settings className="w-4 h-4 flex-shrink-0 text-purple-400" />}
          <span className="text-sm truncate">{node.name}</span>
        </div>
        {node.expanded && node.children && renderOrgTree(node.children, level + 1)}
      </div>
    ))
  }

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      menu: '菜单权限',
      button: '按钮权限',
      data: '数据权限'
    }
    return labels[type] || type
  }

  const groupedPermissions = allPermissions.reduce((acc, perm) => {
    if (!acc[perm.type]) {
      acc[perm.type] = []
    }
    acc[perm.type].push(perm)
    return acc
  }, {} as Record<string, Permission[]>)

  const renderPermissionTree = (nodes: PermissionTreeNode[], level = 0) => {
    return nodes.map(node => (
      <div key={node.id}>
        <div
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-white/5',
            level > 0 && 'ml-6'
          )}
          onClick={() => handlePermissionCheck(node.id, !node.checked)}
        >
          {node.indeterminate ? (
            <CheckSquare className="w-4 h-4 text-blue-400" strokeWidth={3} />
          ) : node.checked ? (
            <CheckSquare className="w-4 h-4 text-blue-400" />
          ) : (
            <Square className="w-4 h-4 text-gray-400" />
          )}
          <span className={cn('text-sm', node.checked ? 'text-white' : 'text-gray-300')}>
            {node.name}
          </span>
          <span className="text-xs text-gray-500">({node.type})</span>
        </div>
        {node.children && node.children.length > 0 && renderPermissionTree(node.children, level + 1)}
      </div>
    ))
  }

  const roleColumns = [
    {
      key: 'name',
      title: '角色名称',
      render: (row: Role) => (
        <div className="font-medium text-white">{row.name}</div>
      )
    },
    {
      key: 'code',
      title: '角色编码',
      render: (row: Role) => (
        <span className="text-gray-300 font-mono text-sm">{row.code}</span>
      )
    },
    {
      key: 'description',
      title: '描述',
      render: (row: Role) => (
        <span className="text-gray-400">{row.description || '-'}</span>
      )
    },
    {
      key: 'permissions',
      title: '权限数量',
      render: (row: Role) => (
        <span className="text-gray-300">{row.permissions?.length || 0} 项</span>
      )
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row: Role) => (
        <span className="text-gray-300">
          {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: Role) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleConfigurePermission(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-purple-400 hover:bg-purple-500/10 transition-colors"
            title="配置权限"
          >
            <Shield className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleEditRole(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="编辑"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDeleteRole(row.id)}
            className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ]

  const userColumns = [
    {
      key: 'username',
      title: '用户名',
      render: (row: User) => (
        <div>
          <div className="font-medium text-white">{row.username}</div>
          <div className="text-xs text-gray-400">{row.email}</div>
        </div>
      )
    },
    {
      key: 'phone',
      title: '手机号',
      render: (row: User) => (
        <span className="text-gray-300">{row.phone}</span>
      )
    },
    {
      key: 'role',
      title: '角色',
      render: (row: User) => (
        <span className="text-gray-300">{row.role?.name || '-'}</span>
      )
    },
    {
      key: 'status',
      title: '状态',
      render: (row: User) => <StatusBadge status={row.status} text={row.status === 'active' ? '正常' : '禁用'} />
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row: User) => (
        <span className="text-gray-300">
          {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm')}
        </span>
      )
    },
    {
      key: 'actions',
      title: '操作',
      render: (row: User) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleEditUser(row)}
            className="p-2 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
            title="编辑"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDeleteUser(row.id)}
            className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ]

  const tabs: { key: TabType; label: string; icon: typeof Shield }[] = [
    { key: 'roles', label: '角色管理', icon: Shield },
    { key: 'users', label: '用户管理', icon: Users },
    { key: 'permissions', label: '权限配置', icon: Settings },
  ]

  const totalPages = Math.ceil(total / pageSize)

  const getFlatOrgs = (nodes: TreeNode[]): { id: string; name: string; type: string }[] => {
    const result: { id: string; name: string; type: string }[] = []
    nodes.forEach(node => {
      result.push({ id: node.id, name: node.name, type: node.type })
      if (node.children) {
        result.push(...getFlatOrgs(node.children))
      }
    })
    return result
  }

  const flatOrgs = getFlatOrgs(orgTree)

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
            <h2 className="text-2xl font-bold text-white">权限管理</h2>
            <p className="text-gray-400 mt-1">管理角色、用户和权限配置</p>
          </div>
          <Button onClick={activeTab === 'roles' ? handleCreateRole : handleCreateUser}>
            <Plus className="w-4 h-4" />
            {activeTab === 'roles' ? '新建角色' : '添加用户'}
          </Button>
        </div>

        <div className="flex gap-1 p-1 bg-white/5 rounded-xl w-fit">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                  activeTab === tab.key
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                )}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {activeTab === 'roles' && (
          <div className="glass-card p-6">
            <DataTable
              columns={roleColumns}
              data={roles}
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
        )}

        {activeTab === 'users' && (
          <div className="glass-card p-6">
            <div className="mb-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="搜索用户名或邮箱..."
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value)
                    setPage(1)
                  }}
                  className="input-field pl-10 w-full sm:w-64"
                />
              </div>
            </div>
            <DataTable
              columns={userColumns}
              data={users}
              loading={loading}
            />
          </div>
        )}

        {activeTab === 'permissions' && (
          <div className="glass-card p-6">
            <div className="space-y-6">
              {Object.entries(groupedPermissions).map(([type, perms]) => (
                <div key={type}>
                  <h3 className="text-lg font-semibold text-white mb-4">
                    {getTypeLabel(type)}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(perms as Permission[]).map((perm) => (
                      <div
                        key={perm.id}
                        className="p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-white">{perm.name}</span>
                          <span className="text-xs text-gray-500 bg-white/10 px-2 py-1 rounded">
                            {perm.code}
                          </span>
                        </div>
                        <p className="text-sm text-gray-400">
                          {perm.resource} - {perm.action}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? '编辑角色' : '新建角色'}
        className="max-w-3xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRoleModalOpen(false)}
            >
              取消
            </Button>
            <Button
              onClick={handleSubmitRole(onSubmitRole)}
              disabled={isSubmittingRole}
            >
              {isSubmittingRole && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingRole ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitRole(onSubmitRole)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                角色名称 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...registerRole('name')}
                className={cn('input-field', errorsRole.name && 'border-red-500/50')}
                placeholder="请输入角色名称"
              />
              {errorsRole.name && (
                <p className="mt-1 text-sm text-red-400">{errorsRole.name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                角色编码 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...registerRole('code')}
                className={cn('input-field', errorsRole.code && 'border-red-500/50')}
                placeholder="请输入角色编码"
              />
              {errorsRole.code && (
                <p className="mt-1 text-sm text-red-400">{errorsRole.code.message}</p>
              )}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              描述
            </label>
            <textarea
              {...registerRole('description')}
              className="input-field min-h-[80px] resize-none"
              placeholder="请输入角色描述"
            />
          </div>
          <div className="pt-4 border-t border-white/10">
            <h4 className="text-sm font-medium text-white mb-4">权限配置</h4>
            <div className="space-y-4 max-h-[300px] overflow-y-auto scrollbar-thin">
              {Object.entries(groupedPermissions).map(([type, perms]) => (
                <div key={type}>
                  <h5 className="text-sm font-medium text-gray-300 mb-2">
                    {getTypeLabel(type)}
                  </h5>
                  <div className="grid grid-cols-2 gap-2">
                    {(perms as Permission[]).map((perm) => {
                      const isChecked = selectedPermissions.includes(perm.id)
                      return (
                        <button
                          key={perm.id}
                          type="button"
                          onClick={() => handlePermissionCheck(perm.id, !isChecked)}
                          className={cn(
                            'flex items-center gap-2 p-3 rounded-lg text-left transition-colors',
                            isChecked
                              ? 'bg-blue-500/20 border border-blue-500/50'
                              : 'bg-white/5 border border-white/10 hover:bg-white/10'
                          )}
                        >
                          <div className={cn(
                            'w-4 h-4 rounded flex items-center justify-center',
                            isChecked ? 'bg-blue-500' : 'bg-white/10'
                          )}>
                            {isChecked && <Check className="w-3 h-3 text-white" />}
                          </div>
                          <span className={cn(
                            'text-sm',
                            isChecked ? 'text-white' : 'text-gray-300'
                          )}>
                            {perm.name}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? '编辑用户' : '添加用户'}
        className="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setUserModalOpen(false)}
            >
              取消
            </Button>
            <Button
              onClick={handleSubmitUser(onSubmitUser)}
              disabled={isSubmittingUser}
            >
              {isSubmittingUser && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingUser ? '保存' : '创建'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitUser(onSubmitUser)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                用户名 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...registerUser('username')}
                className={cn('input-field', errorsUser.username && 'border-red-500/50')}
                placeholder="请输入用户名"
              />
              {errorsUser.username && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.username.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                邮箱 <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                {...registerUser('email')}
                className={cn('input-field', errorsUser.email && 'border-red-500/50')}
                placeholder="请输入邮箱"
              />
              {errorsUser.email && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.email.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                手机号 <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...registerUser('phone')}
                className={cn('input-field', errorsUser.phone && 'border-red-500/50')}
                placeholder="请输入手机号"
              />
              {errorsUser.phone && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.phone.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                角色 <span className="text-red-400">*</span>
              </label>
              <select
                {...registerUser('roleId')}
                className={cn('select-field', errorsUser.roleId && 'border-red-500/50')}
              >
                <option value="">请选择角色</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
              {errorsUser.roleId && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.roleId.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                组织 <span className="text-red-400">*</span>
              </label>
              <select
                {...registerUser('organizationId')}
                className={cn('select-field', errorsUser.organizationId && 'border-red-500/50')}
              >
                <option value="">请选择组织</option>
                {flatOrgs.filter(o => o.type === 'org').map((org) => (
                  <option key={org.id} value={org.id}>{org.name}</option>
                ))}
              </select>
              {errorsUser.organizationId && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.organizationId.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                部门 <span className="text-red-400">*</span>
              </label>
              <select
                {...registerUser('departmentId')}
                className={cn('select-field', errorsUser.departmentId && 'border-red-500/50')}
              >
                <option value="">请选择部门</option>
                {flatOrgs.filter(o => o.type === 'department').map((dept) => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
              {errorsUser.departmentId && (
                <p className="mt-1 text-sm text-red-400">{errorsUser.departmentId.message}</p>
              )}
            </div>
            {!editingUser && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  密码 <span className="text-red-400">*</span>
                </label>
                <input
                  type="password"
                  {...registerUser('password')}
                  className={cn('input-field', errorsUser.password && 'border-red-500/50')}
                  placeholder="请输入密码"
                />
                {errorsUser.password && (
                  <p className="mt-1 text-sm text-red-400">{errorsUser.password.message}</p>
                )}
              </div>
            )}
          </div>
        </form>
      </Modal>
    </>
  )
}


