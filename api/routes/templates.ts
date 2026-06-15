/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { success, error, pagination } from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';
import type { Template, TemplateVersion } from '../../shared/types.js';

const router = Router();

const TEMPLATE_CHANNEL_TYPES: readonly [string, ...string[]] = [
  'email',
  'sms',
  'push',
  'wechat',
  'dingtalk',
  'webhook',
  'other',
];

const createTemplateSchema = z.object({
  name: z.string().min(1, '模板名称不能为空'),
  channelType: z.enum(TEMPLATE_CHANNEL_TYPES),
  category: z.string().optional(),
  content: z.string().min(1, '模板内容不能为空'),
  variables: z.array(z.any()).default([]),
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const channelType = req.query.channelType as string;
    const status = req.query.status as string;
    const category = req.query.category as string;
    const keyword = req.query.keyword as string;

    await db.read();
    let templates = [...db.data.templates];

    if (channelType) {
      templates = templates.filter(t => t.channelType === channelType);
    }
    if (status) {
      templates = templates.filter(t => t.status === status);
    }
    if (category) {
      templates = templates.filter(t => t.category === category);
    }
    if (keyword) {
      templates = templates.filter(t => t.name.includes(keyword));
    }

    const total = templates.length;
    const list = templates.slice((page - 1) * pageSize, page * pageSize).map(t => ({
      ...t,
      creator: db.data.users.find(u => u.id === t.createdBy),
    }));

    res.json(pagination(list, total, page, pageSize));
  } catch {
    res.status(500).json(error('获取模板列表失败'));
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const data = createTemplateSchema.parse(req.body);
    const now = new Date().toISOString();

    const newTemplate = {
      id: `tpl-${uuidv4().slice(0, 8)}`,
      ...data,
      version: 1,
      status: 'draft',
      createdBy: (req as any).user!.userId,
      createdAt: now,
      updatedAt: now,
    } as Template;

    await db.read();
    db.data.templates.unshift(newTemplate);
    
    const newVersion: TemplateVersion = {
      id: `tv-${uuidv4().slice(0, 8)}`,
      templateId: newTemplate.id,
      version: 1,
      content: newTemplate.content,
      variables: newTemplate.variables,
      createdBy: (req as any).user!.userId,
      createdAt: now,
    };
    db.data.templateVersions.push(newVersion);
    
    await db.write();

    res.json(success(newTemplate, '模板创建成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('创建模板失败'));
  }
});

router.post('/:id/submit-approval', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.templates.findIndex(t => t.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('模板不存在'));
    }

    db.data.templates[index].status = 'pending';
    db.data.templates[index].updatedAt = new Date().toISOString();

    const approvalId = `appr-${uuidv4().slice(0, 8)}`;
    db.data.approvals.push({
      id: approvalId,
      type: 'template',
      businessId: id,
      businessData: { name: db.data.templates[index].name, channelType: db.data.templates[index].channelType },
      status: 'pending',
      flowId: 'flow-template',
      applicantId: (req as any).user!.userId,
      currentNodeId: 'node-1',
      nodes: [{
        id: 'node-1',
        approvalId,
        nodeName: '内容审核',
        status: 'pending',
      }],
      createdAt: new Date().toISOString(),
    });

    await db.write();
    res.json(success(db.data.templates[index], '已提交审核'));
  } catch {
    res.status(500).json(error('提交审核失败'));
  }
});

router.get('/:id/versions', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const versions = db.data.templateVersions
      .filter(v => v.templateId === id)
      .sort((a, b) => b.version - a.version)
      .map(v => ({
        ...v,
        creator: db.data.users.find(u => u.id === v.createdBy),
      }));

    res.json(success(versions));
  } catch {
    res.status(500).json(error('获取版本历史失败'));
  }
});

const previewSchema = z.object({
  variables: z.record(z.any()).default({}),
});

const handlePreview = async (req: any, res: any) => {
  try {
    const { id } = req.params;
    const data = req.method === 'GET' 
      ? { variables: req.query.variables ? JSON.parse(req.query.variables as string) : {} }
      : req.body;
    const { variables } = previewSchema.parse(data);

    await db.read();
    const template = db.data.templates.find(t => t.id === id);
    
    if (!template) {
      return res.status(404).json(error('模板不存在'));
    }

    let content = template.content;
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      content = content.replace(regex, String(value));
    });

    template.variables.forEach(v => {
      if (v.required && variables[v.name] === undefined) {
        const regex = new RegExp(`{{${v.name}}}`, 'g');
        content = content.replace(regex, `[${v.name}]`);
      }
    });

    res.json(success({ content, original: template.content }));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('预览失败'));
  }
};

router.get('/:id/preview', authMiddleware, handlePreview);
router.post('/:id/preview', authMiddleware, handlePreview);

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.read();
    const template = db.data.templates.find(t => t.id === id);
    
    if (!template) {
      return res.status(404).json(error('模板不存在'));
    }

    const templateWithCreator = {
      ...template,
      creator: db.data.users.find(u => u.id === template.createdBy),
    };

    res.json(success(templateWithCreator));
  } catch {
    res.status(500).json(error('获取模板详情失败'));
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const data = createTemplateSchema.partial().parse(req.body);

    await db.read();
    const index = db.data.templates.findIndex(t => t.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('模板不存在'));
    }

    const template = db.data.templates[index];
    const newVersion = template.version + 1;

    db.data.templates[index] = {
      ...template,
      ...data,
      version: newVersion,
      updatedAt: new Date().toISOString(),
    } as Template;

    const newVersionRecord: TemplateVersion = {
      id: `tv-${uuidv4().slice(0, 8)}`,
      templateId: id,
      version: newVersion,
      content: data.content || template.content,
      variables: data.variables || template.variables,
      createdBy: (req as any).user!.userId,
      createdAt: new Date().toISOString(),
    };
    db.data.templateVersions.push(newVersionRecord);

    await db.write();
    res.json(success(db.data.templates[index], '模板更新成功'));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json(error(err.errors[0].message));
    }
    res.status(500).json(error('更新模板失败'));
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.read();
    const index = db.data.templates.findIndex(t => t.id === id);
    
    if (index === -1) {
      return res.status(404).json(error('模板不存在'));
    }

    const template = db.data.templates[index];
    if (template.status === 'approved') {
      return res.status(400).json(error('已审核的模板不能删除'));
    }

    db.data.templates.splice(index, 1);
    await db.write();

    res.json(success(null, '模板删除成功'));
  } catch {
    res.status(500).json(error('删除模板失败'));
  }
});

export default router;
