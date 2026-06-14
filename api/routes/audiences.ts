/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { Audience } from '../../shared/types.js';

const router = Router();

const createAudienceSchema = z.object({
  name: z.string().min(1, '分群名称不能为空'),
  description: z.string().optional(),
  rules: z.array(z.any()).default([]),
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const keyword = req.query.keyword as string;
    const status = req.query.status as string;

    await db.read();
    let audiences = [...db.data.audiences];

    if (keyword) {
      audiences = audiences.filter(a => a.name.includes(keyword) || a.description?.includes(keyword));
    }
    if (status) {
      audiences = audiences.filter(a => a.status === status);
    }

    const total = audiences.length;
    const list = audiences.slice((page - 1) * pageSize, page * pageSize).map(a => ({
      ...a,
      creator: db.data.users.find(u => u.id === a.createdBy),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取分群列表失败'));
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.read();
    const audience = db.data.audiences.find(a => a.id === id);
    
    if (!audience) {
      return res.status(404).json(error('分群不存在'));
    }

    const audienceWithCreator = {
      ...audience,
      creator: db.data.users.find(u => u.id === audience.createdBy),
    };

    res.json(success(audienceWithCreator));
  } catch {
    res.status(500).json(error('获取分群详情失败'));
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const data = createAudienceSchema.parse(req.body);
    const now = new Date().toISOString();

    const baseCount = Math.floor(Math.random() * 50000 + 10000);
    
    const newAudience = {
      id: `aud-${uuidv4().slice(0, 8)}`,
      ...data,
      estimatedCount: baseCount,
      status: 'calculating',
      createdBy: (req as any).user!.userId,
      createdAt: now,
      updatedAt: now,
    } as Audience;

    await db.read();
    db.data.audiences.unshift(newAudience);
    await db.write();

    setTimeout(async () => {
      await db.read();
      const index = db.data.audiences.findIndex(a => a.id === newAudience.id);
      if (index !== -1) {
        db.data.audiences[index].status = 'ready';
        db.data.audiences[index].actualCount = baseCount + Math.floor(Math.random() * 2000 - 1000);
        await db.write();
      }
    }, 3000);

    res.json(success(newAudience, '分群创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建分群失败'));
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = createAudienceSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.audiences.findIndex(a => a.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('分群不存在'));
    }

    db.data.audiences[index] = {
      ...db.data.audiences[index],
      ...data,
      updatedAt: new Date().toISOString(),
    };

    await db.write();
    res.json(success(db.data.audiences[index], '分群更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新分群失败'));
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.audiences.findIndex(a => a.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('分群不存在'));
    }

    const usedInCampaign = db.data.campaigns.some(c => c.audienceId === id);
    if (usedInCampaign) {
      return res.status(400).json(error('该分群已被活动使用，不能删除'));
    }

    db.data.audiences.splice(index, 1);
    await db.write();

    res.json(success(null, '分群删除成功'));
  } catch {
    res.status(500).json(error('删除分群失败'));
  }
});

router.post('/:id/calculate', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.audiences.findIndex(a => a.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('分群不存在'));
    }

    db.data.audiences[index].status = 'calculating';
    db.data.audiences[index].updatedAt = new Date().toISOString();
    await db.write();

    setTimeout(async () => {
      await db.read();
      const idx = db.data.audiences.findIndex(a => a.id === id);
      if (idx !== -1) {
        db.data.audiences[idx].status = 'ready';
        db.data.audiences[idx].actualCount = db.data.audiences[idx].estimatedCount + Math.floor(Math.random() * 5000 - 2500);
        await db.write();
      }
    }, 2000);

    res.json(success(null, '正在重新计算分群人数'));
  } catch {
    res.status(500).json(error('计算分群失败'));
  }
});

router.get('/:id/export', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const audience = db.data.audiences.find(a => a.id === id);
    
    if (!audience) {
      return res.status(404).json(error('分群不存在'));
    }

    const mockUsers = Array.from({ length: Math.min(audience.actualCount || audience.estimatedCount, 1000) }, (_, i) => ({
      userId: `u-${10000 + i}`,
      userName: `用户${i + 1}`,
      phone: `138${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`,
      email: `user${i + 1}@example.com`,
      tags: ['活跃用户', '高价值'],
    }));

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${audience.name}.csv"`);
    
    const header = '用户ID,用户名,手机号,邮箱,标签\n';
    const rows = mockUsers.map(u => `${u.userId},${u.userName},${u.phone},${u.email},"${u.tags.join(';')}"`).join('\n');
    
    res.send('\uFEFF' + header + rows);
  } catch {
    res.status(500).json(error('导出分群失败'));
  }
});

export default router;
