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

    const data = {
      pending: queues.reduce((sum, q) => sum + q.pending, 0),
      processing: queues.reduce((sum, q) => sum + q.processing, 0),
      failed: queues.reduce((sum, q) => sum + q.failed, 0),
      completed: queues.reduce((sum, q) => sum + q.completed, 0),
    };

    res.json(success(data));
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
    const list = logs.slice((page - 1) * pageSize, page * pageSize).map(l => {
      const campaign = db.data.campaigns.find(c => c.id === l.campaignId);
      const template = db.data.templates.find(t => t.id === l.templateId);
      const channel = db.data.channels.find(c => c.type === l.channelType);
      return {
        id: l.id,
        campaignId: l.campaignId,
        campaignName: campaign?.name || '未知活动',
        channelId: channel?.id,
        channelType: l.channelType,
        channelName: channel?.name || `${l.channelType} 渠道`,
        templateId: l.templateId,
        templateName: template?.name || '未知模板',
        userId: l.userId,
        recipient: l.phone || l.email,
        phone: l.phone,
        email: l.email,
        status: l.status,
        retryCount: l.retryCount || 0,
        failedReason: l.errorMessage || l.failedReason,
        sentAt: l.sentAt,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt || l.createdAt,
      };
    });

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取发送日志失败'));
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
    if (db.data.sendRecords[index].status !== 'failed') {
      return res.status(400).json(error(`只有失败记录才能重试 (当前状态: ${db.data.sendRecords[index].status})`));
    }

    const now = new Date().toISOString();
    const record = db.data.sendRecords[index] as any;
    record.retryCount = (record.retryCount || 0) + 1;
    record.updatedAt = now;
    record.sentAt = now;

    const successRate = 0.9;
    const isSuccess = Math.random() < successRate;
    if (isSuccess) {
      record.status = 'sent';
      record.errorMessage = undefined;
      record.failedReason = undefined;
    } else {
      record.status = 'failed';
      const reasons = ['网络超时', '用户拒收', '渠道限流', '内容违规', '号码无效', '账户余额不足'];
      const reason = reasons[Math.floor(Math.random() * reasons.length)];
      record.errorMessage = reason;
      record.failedReason = reason;
    }

    await db.write();
    const campaign = db.data.campaigns.find(c => c.id === record.campaignId);
    const channel = db.data.channels.find(c => c.type === record.channelType);

    res.json(success({
      id: record.id,
      status: record.status,
      retryCount: record.retryCount,
      sentAt: record.sentAt,
      updatedAt: record.updatedAt,
      campaignName: campaign?.name,
      channelName: channel?.name,
      failedReason: record.errorMessage,
    }, isSuccess ? '重试发送成功' : '重试后仍然失败'));
  } catch (e) {
    console.error('[MONITOR RETRY ERROR]', e);
    res.status(500).json(error('重试失败: ' + (e instanceof Error ? e.message : String(e))));
  }
});

router.post('/logs/batch-retry', authMiddleware, async (req, res) => {
  try {
    const { ids } = req.body as { ids: string[] };

    if (!ids || ids.length === 0) {
      return res.status(400).json(error('请选择要重试的记录'));
    }

    await db.read();
    let successCount = 0;
    let failedCount = 0;
    const now = new Date().toISOString();
    const successRate = 0.9;

    for (const id of ids) {
      const index = db.data.sendRecords.findIndex(s => s.id === id);
      if (index === -1) { failedCount += 1; continue; }
      const record = db.data.sendRecords[index] as any;
      if (record.status !== 'failed') { failedCount += 1; continue; }
      record.retryCount = (record.retryCount || 0) + 1;
      record.updatedAt = now;
      record.sentAt = now;
      if (Math.random() < successRate) {
        record.status = 'sent';
        record.errorMessage = undefined;
        record.failedReason = undefined;
        successCount += 1;
      } else {
        record.status = 'failed';
        const reasons = ['网络超时', '用户拒收', '渠道限流', '内容违规', '号码无效'];
        const reason = reasons[Math.floor(Math.random() * reasons.length)];
        record.errorMessage = reason;
        record.failedReason = reason;
        failedCount += 1;
      }
    }

    await db.write();
    res.json(success({
      success: successCount,
      failed: failedCount,
      totalProcessed: ids.length,
    }, `处理完成: 成功 ${successCount} 条，失败 ${failedCount} 条`));
  } catch (e) {
    console.error('[MONITOR BATCH-RETRY ERROR]', e);
    res.status(500).json(error('批量重试失败: ' + (e instanceof Error ? e.message : String(e))));
  }
});

router.get('/metrics', authMiddleware, async (_req, res) => {
  try {
    const now = new Date();
    const history = Array.from({ length: 20 }, (_, i) => {
      const time = new Date(now.getTime() - (19 - i) * 60000);
      return {
        time: time.toISOString(),
        cpu: Math.floor(Math.random() * 30 + 40),
        memory: Math.floor(Math.random() * 20 + 60),
        network: Math.floor(Math.random() * 50 + 20),
      };
    });

    const latest = history[history.length - 1];
    const data = {
      cpu: latest.cpu,
      memory: latest.memory,
      disk: 45,
      network: latest.network,
      history,
    };

    res.json(success(data));
  } catch {
    res.status(500).json(error('获取系统指标失败'));
  }
});

router.get('/services', authMiddleware, async (_req, res) => {
  try {
    const services = [
      {
        id: 'svc-api',
        name: 'API服务',
        version: 'v1.2.3',
        status: 'healthy' as const,
        cpu: 45,
        memory: 62,
        responseTime: 120,
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'svc-sender',
        name: '消息发送服务',
        version: 'v1.2.0',
        status: 'healthy' as const,
        cpu: 58,
        memory: 71,
        responseTime: 85,
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'svc-scheduler',
        name: '定时任务服务',
        version: 'v1.1.5',
        status: 'warning' as const,
        cpu: 78,
        memory: 82,
        responseTime: 320,
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'svc-analytics',
        name: '数据分析服务',
        version: 'v1.0.8',
        status: 'healthy' as const,
        cpu: 35,
        memory: 48,
        responseTime: 210,
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'svc-notify',
        name: '通知服务',
        version: 'v1.1.0',
        status: 'critical' as const,
        cpu: 0,
        memory: 0,
        responseTime: 9999,
        lastHeartbeat: new Date(Date.now() - 300000).toISOString(),
      },
    ];

    res.json(success(services));
  } catch {
    res.status(500).json(error('获取服务状态失败'));
  }
});

router.get('/alerts', authMiddleware, async (_req, res) => {
  try {
    const alerts = [
      {
        id: 'alert-001',
        title: 'CPU使用率过高',
        message: '定时任务服务CPU使用率达到78%，超过阈值75%',
        severity: 'warning' as const,
        status: 'active' as const,
        serviceName: '定时任务服务',
        createdAt: new Date(Date.now() - 600000).toISOString(),
      },
      {
        id: 'alert-002',
        title: '服务心跳超时',
        message: '通知服务超过5分钟未上报心跳，请检查服务状态',
        severity: 'critical' as const,
        status: 'active' as const,
        serviceName: '通知服务',
        createdAt: new Date(Date.now() - 300000).toISOString(),
      },
      {
        id: 'alert-003',
        title: '发送失败率上升',
        message: '短信渠道发送失败率达到5.2%，超过阈值5%',
        severity: 'warning' as const,
        status: 'acknowledged' as const,
        serviceName: '消息发送服务',
        createdAt: new Date(Date.now() - 1800000).toISOString(),
      },
      {
        id: 'alert-004',
        title: '队列积压告警',
        message: '邮件发送队列积压超过5000条消息',
        severity: 'info' as const,
        status: 'resolved' as const,
        serviceName: '消息发送服务',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
    ];

    res.json(success(alerts));
  } catch {
    res.status(500).json(error('获取告警列表失败'));
  }
});

export default router;
