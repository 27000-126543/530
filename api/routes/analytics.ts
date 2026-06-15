import { Router } from 'express';
import { db } from '../db/index.js';
import { success, error } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.get('/overview', authMiddleware, async (_req, res) => {
  try {
    await db.read();
    
    const totalCampaigns = db.data.campaigns.length;
    const runningCampaigns = db.data.campaigns.filter(c => c.status === 'running').length;
    const totalSent = db.data.sendRecords.length;
    const todaySent = db.data.sendRecords.filter(s => 
      new Date(s.createdAt).toDateString() === new Date().toDateString()
    ).length;
    
    const delivered = db.data.sendRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length;
    const opened = db.data.sendRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length;
    const clicked = db.data.sendRecords.filter(s => s.status === 'clicked').length;

    const totalAudience = db.data.audiences.reduce((sum, a) => sum + (a.actualCount || a.estimatedCount), 0);

    res.json(success({
      totalCampaigns,
      runningCampaigns,
      totalSent,
      todaySent,
      totalUsers: totalAudience,
      openRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
      clickRate: opened > 0 ? Math.round((clicked / opened) * 100) : 0,
      conversionRate: totalSent > 0 ? Math.round((clicked / totalSent) * 100) : 0,
    }));
  } catch {
    res.status(500).json(error('获取概览数据失败'));
  }
});

const handleFunnel = async (req: any, res: any) => {
  try {
    const params = req.method === 'GET' ? req.query : req.body;
    const { events } = params as { events: string[] };
    
    await db.read();
    
    const totalSent = db.data.sendRecords.length;
    const delivered = db.data.sendRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length;
    const opened = db.data.sendRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length;
    const clicked = db.data.sendRecords.filter(s => s.status === 'clicked').length;
    const converted = Math.floor(clicked * 0.35);

    const funnelData = [
      { name: '消息发送', value: totalSent, rate: 100 },
      { name: '成功送达', value: delivered, rate: totalSent > 0 ? Math.round((delivered / totalSent) * 100) : 0 },
      { name: '用户打开', value: opened, rate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0 },
      { name: '点击链接', value: clicked, rate: opened > 0 ? Math.round((clicked / opened) * 100) : 0 },
      { name: '完成转化', value: converted, rate: clicked > 0 ? Math.round((converted / clicked) * 100) : 0 },
    ];

    res.json(success(funnelData));
  } catch {
    res.status(500).json(error('漏斗分析失败'));
  }
};

router.get('/funnel', authMiddleware, handleFunnel);
router.post('/funnel', authMiddleware, handleFunnel);

const handleAttribution = async (req: any, res: any) => {
  try {
    const params = req.method === 'GET' ? req.query : req.body;
    const { model = 'last_touch' } = params as { model: string };
    
    await db.read();

    const attributionData = [
      { channel: '邮件', contribution: model === 'first_touch' ? 35 : 25, value: 1250000 },
      { channel: '短信', contribution: model === 'first_touch' ? 20 : 30, value: 1500000 },
      { channel: 'App推送', contribution: model === 'first_touch' ? 25 : 28, value: 1400000 },
      { channel: '微信公众号', contribution: model === 'first_touch' ? 15 : 12, value: 600000 },
      { channel: '钉钉通知', contribution: model === 'first_touch' ? 5 : 5, value: 250000 },
    ];

    res.json(success(attributionData));
  } catch {
    res.status(500).json(error('渠道归因分析失败'));
  }
};

router.get('/attribution', authMiddleware, handleAttribution);
router.post('/attribution', authMiddleware, handleAttribution);

router.get('/realtime', authMiddleware, async (_req, res) => {
  try {
    const now = new Date();
    const data = Array.from({ length: 24 }, (_, i) => {
      const hour = (now.getHours() - 23 + i + 24) % 24;
      return {
        time: `${hour.toString().padStart(2, '0')}:00`,
        sent: Math.floor(Math.random() * 5000 + 1000),
        success: Math.floor(Math.random() * 4500 + 900),
        failed: Math.floor(Math.random() * 200 + 50),
      };
    });

    const latestHour = data[data.length - 1];
    const queueDepth = Math.floor(Math.random() * 5000 + 1000);
    const throughput = Math.floor(Math.random() * 2000 + 500);

    res.json(success({
      timeline: data,
      current: {
        sent: latestHour.sent,
        success: latestHour.success,
        failed: latestHour.failed,
        successRate: Math.round((latestHour.success / latestHour.sent) * 100),
      },
      queueDepth,
      throughput,
      timestamp: now.toISOString(),
    }));
  } catch {
    res.status(500).json(error('获取实时数据失败'));
  }
});

router.post('/query', authMiddleware, async (req, res) => {
  try {
    const { dimensions = [], metrics = [], filters = {} } = req.body;
    
    const mockData = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (29 - i));
      return {
        date: date.toISOString().split('T')[0],
        sent: Math.floor(Math.random() * 10000 + 5000),
        delivered: Math.floor(Math.random() * 9000 + 4500),
        opened: Math.floor(Math.random() * 4500 + 2000),
        clicked: Math.floor(Math.random() * 1500 + 500),
        channel: ['email', 'sms', 'push', 'wechat', 'dingtalk', 'webhook', 'other'][i % 7],
      };
    });

    res.json(success({
      dimensions,
      metrics,
      filters,
      data: mockData,
      total: mockData.length,
    }));
  } catch {
    res.status(500).json(error('自定义查询失败'));
  }
});

export default router;
