/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.get('/pending', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const type = req.query.type as string;

    await db.read();
    let approvals = db.data.approvals.filter(a => a.status === 'pending');

    if (type) {
      approvals = approvals.filter(a => a.type === type);
    }

    const total = approvals.length;
    const list = approvals.slice((page - 1) * pageSize, page * pageSize).map(a => ({
      ...a,
      applicant: db.data.users.find(u => u.id === a.applicantId),
      currentNode: a.nodes?.find(n => n.id === a.currentNodeId),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取待审批列表失败'));
  }
});

router.get('/initiated', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;

    await db.read();
    const approvals = db.data.approvals
      .filter(a => a.applicantId === (req as any).user?.userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = approvals.length;
    const list = approvals.slice((page - 1) * pageSize, page * pageSize).map(a => ({
      ...a,
      applicant: db.data.users.find(u => u.id === a.applicantId),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取我发起的审批失败'));
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const approval = db.data.approvals.find(a => a.id === id);

    if (!approval) {
      return res.status(404).json(error('审批不存在'));
    }

    const approvalWithDetails = {
      ...approval,
      applicant: db.data.users.find(u => u.id === approval.applicantId),
      nodes: approval.nodes?.map(n => ({
        ...n,
        approver: n.approverId ? db.data.users.find(u => u.id === n.approverId) : undefined,
      })),
    };

    res.json(success(approvalWithDetails));
  } catch {
    res.status(500).json(error('获取审批详情失败'));
  }
});

const approveSchema = z.object({
  comment: z.string().optional(),
});

router.post('/:id/approve', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { comment } = approveSchema.parse(req.body);

    await db.read();
    const approvalIndex = db.data.approvals.findIndex(a => a.id === id);

    if (approvalIndex === -1) {
      return res.status(404).json(error('审批不存在'));
    }

    const approval = db.data.approvals[approvalIndex];
    if (approval.status !== 'pending') {
      return res.status(400).json(error('该审批已处理'));
    }

    const currentNodeIndex = approval.nodes?.findIndex(n => n.id === approval.currentNodeId) ?? -1;
    if (currentNodeIndex === -1) {
      return res.status(400).json(error('审批节点不存在'));
    }

    const now = new Date().toISOString();
    approval.nodes![currentNodeIndex] = {
      ...approval.nodes![currentNodeIndex],
      approverId: (req as any).user!.userId,
      status: 'approved',
      comment,
      approvedAt: now,
    };

    const nextNodeIndex = currentNodeIndex + 1;
    if (nextNodeIndex < (approval.nodes?.length ?? 0)) {
      approval.currentNodeId = approval.nodes![nextNodeIndex].id;
    } else {
      approval.status = 'approved';
      
      if (approval.type === 'campaign') {
        const campaignIndex = db.data.campaigns.findIndex(c => c.id === approval.businessId);
        if (campaignIndex !== -1) {
          db.data.campaigns[campaignIndex].status = 'approved';
          db.data.campaigns[campaignIndex].updatedAt = now;
        }
      } else if (approval.type === 'template') {
        const templateIndex = db.data.templates.findIndex(t => t.id === approval.businessId);
        if (templateIndex !== -1) {
          db.data.templates[templateIndex].status = 'approved';
          db.data.templates[templateIndex].updatedAt = now;
        }
      }
    }

    await db.write();
    res.json(success(approval, '审批通过'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('审批失败'));
  }
});

const rejectSchema = z.object({
  comment: z.string().min(1, '驳回原因不能为空'),
});

router.post('/:id/reject', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { comment } = rejectSchema.parse(req.body);

    await db.read();
    const approvalIndex = db.data.approvals.findIndex(a => a.id === id);

    if (approvalIndex === -1) {
      return res.status(404).json(error('审批不存在'));
    }

    const approval = db.data.approvals[approvalIndex];
    if (approval.status !== 'pending') {
      return res.status(400).json(error('该审批已处理'));
    }

    const currentNodeIndex = approval.nodes?.findIndex(n => n.id === approval.currentNodeId) ?? -1;
    if (currentNodeIndex === -1) {
      return res.status(400).json(error('审批节点不存在'));
    }

    const now = new Date().toISOString();
    approval.status = 'rejected';
    approval.nodes![currentNodeIndex] = {
      ...approval.nodes![currentNodeIndex],
      approverId: (req as any).user!.userId,
      status: 'rejected',
      comment,
      approvedAt: now,
    };

    if (approval.type === 'template') {
      const templateIndex = db.data.templates.findIndex(t => t.id === approval.businessId);
      if (templateIndex !== -1) {
        db.data.templates[templateIndex].status = 'rejected';
        db.data.templates[templateIndex].updatedAt = now;
      }
    }

    await db.write();
    res.json(success(approval, '已驳回'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('驳回失败'));
  }
});

const addSignSchema = z.object({
  userId: z.string().min(1, '请选择加签人员'),
  comment: z.string().optional(),
});

router.post('/:id/addsign', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, comment } = addSignSchema.parse(req.body);

    await db.read();
    const approvalIndex = db.data.approvals.findIndex(a => a.id === id);

    if (approvalIndex === -1) {
      return res.status(404).json(error('审批不存在'));
    }

    const approval = db.data.approvals[approvalIndex];
    if (approval.status !== 'pending') {
      return res.status(400).json(error('该审批已处理'));
    }

    const currentNodeIndex = approval.nodes?.findIndex(n => n.id === approval.currentNodeId) ?? -1;
    const addSignNodeId = `node-addsign-${Date.now()}`;
    const addSignNode = {
      id: addSignNodeId,
      approvalId: id,
      nodeName: '加签审批',
      approverId: userId,
      status: 'pending' as const,
      comment,
    };

    approval.nodes?.splice(currentNodeIndex + 1, 0, addSignNode);

    await db.write();
    res.json(success(approval, '加签成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('加签失败'));
  }
});

const transferSchema = z.object({
  userId: z.string().min(1, '请选择转交人员'),
  comment: z.string().optional(),
});

router.post('/:id/transfer', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, comment } = transferSchema.parse(req.body);

    await db.read();
    const approvalIndex = db.data.approvals.findIndex(a => a.id === id);

    if (approvalIndex === -1) {
      return res.status(404).json(error('审批不存在'));
    }

    const approval = db.data.approvals[approvalIndex];
    if (approval.status !== 'pending') {
      return res.status(400).json(error('该审批已处理'));
    }

    const currentNodeIndex = approval.nodes?.findIndex(n => n.id === approval.currentNodeId) ?? -1;
    if (currentNodeIndex === -1) {
      return res.status(400).json(error('审批节点不存在'));
    }

    approval.nodes![currentNodeIndex] = {
      ...approval.nodes![currentNodeIndex],
      approverId: userId,
      comment,
    };

    await db.write();
    res.json(success(approval, '转交成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('转交失败'));
  }
});

export default router;
