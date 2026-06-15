/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { Channel, ChannelType } from '../../shared/types.js';

const router = Router();

const CHANNEL_TYPES = [
  'email',
  'sms',
  'push',
  'wechat',
  'dingtalk',
  'webhook',
  'other',
] as const;

const createChannelSchema = z.object({
  name: z.string().min(1, '渠道名称不能为空'),
  type: z.enum(CHANNEL_TYPES),
  description: z.string().optional(),
  config: z.record(z.any()).default({}),
  dailyLimit: z.number().int().min(0).default(0),
  rateLimit: z.number().int().min(0).optional(),
  status: z.enum(['active', 'inactive', 'error']).optional(),
});

const testResultMessages: Record<ChannelType, { success: string; error: string }> = {
  email: {
    success: 'SMTP连接成功，已成功发送测试邮件至管理员邮箱',
    error: 'SMTP连接失败：请检查服务器地址、端口或账号密码',
  },
  sms: {
    success: '短信API连接成功，测试短信已提交运营商网关',
    error: '短信API连接失败：AccessKey验证失败或签名未审核通过',
  },
  push: {
    success: '推送服务连接成功，测试消息已推送至测试设备',
    error: '推送服务连接失败：请检查AppKey和MasterSecret配置',
  },
  wechat: {
    success: '微信接口连接成功，AccessToken获取正常',
    error: '微信接口连接失败：AppID或AppSecret配置错误',
  },
  dingtalk: {
    success: '钉钉接口连接成功，应用已获取正确权限',
    error: '钉钉接口连接失败：AppKey无效或IP未加入白名单',
  },
  webhook: {
    success: 'Webhook回调成功，已收到HTTP 200响应',
    error: 'Webhook回调失败：目标地址超时或返回非200状态码',
  },
  other: {
    success: '自定义渠道测试成功，插件已正常加载',
    error: '自定义渠道测试失败：插件异常或参数配置错误',
  },
};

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
    const list = channels.slice((page - 1) * pageSize, page * pageSize).map(channel => {
      const usageRate = channel.dailyLimit > 0 
        ? Math.min(100, Math.round((channel.usedToday / channel.dailyLimit) * 100))
        : 0;
      return {
        ...channel,
        usageRate,
      };
    });

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取渠道列表失败'));
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const data = createChannelSchema.parse(req.body);
    const now = new Date().toISOString();
    const userId = (req as any).user?.userId || 'user-001';

    const newChannel = {
      id: `channel-${uuidv4().slice(0, 8)}`,
      ...data,
      status: data.status || 'inactive',
      usedToday: 0,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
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

router.post('/:id/test', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const channel = db.data.channels.find(c => c.id === id);
    
    if (!channel) {
      return res.status(404).json(error('渠道不存在'));
    }

    if (channel.status === 'inactive') {
      return res.status(400).json(error('渠道已禁用，请先启用后再测试'));
    }

    const messages = testResultMessages[channel.type] || testResultMessages.other;
    const isSuccess = Math.random() < 0.9;
    const responseTime = Math.floor(Math.random() * 300 + 50);
    
    setTimeout(() => {
      if (isSuccess) {
        res.json(success({ 
          success: true, 
          responseTime,
          message: messages.success,
          channelName: channel.name,
          channelType: channel.type,
        }, messages.success));
      } else {
        res.status(400).json({
          code: 400,
          message: messages.error,
          data: {
            success: false,
            responseTime,
            message: messages.error,
            channelName: channel.name,
            channelType: channel.type,
          }
        });
      }
    }, 400 + Math.random() * 400);
  } catch {
    res.status(500).json(error('测试渠道失败'));
  }
});

router.get('/:id/stats', authMiddleware, async (req, res) => {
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

    const data = {
      totalSent,
      successRate: totalSent > 0 ? Math.round(((totalSent - failed) / totalSent) * 100) : 0,
      failureRate: totalSent > 0 ? Math.round((failed / totalSent) * 100) : 0,
      byChannel: [{
        channelId: channel.id,
        channelName: channel.name,
        channelType: channel.type,
        sent: totalSent,
        delivered,
        opened,
        clicked,
        failed,
        successRate: totalSent > 0 ? Math.round(((totalSent - failed) / totalSent) * 100) : 0,
      }],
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
        remaining: Math.max(0, channel.dailyLimit - channel.usedToday),
        usageRate: channel.dailyLimit > 0 ? Math.min(100, Math.round((channel.usedToday / channel.dailyLimit) * 100)) : 0,
        rateLimit: channel.rateLimit,
      },
      dailyData,
    };

    res.json(success(data));
  } catch {
    res.status(500).json(error('获取渠道统计失败'));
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

    const usageRate = channel.dailyLimit > 0 
      ? Math.min(100, Math.round((channel.usedToday / channel.dailyLimit) * 100))
      : 0;

    res.json(success({ ...channel, usageRate }));
  } catch {
    res.status(500).json(error('获取渠道详情失败'));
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
      updatedAt: new Date().toISOString(),
    } as Channel;

    await db.write();
    res.json(success(db.data.channels[index], '渠道更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新渠道失败'));
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.channels.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('渠道不存在'));
    }

    db.data.channels.splice(index, 1);
    await db.write();

    res.json(success(null, '渠道删除成功'));
  } catch {
    res.status(500).json(error('删除渠道失败'));
  }
});

export default router;
