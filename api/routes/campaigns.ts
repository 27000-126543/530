/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { Campaign, CampaignStatus, SendRecord } from '../../shared/types.js';

const router = Router();

const createCampaignSchema = z.object({
  name: z.string().min(1, '活动名称不能为空'),
  description: z.string().optional(),
  type: z.enum(['scheduled', 'triggered', 'recurring']),
  organizationId: z.string().min(1, '组织不能为空'),
  projectId: z.string().min(1, '项目不能为空'),
  audienceId: z.string().optional(),
  startTime: z.string().min(1, '开始时间不能为空'),
  endTime: z.string().min(1, '结束时间不能为空'),
  flowConfig: z.array(z.any()).default([]),
  abTestConfig: z.any().optional(),
  channels: z.array(z.any()).default([]),
});

const updateCampaignSchema = createCampaignSchema.partial();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;
    const keyword = req.query.keyword as string;
    const channel = req.query.channel as string;

    await db.read();
    let campaigns = [...db.data.campaigns];

    if (status) {
      campaigns = campaigns.filter(c => c.status === status);
    }
    if (keyword) {
      campaigns = campaigns.filter(c => c.name.includes(keyword) || c.description?.includes(keyword));
    }

    const total = campaigns.length;
    const list = campaigns.slice((page - 1) * pageSize, page * pageSize).map(c => ({
      ...c,
      creator: db.data.users.find(u => u.id === c.createdBy),
      audience: db.data.audiences.find(a => a.id === c.audienceId),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取活动列表失败'));
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const data = createCampaignSchema.parse(req.body);
    const now = new Date().toISOString();

    const newCampaign = {
      id: `camp-${uuidv4().slice(0, 8)}`,
      ...data,
      status: 'draft',
      createdBy: (req as any).user!.userId,
      createdAt: now,
      updatedAt: now,
    } as Campaign;

    await db.read();
    db.data.campaigns.unshift(newCampaign);
    await db.write();

    res.json(success(newCampaign, '活动创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建活动失败'));
  }
});

router.post('/:id/start', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    const campaign = db.data.campaigns[index];
    if (!['approved', 'paused', 'draft', 'stopped', 'pending'].includes(campaign.status)) {
      return res.status(400).json(error('活动状态不允许启动，请先保存或审批'));
    }

    const failedReasons = ['网络超时', '用户拒收', '内容违规', '号码无效'];
    const now = new Date().toISOString();

    const usedChannelTypes = new Set<string>();
    function extractChannels(nodes: any[]): void {
      for (const node of nodes) {
        if (node.type === 'send' && node.config?.channelType) {
          usedChannelTypes.add(node.config.channelType);
        }
        if (node.children && node.children.length > 0) {
          extractChannels(node.children);
        }
      }
    }
    if (campaign.channels && campaign.channels.length > 0) {
      campaign.channels.forEach(ch => {
        const channel = db.data.channels.find(c => c.id === ch.channelId);
        if (channel) usedChannelTypes.add(channel.type);
      });
    } else if (campaign.flowConfig && campaign.flowConfig.length > 0) {
      extractChannels(campaign.flowConfig);
    }
    if (usedChannelTypes.size === 0) {
      usedChannelTypes.add('email');
      usedChannelTypes.add('sms');
    }

    const targetChannels = db.data.channels.filter(c => usedChannelTypes.has(c.type));

    let targetUserCount: number;
    if (campaign.audienceId) {
      const audience = db.data.audiences.find(a => a.id === campaign.audienceId);
      if (audience) {
        targetUserCount = Math.min(Math.max(Math.floor((audience.actualCount || audience.estimatedCount) / 1000), 20), 100);
      } else {
        targetUserCount = Math.floor(Math.random() * 151) + 50;
      }
    } else {
      targetUserCount = Math.floor(Math.random() * 151) + 50;
    }

    const surnames = ['张', '李', '王', '赵', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '马', '胡', '朱', '林', '何', '高', '郭', '马'];
    const givenNames = ['伟', '芳', '娜', '敏', '静', '强', '磊', '军', '洋', '勇', '艳', '杰', '娟', '涛', '明', '超', '秀英', '霞', '平', '刚'];

    function pickStatus(): 'sent' | 'delivered' | 'failed' | 'pending' {
      const r = Math.random();
      if (r < 0.02) return 'pending';
      if (r < 0.07) return 'failed';
      if (r < 0.15) return 'delivered';
      return 'sent';
    }

    function randomPhone(): string {
      const prefix = ['138', '139', '150', '151', '152', '158', '159', '182', '187', '188', '136', '137', '153', '173', '180'];
      return prefix[Math.floor(Math.random() * prefix.length)] + 
        String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
    }

    function randomEmail(): string {
      const domains = ['qq.com', '163.com', 'gmail.com', 'outlook.com', 'sina.com', 'sohu.com', '126.com', 'hotmail.com'];
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      let user = '';
      for (let i = 0; i < 8; i++) {
        user += chars[Math.floor(Math.random() * chars.length)];
      }
      return `${user}@${domains[Math.floor(Math.random() * domains.length)]}`;
    }

    for (let i = 0; i < targetUserCount; i++) {
      const userId = `user-${Math.floor(Math.random() * 900000 + 100000)}`;
      const userName = surnames[Math.floor(Math.random() * surnames.length)] + 
        givenNames[Math.floor(Math.random() * givenNames.length)] + 
        (Math.random() > 0.5 ? givenNames[Math.floor(Math.random() * givenNames.length)] : '');

      for (const channel of targetChannels) {
        const status = pickStatus();
        const contentSummary = `${userName}，${campaign.name} - ${(campaign.description || '专属活动邀请').slice(0, 30)}`;
        const sentAt = status !== 'pending' ? now : undefined;
        const deliveredAt = status === 'delivered' ? now : undefined;
        const failedReason = status === 'failed' ? failedReasons[Math.floor(Math.random() * failedReasons.length)] : undefined;

        const record: SendRecord = {
          id: `sr-${uuidv4()}`,
          campaignId: id,
          channelId: channel.id,
          channelType: channel.type,
          audienceId: campaign.audienceId,
          userId,
          phone: (channel.type === 'sms' || channel.type === 'wechat' || channel.type === 'dingtalk' || channel.type === 'other') ? randomPhone() : undefined,
          email: channel.type === 'email' ? randomEmail() : undefined,
          templateId: campaign.channels?.find(ch => ch.channelId === channel.id)?.templateId || 
            db.data.templates.find(t => t.channelType === channel.type)?.id || 'tpl-001',
          content: contentSummary,
          status,
          retryCount: 0,
          scheduledAt: now,
          sentAt,
          deliveredAt,
          failedReason,
          errorMessage: failedReason,
          createdAt: now,
          updatedAt: now,
        };
        db.data.sendRecords.push(record);
      }
    }

    db.data.campaigns[index].status = 'running';
    db.data.campaigns[index].updatedAt = now;
    await db.write();

    res.json(success(db.data.campaigns[index], '活动启动成功'));
  } catch {
    res.status(500).json(error('启动活动失败'));
  }
});

router.post('/:id/pause', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    const campaign = db.data.campaigns[index];
    if (campaign.status !== 'running') {
      return res.status(400).json(error('只有运行中的活动才能暂停'));
    }

    db.data.campaigns[index].status = 'paused' as CampaignStatus;
    db.data.campaigns[index].updatedAt = new Date().toISOString();
    await db.write();

    res.json(success(db.data.campaigns[index], '活动暂停成功'));
  } catch {
    res.status(500).json(error('暂停活动失败'));
  }
});

router.post('/:id/stop', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    db.data.campaigns[index].status = 'stopped' as CampaignStatus;
    db.data.campaigns[index].updatedAt = new Date().toISOString();
    await db.write();

    res.json(success(db.data.campaigns[index], '活动已停止'));
  } catch {
    res.status(500).json(error('停止活动失败'));
  }
});

router.post('/:id/rollback', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    db.data.campaigns[index].status = 'draft';
    db.data.campaigns[index].updatedAt = new Date().toISOString();
    await db.write();

    res.json(success(db.data.campaigns[index], '活动已回滚为草稿'));
  } catch {
    res.status(500).json(error('回滚活动失败'));
  }
});

router.get('/:id/stats', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const sendRecords = db.data.sendRecords.filter(s => s.campaignId === id);
    
    const totalSent = sendRecords.length;
    const delivered = sendRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length;
    const opened = sendRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length;
    const clicked = sendRecords.filter(s => s.status === 'clicked').length;
    const failed = sendRecords.filter(s => s.status === 'failed').length;

    const channelStats = db.data.channels.map(channel => {
      const channelRecords = sendRecords.filter(s => s.channelType === channel.type);
      return {
        channelId: channel.id,
        channelName: channel.name,
        channelType: channel.type,
        sent: channelRecords.length,
        delivered: channelRecords.filter(s => ['delivered', 'opened', 'clicked'].includes(s.status)).length,
        opened: channelRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length,
        clicked: channelRecords.filter(s => s.status === 'clicked').length,
      };
    }).filter(c => c.sent > 0);

    const hourlyData = Array.from({ length: 24 }, (_, i) => {
      const hourRecords = sendRecords.filter(s => {
        const hour = new Date(s.sentAt || s.createdAt).getHours();
        return hour === i;
      });
      return {
        hour: `${i.toString().padStart(2, '0')}:00`,
        sent: hourRecords.length,
        opened: hourRecords.filter(s => ['opened', 'clicked'].includes(s.status)).length,
      };
    });

    res.json(success({
      overview: {
        totalSent,
        delivered,
        opened,
        clicked,
        failed,
        deliveryRate: totalSent > 0 ? Math.round((delivered / totalSent) * 100) : 0,
        openRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
        clickRate: opened > 0 ? Math.round((clicked / opened) * 100) : 0,
        conversionRate: totalSent > 0 ? Math.round((clicked / totalSent) * 100) : 0,
      },
      channelStats,
      hourlyData,
    }));
  } catch {
    res.status(500).json(error('获取活动统计失败'));
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.read();
    const campaign = db.data.campaigns.find(c => c.id === id);
    
    if (!campaign) {
      return res.status(404).json(error('活动不存在'));
    }

    const campaignWithRelations = {
      ...campaign,
      creator: db.data.users.find(u => u.id === campaign.createdBy),
      audience: db.data.audiences.find(a => a.id === campaign.audienceId),
    };

    res.json(success(campaignWithRelations));
  } catch {
    res.status(500).json(error('获取活动详情失败'));
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = updateCampaignSchema.parse(req.body);

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    db.data.campaigns[index] = {
      ...db.data.campaigns[index],
      ...data,
      updatedAt: new Date().toISOString(),
    };

    await db.write();
    res.json(success(db.data.campaigns[index], '活动更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新活动失败'));
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.campaigns.findIndex(c => c.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('活动不存在'));
    }

    const campaign = db.data.campaigns[index];
    if (campaign.status === 'running') {
      return res.status(400).json(error('运行中的活动不能删除'));
    }

    db.data.campaigns.splice(index, 1);
    await db.write();

    res.json(success(null, '活动删除成功'));
  } catch {
    res.status(500).json(error('删除活动失败'));
  }
});

export default router;
