/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { signToken } from '../utils/jwt.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { success, error } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { User } from '../../shared/types.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().min(1, '邮箱不能为空').email('邮箱格式不正确'),
  password: z.string().min(1, '密码不能为空'),
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    
    await db.read();
    const user = db.data.users.find(u => u.email === email);
    
    if (!user) {
      return res.status(401).json(error('邮箱或密码错误'));
    }

    if (user.status === 'disabled') {
      return res.status(403).json(error('账号已被禁用'));
    }

    const isPasswordValid = await comparePassword(password, user.password);
    
    if (!isPasswordValid) {
      return res.status(401).json(error('邮箱或密码错误'));
    }

    const token = signToken({
      userId: user.id,
      username: user.username,
      roleId: user.roleId,
      organizationId: user.organizationId,
    });

    const role = db.data.roles.find(r => r.id === user.roleId);
    const permissions = db.data.rolePermissions
      .filter(rp => rp.roleId === user.roleId)
      .map(rp => db.data.permissions.find(p => p.id === rp.permissionId))
      .filter(Boolean);

    const { password: _password, ...userWithoutPassword } = user;
    res.json(success({
      token,
      user: {
        ...userWithoutPassword,
        role,
        permissions,
      },
    }, '登录成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('登录失败'));
  }
});

router.post('/logout', authMiddleware, (_req, res) => {
  res.json(success(null, '登出成功'));
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    await db.read();
    const user = db.data.users.find(u => u.id === (req as any).user?.userId) as User;
    
    if (!user) {
      return res.status(404).json(error('用户不存在'));
    }

    const role = db.data.roles.find(r => r.id === user.roleId);
    const permissions = db.data.rolePermissions
      .filter(rp => rp.roleId === user.roleId)
      .map(rp => db.data.permissions.find(p => p.id === rp.permissionId))
      .filter(Boolean);

    const { password: _password, ...userWithoutPassword } = user;
    res.json(success({
      ...userWithoutPassword,
      role,
      permissions,
    }));
  } catch {
    res.status(500).json(error('获取用户信息失败'));
  }
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, '旧密码不能为空'),
  newPassword: z.string().min(6, '新密码至少6位'),
});

router.put('/password', authMiddleware, async (req, res) => {
  try {
    const { oldPassword, newPassword } = changePasswordSchema.parse(req.body);
    
    await db.read();
    const user = db.data.users.find(u => u.id === (req as any).user?.userId);
    
    if (!user) {
      return res.status(404).json(error('用户不存在'));
    }

    const isPasswordValid = await comparePassword(oldPassword, user.password);
    
    if (!isPasswordValid) {
      return res.status(400).json(error('旧密码错误'));
    }

    const newHash = await hashPassword(newPassword);
    const userIndex = db.data.users.findIndex(u => u.id === (req as any).user?.userId);
    if (userIndex !== -1) {
      db.data.users[userIndex].password = newHash;
    }
    
    await db.write();
    res.json(success(null, '密码修改成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('密码修改失败'));
  }
});

export default router;
