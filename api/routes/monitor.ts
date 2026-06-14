import { Router } from 'express';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.get('/sending', authMiddleware, async (_req, res) => {
  try {
    await db.read();

    const totalSent = db.data.sendRecords.length;
    const todaySent = db.data.sendRecords.filter(s => 
      new Date(s.createdAt).toDateString() === new Date().toDateString()
    ).length;
    const pending = db.data.sendRecords.filter(s => s.status === 'pending').length;
    const failed = db.data.sendRecords.filter(s => s.status === 'failed').length;
    const delivered = db.data.sendRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length;
    const opened = db.data.sendRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length;
    const clicked = db.data.sendRecords.filter(s => s.status === 'clicked').length;

    const hourlyData = Array.from({ length: 24 }, (_, i) => {
      const hour = (new Date().getHours() - 23 + i + 24) % 24;
      return {
        hour: `${hour.toString().padStart(2, '0')}:00`,
        sent: Math.floor(Math.random() * 8000 + 2000),
        success: Math.floor(Math.random() * 7500 + 1800),
        failed: Math.floor(Math.random() * 150 + 20),
        queue: Math.floor(Math.random() * 3000 + 500),
      };
    });

    const channelStats = db.data.channels.map(c => {
      const channelRecords = db.data.sendRecords.filter(s => s.channelType === c.type);
      return {
        channelId: c.id,
        channelName: c.name,
        channelType: c.type,
        status: c.status,
        sent: channelRecords.length,
        success: channelRecords.filter(s => s.status !== 'failed').length,
        failed: channelRecords.filter(s => s.status === 'failed').length,
        successRate: channelRecords.length > 0 
          ? Math.round(((channelRecords.length - channelRecords.filter(s => s.status === 'failed').length) / channelRecords.length) * 100) 
          : 0,
        dailyLimit: c.dailyLimit,
        usedToday: c.usedToday,
      };
    });

    const queueDepth = Math.floor(Math.random() * 8000 + 2000);
    const throughput = Math.floor(Math.random() * 3000 + 1000);

    res.json(success({
      overview: {
        totalSent,
        todaySent,
        pending,
        failed,
        delivered,
        opened,
        clicked,
        successRate: totalSent > 0 ? Math.round(((totalSent - failed) / totalSent) * 100) : 0,
        deliveryRate: totalSent > 0 ? Math.round((delivered / totalSent) * 100) : 0,
        openRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
        clickRate: opened > 0 ? Math.round((clicked / opened) * 100) : 0,
      },
      hourlyData,
      channelStats,
      queue: {
        depth: queueDepth,
        throughput,
        consumers: 8,
        avgWaitTime: Math.floor(Math.random() * 5000 + 1000),
      },
      system: {
        cpuUsage: Math.floor(Math.random() * 30 + 40),
        memoryUsage: Math.floor(Math.random() * 20 + 60),
        diskUsage: 45,
        uptime: 86400 * 15,
      },
    }));
  } catch {
    res.status(500).json(error('获取发送监控数据失败'));
  }
});

router.get('/queue', authMiddleware, async (_req, res) => {
  try {
    const queues = [
      {
        name: 'email-send',
        displayName: '邮件发送队列',
        pending: Math.floor(Math.random() * 5000 + 1000),
        processing: Math.floor(Math.random() * 100 + 50),
        completed: Math.floor(Math.random() * 100000 + 50000),
        failed: Math.floor(Math.random() * 500 + 100),
        consumers: 4,
        avgProcessTime: Math.floor(Math.random() * 200 + 100),
      },
      {
        name: 'sms-send',
        displayName: '短信发送队列',
        pending: Math.floor(Math.random() * 10000 + 5000),
        processing: Math.floor(Math.random() * 200 + 100),
        completed: Math.floor(Math.random() * 500000 + 200000),
        failed: Math.floor(Math.random() * 1000 + 200),
        consumers: 8,
        avgProcessTime: Math.floor(Math.random() * 100 + 50),
      },
      {
        name: 'push-send',
        displayName: '推送发送队列',
        pending: Math.floor(Math.random() * 20000 + 10000),
        processing: Math.floor(Math.random() * 300 + 150),
        completed: Math.floor(Math.random() * 1000000 + 500000),
        failed: Math.floor(Math.random() * 2000 + 500),
        consumers: 16,
        avgProcessTime: Math.floor(Math.random() * 150 + 80),
      },
      {
        name: 'wechat-send',
        displayName: '微信发送队列',
        pending: Math.floor(Math.random() * 3000 + 1000),
        processing: Math.floor(Math.random() * 50 + 20),
        completed: Math.floor(Math.random() * 50000 + 20000),
        failed: Math.floor(Math.random() * 300 + 50),
        consumers: 4,
        avgProcessTime: Math.floor(Math.random() * 300 + 150),
      },
      {
        name: 'audience-calculate',
        displayName: '分群计算队列',
        pending: Math.floor(Math.random() * 10 + 5),
        processing: Math.floor(Math.random() * 3 + 1),
        completed: Math.floor(Math.random() * 1000 + 500),
        failed: Math.floor(Math.random() * 20 + 5),
        consumers: 2,
        avgProcessTime: Math.floor(Math.random() * 10000 + 5000),
      },
    ];

    res.json(success({
      queues,
      totalPending: queues.reduce((sum, q) => sum + q.pending, 0),
      totalProcessing: queues.reduce((sum, q) => sum + q.processing, 0),
    }));
  } catch {
    res.status(500).json(error('获取队列状态失败'));
  }
});

router.get('/logs', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const channelType = req.query.channelType as string;
    const status = req.query.status as string;
    const campaignId = req.query.campaignId as string;

    await db.read();
    let logs = [...db.data.sendRecords].sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (channelType) {
      logs = logs.filter(l => l.channelType === channelType);
    }
    if (status) {
      logs = logs.filter(l => l.status === status);
    }
    if (campaignId) {
      logs = logs.filter(l => l.campaignId === campaignId);
    }

    const total = logs.length;
    const list = logs.slice((page - 1) * pageSize, page * pageSize).map(l => ({
      ...l,
      campaign: db.data.campaigns.find(c => c.id === l.campaignId),
      template: db.data.templates.find(t => t.id === l.templateId),
      channel: db.data.channels.find(c => c.type === l.channelType),
    }));

    const failedCount = db.data.sendRecords.filter(s => s.status === 'failed').length;
    const retryCount = db.data.sendRecords.filter(s => s.retryCount > 0).length;

    res.json(success({
      list,
      total,
      page,
      pageSize,
      stats: {
        failedCount,
        retryCount,
        manualProcessed: 0,
      },
    }));
  } catch {
    res.status(500).json(error('获取失败日志失败'));
  }
});

router.post('/logs/:id/retry', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.sendRecords.findIndex(s => s.id === id);

    if (index === -1) {
      return res.status(404).json(error('记录不存在'));
    }

    db.data.sendRecords[index].status = 'pending';
    db.data.sendRecords[index].retryCount += 1;
    db.data.sendRecords[index].errorMessage = undefined;

    setTimeout(() => {
      db.read().then(() => {
        const idx = db.data.sendRecords.findIndex(s => s.id === id);
        if (idx !== -1) {
          db.data.sendRecords[idx].status = 'sent';
          db.data.sendRecords[idx].sentAt = new Date().toISOString();
          db.write();
        }
      });
    }, 1000);

    await db.write();
    res.json(success(null, '已加入重试队列'));
  } catch {
    res.status(500).json(error('重试失败'));
  }
});

router.post('/logs/batch-retry', authMiddleware, async (req, res) => {
  try {
    const { ids } = req.body as { ids: string[] };

    if (!ids || ids.length === 0) {
      return res.status(400).json(error('请选择要重试的记录'));
    }

    await db.read();
    ids.forEach(id => {
      const index = db.data.sendRecords.findIndex(s => s.id === id);
      if (index !== -1) {
        db.data.sendRecords[index].status = 'pending';
        db.data.sendRecords[index].retryCount += 1;
        db.data.sendRecords[index].errorMessage = undefined;
      }
    });

    await db.write();
    res.json(success({ count: ids.length }, `已将 ${ids.length} 条记录加入重试队列`));
  } catch {
    res.status(500).json(error('批量重试失败'));
  }
});

export default router;
