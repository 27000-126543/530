import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { Channel, ChannelType } from '../../shared/types.js';

const router = Router();

const createChannelSchema = z.object({
  name: z.string().min(1, '渠道名称不能为空'),
  type: z.enum(['email', 'sms', 'push', 'wechat', 'dingtalk', 'webhook', 'other']),
  config: z.record(z.any()).default({}),
  dailyLimit: z.number().int().min(0).default(0),
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const type = req.query.type as string;
    const status = req.query.status as string;

    await db.read();
    let channels = [...db.data.channels];

    if (type) {
      channels = channels.filter(c => c.type === type);
    }
    if (status) {
      channels = channels.filter(c => c.status === status);
    }

    const total = channels.length;
    const list = channels.slice((page - 1) * pageSize, page * pageSize);

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取渠道列表失败'));
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.read();
    const channel = db.data.channels.find(c => c.id === id);
    
    if (!channel) {
      return res.status(404).json(error('渠道不存在'));
    }

    res.json(success(channel));
  } catch {
    res.status(500).json(error('获取渠道详情失败'));
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const data = createChannelSchema.parse(req.body);
    const now = new Date().toISOString();

    const newChannel = {
      id: `channel-${uuidv4().slice(0, 8)}`,
      ...data,
      status: 'inactive',
      usedToday: 0,
      createdAt: now,
    } as Channel;

    await db.read();
    db.data.channels.push(newChannel);
    await db.write();

    res.json(success(newChannel, '渠道创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建渠道失败'));
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = createChannelSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.channels.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('渠道不存在'));
    }

    db.data.channels[index] = {
      ...db.data.channels[index],
      ...data,
    };

    await db.write();
    res.json(success(db.data.channels[index], '渠道更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新渠道失败'));
  }
});

router.post('/:id/test', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const channel = db.data.channels.find(c => c.id === id);
    
    if (!channel) {
      return res.status(404).json(error('渠道不存在'));
    }

    const successRate = Math.random() > 0.1;
    
    setTimeout(() => {
      if (successRate) {
        res.json(success({ success: true, responseTime: Math.floor(Math.random() * 200 + 50) }, '渠道连接测试成功'));
      } else {
        res.status(400).json(error('渠道连接测试失败：连接超时'));
      }
    }, 500);
  } catch {
    res.status(500).json(error('测试渠道失败'));
  }
});

router.get('/:id/statistics', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const channel = db.data.channels.find(c => c.id === id);
    
    if (!channel) {
      return res.status(404).json(error('渠道不存在'));
    }

    const sendRecords = db.data.sendRecords.filter(s => s.channelType === channel.type);
    const totalSent = sendRecords.length;
    const failed = sendRecords.filter(s => s.status === 'failed').length;
    const delivered = sendRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length;
    const opened = sendRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length;
    const clicked = sendRecords.filter(s => s.status === 'clicked').length;

    const dailyData = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      const dateStr = date.toISOString().split('T')[0];
      const dayRecords = sendRecords.filter(s => s.createdAt.startsWith(dateStr));
      return {
        date: dateStr,
        sent: dayRecords.length,
        success: dayRecords.filter(s => s.status !== 'failed').length,
        failed: dayRecords.filter(s => s.status === 'failed').length,
      };
    });

    res.json(success({
      overview: {
        totalSent,
        failed,
        delivered,
        opened,
        clicked,
        successRate: totalSent > 0 ? Math.round(((totalSent - failed) / totalSent) * 100) : 0,
        deliveryRate: totalSent > 0 ? Math.round((delivered / totalSent) * 100) : 0,
        openRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
        clickRate: opened > 0 ? Math.round((clicked / opened) * 100) : 0,
      },
      usage: {
        dailyLimit: channel.dailyLimit,
        usedToday: channel.usedToday,
        remaining: channel.dailyLimit - channel.usedToday,
        usageRate: channel.dailyLimit > 0 ? Math.round((channel.usedToday / channel.dailyLimit) * 100) : 0,
      },
      dailyData,
    }));
  } catch {
    res.status(500).json(error('获取渠道统计失败'));
  }
});

export default router;
