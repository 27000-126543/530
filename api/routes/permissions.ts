import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import { hashPassword } from '../utils/password.js';
import type { Organization, Role, User } from '../../shared/types.js';

const router = Router();

function buildOrgTree(orgs: Organization[], parentId?: string): Organization[] {
  return orgs
    .filter(o => o.parentId === parentId)
    .map(o => ({
      ...o,
      children: buildOrgTree(orgs, o.id),
    }));
}

router.get('/org-tree', authMiddleware, async (_req, res) => {
  try {
    await db.read();
    const tree = buildOrgTree(db.data.organizations);
    res.json(success(tree));
  } catch {
    res.status(500).json(error('获取组织架构失败'));
  }
});

router.get('/organizations', authMiddleware, async (_req, res) => {
  try {
    await db.read();
    const tree = buildOrgTree(db.data.organizations);
    res.json(success(tree));
  } catch {
    res.status(500).json(error('获取组织架构失败'));
  }
});

router.get('/list', authMiddleware, async (_req, res) => {
  try {
    await db.read();
    res.json(success(db.data.permissions));
  } catch {
    res.status(500).json(error('获取权限列表失败'));
  }
});

const createOrgSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  parentId: z.string().optional(),
  type: z.enum(['org', 'department', 'project']),
  config: z.record(z.any()).optional(),
});

router.post('/organizations', authMiddleware, async (req, res) => {
  try {
    const data = createOrgSchema.parse(req.body);
    const now = new Date().toISOString();

    const newOrg = {
      id: `${data.type === 'org' ? 'org' : data.type === 'department' ? 'dept' : 'proj'}-${uuidv4().slice(0, 8)}`,
      ...data,
      createdAt: now,
    } as Organization;

    await db.read();
    db.data.organizations.push(newOrg);
    await db.write();

    res.json(success(newOrg, '创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建失败'));
  }
});

router.put('/organizations/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = createOrgSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.organizations.findIndex(o => o.id === id);

    if (index === -1) {
      return res.status(404).json(error('组织不存在'));
    }

    db.data.organizations[index] = {
      ...db.data.organizations[index],
      ...data,
    };

    await db.write();
    res.json(success(db.data.organizations[index], '更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新失败'));
  }
});

router.delete('/organizations/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const hasChildren = db.data.organizations.some(o => o.parentId === id);
    if (hasChildren) {
      return res.status(400).json(error('存在下级组织，不能删除'));
    }

    const hasUsers = db.data.users.some(u => u.organizationId === id || u.departmentId === id);
    if (hasUsers) {
      return res.status(400).json(error('该组织下存在用户，不能删除'));
    }

    const index = db.data.organizations.findIndex(o => o.id === id);
    if (index === -1) {
      return res.status(404).json(error('组织不存在'));
    }

    db.data.organizations.splice(index, 1);
    await db.write();

    res.json(success(null, '删除成功'));
  } catch {
    res.status(500).json(error('删除失败'));
  }
});

router.get('/roles', authMiddleware, async (_req, res) => {
  try {
    await db.read();
    const roles = db.data.roles.map(role => ({
      ...role,
      permissions: db.data.rolePermissions
        .filter(rp => rp.roleId === role.id)
        .map(rp => db.data.permissions.find(p => p.id === rp.permissionId))
        .filter(Boolean),
      userCount: db.data.users.filter(u => u.roleId === role.id).length,
    }));

    res.json(success(roles));
  } catch {
    res.status(500).json(error('获取角色列表失败'));
  }
});

const createRoleSchema = z.object({
  name: z.string().min(1, '角色名称不能为空'),
  code: z.string().min(1, '角色编码不能为空'),
  description: z.string().optional(),
  permissionIds: z.array(z.string()).default([]),
});

router.post('/roles', authMiddleware, async (req, res) => {
  try {
    const { permissionIds, ...data } = createRoleSchema.parse(req.body);
    const now = new Date().toISOString();

    const newRole = {
      id: `role-${uuidv4().slice(0, 8)}`,
      ...data,
      createdAt: now,
    } as Role;

    await db.read();
    db.data.roles.push(newRole);

    permissionIds.forEach(pid => {
      db.data.rolePermissions.push({ roleId: newRole.id, permissionId: pid });
    });

    await db.write();

    res.json(success(newRole, '角色创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建角色失败'));
  }
});

router.put('/roles/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { permissionIds, ...data } = createRoleSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.roles.findIndex(r => r.id === id);

    if (index === -1) {
      return res.status(404).json(error('角色不存在'));
    }

    db.data.roles[index] = {
      ...db.data.roles[index],
      ...data,
    };

    if (permissionIds) {
      db.data.rolePermissions = db.data.rolePermissions.filter(rp => rp.roleId !== id);
      permissionIds.forEach(pid => {
        db.data.rolePermissions.push({ roleId: id, permissionId: pid });
      });
    }

    await db.write();
    res.json(success(db.data.roles[index], '角色更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新角色失败'));
  }
});

router.delete('/roles/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const hasUsers = db.data.users.some(u => u.roleId === id);
    if (hasUsers) {
      return res.status(400).json(error('该角色下存在用户，不能删除'));
    }

    const index = db.data.roles.findIndex(r => r.id === id);
    if (index === -1) {
      return res.status(404).json(error('角色不存在'));
    }

    db.data.roles.splice(index, 1);
    db.data.rolePermissions = db.data.rolePermissions.filter(rp => rp.roleId !== id);
    await db.write();

    res.json(success(null, '删除成功'));
  } catch {
    res.status(500).json(error('删除失败'));
  }
});

function excludePassword(user: any): Omit<User, 'password'> {
  const { password, ...rest } = user;
  return rest;
}

router.get('/users', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const keyword = req.query.keyword as string;
    const roleId = req.query.roleId as string;
    const departmentId = req.query.departmentId as string;

    await db.read();
    let users = [...db.data.users];

    if (keyword) {
      users = users.filter(u => 
        u.username.includes(keyword) || u.email.includes(keyword) || u.phone.includes(keyword)
      );
    }
    if (roleId) {
      users = users.filter(u => u.roleId === roleId);
    }
    if (departmentId) {
      users = users.filter(u => u.departmentId === departmentId);
    }

    const total = users.length;
    const list = users.slice((page - 1) * pageSize, page * pageSize).map(u => ({
      ...excludePassword(u),
      role: db.data.roles.find(r => r.id === u.roleId),
      organization: db.data.organizations.find(o => o.id === u.organizationId),
      department: db.data.organizations.find(o => o.id === u.departmentId),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取用户列表失败'));
  }
});

const createUserSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  email: z.string().email('邮箱格式不正确'),
  phone: z.string().min(1, '手机号不能为空'),
  roleId: z.string().min(1, '角色不能为空'),
  organizationId: z.string().min(1, '组织不能为空'),
  departmentId: z.string().min(1, '部门不能为空'),
  password: z.string().min(6, '密码至少6位'),
});

router.post('/users', authMiddleware, async (req, res) => {
  try {
    const { password, ...data } = createUserSchema.parse(req.body);
    const now = new Date().toISOString();

    await db.read();
    const exists = db.data.users.some(u => u.email === data.email);
    if (exists) {
      return res.status(400).json(error('邮箱已存在'));
    }

    const hashedPassword = await hashPassword(password);

    const newUser = {
      id: `user-${uuidv4().slice(0, 8)}`,
      ...data,
      password: hashedPassword,
      status: 'active',
      createdAt: now,
    } as User;

    db.data.users.push(newUser);
    await db.write();

    const { password: _, ...userWithoutPassword } = newUser;
    res.json(success(userWithoutPassword, '用户创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建用户失败'));
  }
});

router.put('/users/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { password, ...data } = createUserSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.users.findIndex(u => u.id === id);

    if (index === -1) {
      return res.status(404).json(error('用户不存在'));
    }

    const updateData: any = { ...data };
    if (password) {
      updateData.password = await hashPassword(password);
    }

    db.data.users[index] = {
      ...db.data.users[index],
      ...updateData,
    };

    await db.write();
    const { password: _, ...userWithoutPassword } = db.data.users[index];
    res.json(success(userWithoutPassword, '用户更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新用户失败'));
  }
});

router.delete('/users/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.users.findIndex(u => u.id === id);
    if (index === -1) {
      return res.status(404).json(error('用户不存在'));
    }

    db.data.users.splice(index, 1);
    await db.write();

    res.json(success(null, '删除成功'));
  } catch {
    res.status(500).json(error('删除失败'));
  }
});

export default router;
