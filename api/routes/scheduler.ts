/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { ScheduledJob } from '../../shared/types.js';

const router = Router();

router.get('/jobs', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;
    const type = req.query.type as string;

    await db.read();
    let jobs = [...db.data.scheduledJobs];

    if (status) {
      jobs = jobs.filter(j => j.status === status);
    }
    if (type) {
      jobs = jobs.filter(j => j.type === type);
    }

    const total = jobs.length;
    const list = jobs.slice((page - 1) * pageSize, page * pageSize).map(j => ({
      ...j,
      creator: db.data.users.find(u => u.id === j.createdBy),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取任务列表失败'));
  }
});

router.get('/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const job = db.data.scheduledJobs.find(j => j.id === id);

    if (!job) {
      return res.status(404).json(error('任务不存在'));
    }

    res.json(success({
      ...job,
      creator: db.data.users.find(u => u.id === job.createdBy),
    }));
  } catch {
    res.status(500).json(error('获取任务详情失败'));
  }
});

const createJobSchema = z.object({
  name: z.string().min(1, '任务名称不能为空'),
  type: z.enum(['scheduled', 'triggered', 'api', 'data_sync']),
  cronExpression: z.string().optional(),
  config: z.record(z.any()).default({}),
});

router.post('/jobs', authMiddleware, async (req, res) => {
  try {
    const data = createJobSchema.parse(req.body);
    const now = new Date().toISOString();

    const newJob = {
      id: `job-${uuidv4().slice(0, 8)}`,
      ...data,
      status: 'active',
      createdBy: (req as any).user!.userId,
      createdAt: now,
    } as ScheduledJob;

    await db.read();
    db.data.scheduledJobs.unshift(newJob);
    await db.write();

    res.json(success(newJob, '任务创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建任务失败'));
  }
});

router.put('/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = createJobSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.scheduledJobs.findIndex(j => j.id === id);

    if (index === -1) {
      return res.status(404).json(error('任务不存在'));
    }

    db.data.scheduledJobs[index] = {
      ...db.data.scheduledJobs[index],
      ...data,
    };

    await db.write();
    res.json(success(db.data.scheduledJobs[index], '任务更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新任务失败'));
  }
});

router.delete('/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.scheduledJobs.findIndex(j => j.id === id);

    if (index === -1) {
      return res.status(404).json(error('任务不存在'));
    }

    db.data.scheduledJobs.splice(index, 1);
    await db.write();

    res.json(success(null, '任务删除成功'));
  } catch {
    res.status(500).json(error('删除任务失败'));
  }
});

router.post('/jobs/:id/run', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.scheduledJobs.findIndex(j => j.id === id);

    if (index === -1) {
      return res.status(404).json(error('任务不存在'));
    }

    db.data.scheduledJobs[index].lastRunAt = new Date().toISOString();
    await db.write();

    setTimeout(() => {
      console.log(`任务 ${id} 执行完成`);
    }, 1000);

    res.json(success(null, '任务已触发执行'));
  } catch {
    res.status(500).json(error('执行任务失败'));
  }
});

router.post('/jobs/:id/pause', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.scheduledJobs.findIndex(j => j.id === id);

    if (index === -1) {
      return res.status(404).json(error('任务不存在'));
    }

    const job = db.data.scheduledJobs[index];
    db.data.scheduledJobs[index].status = job.status === 'active' ? 'paused' : 'active';

    await db.write();
    res.json(success(db.data.scheduledJobs[index], 
      job.status === 'active' ? '任务已暂停' : '任务已恢复'
    ));
  } catch {
    res.status(500).json(error('操作失败'));
  }
});

router.get('/jobs/:id/logs', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const logs = Array.from({ length: 20 }, (_, i) => {
      const date = new Date();
      date.setHours(date.getHours() - i);
      const success = Math.random() > 0.1;
      return {
        id: `log-${i}`,
        jobId: id,
        startTime: date.toISOString(),
        endTime: new Date(date.getTime() + Math.random() * 60000).toISOString(),
        status: success ? 'success' : 'failed',
        duration: Math.floor(Math.random() * 60000),
        message: success ? '执行成功' : '执行失败：连接超时',
        recordsProcessed: success ? Math.floor(Math.random() * 10000) : 0,
      };
    });

    res.json(success({
      list: logs,
      total: logs.length,
    }));
  } catch {
    res.status(500).json(error('获取任务日志失败'));
  }
});

export default router;
