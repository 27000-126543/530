import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { hashPassword } from '../utils/password.js';
import {
  User,
  Organization,
  Role,
  Permission,
  Campaign,
  Channel,
  Template,
  TemplateVersion,
  Audience,
  SendRecord,
  Approval,
  ScheduledJob,
} from '../../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface DatabaseSchema {
  organizations: Organization[];
  roles: Role[];
  permissions: Permission[];
  rolePermissions: { roleId: string; permissionId: string }[];
  users: User[];
  channels: Channel[];
  templates: Template[];
  templateVersions: TemplateVersion[];
  audiences: Audience[];
  campaigns: Campaign[];
  sendRecords: SendRecord[];
  approvals: Approval[];
  scheduledJobs: ScheduledJob[];
}

const file = join(__dirname, '../../data/db.json');
const adapter = new JSONFile<DatabaseSchema>(file);

const defaultData: DatabaseSchema = {
  organizations: [],
  roles: [],
  permissions: [],
  rolePermissions: [],
  users: [],
  channels: [],
  templates: [],
  templateVersions: [],
  audiences: [],
  campaigns: [],
  sendRecords: [],
  approvals: [],
  scheduledJobs: [],
};

export const db = new Low<DatabaseSchema>(adapter, defaultData);

export async function initDb() {
  await db.read();
  
  if (db.data.organizations.length === 0) {
    const now = new Date().toISOString();
    const [adminPassword, marketerPassword, auditorPassword, analystPassword] = await Promise.all([
      hashPassword('admin123'),
      hashPassword('marketer123'),
      hashPassword('auditor123'),
      hashPassword('analyst123'),
    ]);
    
    db.data.organizations = [
      {
        id: 'org-001',
        name: '总公司',
        type: 'org',
        createdAt: now,
      },
      {
        id: 'dept-001',
        name: '市场营销部',
        parentId: 'org-001',
        type: 'department',
        createdAt: now,
      },
      {
        id: 'dept-002',
        name: '数据运营部',
        parentId: 'org-001',
        type: 'department',
        createdAt: now,
      },
      {
        id: 'proj-001',
        name: '618大促项目',
        parentId: 'dept-001',
        type: 'project',
        createdAt: now,
      },
      {
        id: 'proj-002',
        name: '双11营销项目',
        parentId: 'dept-001',
        type: 'project',
        createdAt: now,
      },
    ];

    db.data.permissions = [
      { id: 'p-001', code: 'campaign:view', name: '查看活动', type: 'menu', resource: 'campaign', action: 'view' },
      { id: 'p-002', code: 'campaign:create', name: '创建活动', type: 'button', resource: 'campaign', action: 'create' },
      { id: 'p-003', code: 'campaign:edit', name: '编辑活动', type: 'button', resource: 'campaign', action: 'edit' },
      { id: 'p-004', code: 'campaign:delete', name: '删除活动', type: 'button', resource: 'campaign', action: 'delete' },
      { id: 'p-005', code: 'campaign:start', name: '启动活动', type: 'button', resource: 'campaign', action: 'start' },
      { id: 'p-006', code: 'channel:view', name: '查看渠道', type: 'menu', resource: 'channel', action: 'view' },
      { id: 'p-007', code: 'channel:config', name: '配置渠道', type: 'button', resource: 'channel', action: 'config' },
      { id: 'p-008', code: 'template:view', name: '查看模板', type: 'menu', resource: 'template', action: 'view' },
      { id: 'p-009', code: 'template:create', name: '创建模板', type: 'button', resource: 'template', action: 'create' },
      { id: 'p-010', code: 'template:edit', name: '编辑模板', type: 'button', resource: 'template', action: 'edit' },
      { id: 'p-011', code: 'audience:view', name: '查看分群', type: 'menu', resource: 'audience', action: 'view' },
      { id: 'p-012', code: 'audience:create', name: '创建分群', type: 'button', resource: 'audience', action: 'create' },
      { id: 'p-013', code: 'analytics:view', name: '查看分析', type: 'menu', resource: 'analytics', action: 'view' },
      { id: 'p-014', code: 'approval:view', name: '查看审批', type: 'menu', resource: 'approval', action: 'view' },
      { id: 'p-015', code: 'approval:approve', name: '审批操作', type: 'button', resource: 'approval', action: 'approve' },
      { id: 'p-016', code: 'permission:view', name: '查看权限', type: 'menu', resource: 'permission', action: 'view' },
      { id: 'p-017', code: 'permission:manage', name: '管理权限', type: 'button', resource: 'permission', action: 'manage' },
      { id: 'p-018', code: 'scheduler:view', name: '查看调度', type: 'menu', resource: 'scheduler', action: 'view' },
      { id: 'p-019', code: 'scheduler:create', name: '创建任务', type: 'button', resource: 'scheduler', action: 'create' },
      { id: 'p-020', code: 'monitor:view', name: '查看监控', type: 'menu', resource: 'monitor', action: 'view' },
    ];

    db.data.roles = [
      {
        id: 'role-001',
        name: '超级管理员',
        code: 'super_admin',
        description: '拥有系统所有权限',
        createdAt: now,
      },
      {
        id: 'role-002',
        name: '组织管理员',
        code: 'org_admin',
        description: '组织级管理员',
        createdAt: now,
      },
      {
        id: 'role-003',
        name: '部门主管',
        code: 'dept_manager',
        description: '部门管理员',
        createdAt: now,
      },
      {
        id: 'role-004',
        name: '营销专员',
        code: 'marketing',
        description: '营销活动创建与管理',
        createdAt: now,
      },
      {
        id: 'role-005',
        name: '审核人员',
        code: 'auditor',
        description: '内容审核',
        createdAt: now,
      },
      {
        id: 'role-006',
        name: '数据分析师',
        code: 'analyst',
        description: '数据分析',
        createdAt: now,
      },
    ];

    db.data.rolePermissions = db.data.permissions.map(p => ({
      roleId: 'role-001',
      permissionId: p.id,
    }));

    db.data.users = [
      {
        id: 'user-001',
        username: 'admin',
        email: 'admin@example.com',
        phone: '13800138000',
        password: adminPassword,
        roleId: 'role-001',
        organizationId: 'org-001',
        departmentId: 'dept-001',
        status: 'active',
        createdAt: now,
      },
      {
        id: 'user-002',
        username: 'marketer',
        email: 'marketer@example.com',
        phone: '13800138001',
        password: marketerPassword,
        roleId: 'role-004',
        organizationId: 'org-001',
        departmentId: 'dept-001',
        status: 'active',
        createdAt: now,
      },
      {
        id: 'user-003',
        username: 'auditor',
        email: 'auditor@example.com',
        phone: '13800138002',
        password: auditorPassword,
        roleId: 'role-005',
        organizationId: 'org-001',
        departmentId: 'dept-001',
        status: 'active',
        createdAt: now,
      },
      {
        id: 'user-004',
        username: 'analyst',
        email: 'analyst@example.com',
        phone: '13800138003',
        password: analystPassword,
        roleId: 'role-006',
        organizationId: 'org-001',
        departmentId: 'dept-002',
        status: 'active',
        createdAt: now,
      },
    ];

    db.data.channels = [
      {
        id: 'channel-001',
        name: '企业邮件',
        type: 'email',
        status: 'active',
        config: { smtp: 'smtp.example.com', port: 465, secure: true },
        dailyLimit: 100000,
        usedToday: 15680,
        createdAt: now,
      },
      {
        id: 'channel-002',
        name: '阿里云短信',
        type: 'sms',
        status: 'active',
        config: { accessKey: '***', secret: '***', sign: '示例公司' },
        dailyLimit: 500000,
        usedToday: 89420,
        createdAt: now,
      },
      {
        id: 'channel-003',
        name: 'App推送',
        type: 'push',
        status: 'active',
        config: { appKey: '***', masterSecret: '***' },
        dailyLimit: 2000000,
        usedToday: 328950,
        createdAt: now,
      },
      {
        id: 'channel-004',
        name: '微信公众号',
        type: 'wechat',
        status: 'active',
        config: { appId: '***', appSecret: '***' },
        dailyLimit: 100000,
        usedToday: 42180,
        createdAt: now,
      },
      {
        id: 'channel-005',
        name: '钉钉通知',
        type: 'dingtalk',
        status: 'inactive',
        config: { appKey: '***', appSecret: '***' },
        dailyLimit: 50000,
        usedToday: 0,
        createdAt: now,
      },
      {
        id: 'channel-006',
        name: 'Webhook回调',
        type: 'webhook',
        status: 'active',
        config: { url: 'https://api.example.com/webhook' },
        dailyLimit: 10000,
        usedToday: 890,
        createdAt: now,
      },
    ];

    db.data.templates = [
      {
        id: 'tpl-001',
        name: '618活动促销邮件',
        channelType: 'email',
        category: '促销活动',
        content: '<h1>尊敬的{{userName}}，618狂欢来袭！</h1><p>全场低至5折，点击链接立即抢购：<a href="{{link}}">立即参与</a></p>',
        variables: [
          { name: 'userName', type: 'string', required: true },
          { name: 'link', type: 'string', required: true },
        ],
        version: 2,
        status: 'approved',
        createdBy: 'user-001',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tpl-002',
        name: '订单支付成功短信',
        channelType: 'sms',
        category: '交易通知',
        content: '【示例公司】尊敬的{{userName}}，您的订单{{orderNo}}已支付成功，我们将尽快为您发货。',
        variables: [
          { name: 'userName', type: 'string', required: true },
          { name: 'orderNo', type: 'string', required: true },
        ],
        version: 1,
        status: 'approved',
        createdBy: 'user-001',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tpl-003',
        name: '专属优惠券推送',
        channelType: 'push',
        category: '用户运营',
        content: '{{userName}}，您有一张{{amount}}元专属优惠券待领取，点击查看详情',
        variables: [
          { name: 'userName', type: 'string', required: true },
          { name: 'amount', type: 'number', required: true },
        ],
        version: 1,
        status: 'pending',
        createdBy: 'user-002',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tpl-004',
        name: '生日祝福邮件',
        channelType: 'email',
        category: '用户关怀',
        content: '<h1>生日快乐，{{userName}}！</h1><p>在这个特别的日子里，为您准备了专属生日礼包：{{gift}}</p>',
        variables: [
          { name: 'userName', type: 'string', required: true },
          { name: 'gift', type: 'string', required: true },
        ],
        version: 1,
        status: 'draft',
        createdBy: 'user-002',
        createdAt: now,
        updatedAt: now,
      },
    ];

    db.data.audiences = [
      {
        id: 'aud-001',
        name: '高价值活跃用户',
        description: '近30天有购买行为且消费金额>1000元的用户',
        rules: [
          { field: 'lastPurchaseDate', operator: 'gte', value: '2026-05-15', logic: 'and' },
          { field: 'totalConsumption', operator: 'gt', value: 1000, logic: 'and' },
          { field: 'isActive', operator: 'eq', value: true, logic: 'and' },
        ],
        estimatedCount: 28560,
        actualCount: 28452,
        status: 'ready',
        createdBy: 'user-004',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'aud-002',
        name: '沉睡唤醒用户',
        description: '超过90天未登录但历史有消费的用户',
        rules: [
          { field: 'lastLoginDate', operator: 'lte', value: '2026-03-15', logic: 'and' },
          { field: 'totalOrders', operator: 'gt', value: 0, logic: 'and' },
        ],
        estimatedCount: 156800,
        actualCount: 157230,
        status: 'ready',
        createdBy: 'user-004',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'aud-003',
        name: '新注册用户',
        description: '近7天新注册的用户',
        rules: [
          { field: 'registerDate', operator: 'gte', value: '2026-06-07', logic: 'and' },
        ],
        estimatedCount: 8920,
        status: 'calculating',
        createdBy: 'user-004',
        createdAt: now,
        updatedAt: now,
      },
    ];

    db.data.campaigns = [
      {
        id: 'camp-001',
        name: '618年中大促预热活动',
        description: '618预热阶段，针对高价值用户发送专属优惠',
        type: 'scheduled',
        status: 'running',
        organizationId: 'org-001',
        projectId: 'proj-001',
        audienceId: 'aud-001',
        startTime: '2026-06-01T00:00:00.000Z',
        endTime: '2026-06-20T23:59:59.999Z',
        flowConfig: [
          {
            id: 'node-1',
            type: 'start',
            name: '开始',
            config: {},
            children: [{
              id: 'node-2',
              type: 'delay',
              name: '等待到指定时间',
              config: { delayType: 'scheduled', time: '09:00' },
              children: [{
                id: 'node-3',
                type: 'send',
                name: '发送预热邮件',
                config: { channelType: 'email', templateId: 'tpl-001' },
                children: [{
                  id: 'node-4',
                  type: 'condition',
                  name: '判断是否打开邮件',
                  config: { event: 'email_opened', timeout: 24 },
                  children: [{
                    id: 'node-5',
                    type: 'send',
                    name: '发送优惠券短信',
                    config: { channelType: 'sms', templateId: 'tpl-002' },
                    children: [{
                      id: 'node-6',
                      type: 'end',
                      name: '结束',
                      config: {},
                    }],
                  }],
                }],
              }],
            }],
          },
        ],
        abTestConfig: {
          enabled: true,
          groups: [
            { id: 'ab-1', name: '方案A', templateId: 'tpl-001', trafficPercentage: 50 },
            { id: 'ab-2', name: '方案B', templateId: 'tpl-004', trafficPercentage: 50 },
          ],
          trafficSplit: 30,
          metric: 'openRate',
          autoSelectWinner: true,
        },
        createdBy: 'user-002',
        createdAt: '2026-05-25T10:00:00.000Z',
        updatedAt: '2026-06-10T15:30:00.000Z',
      },
      {
        id: 'camp-002',
        name: '沉睡用户召回计划',
        description: '针对沉睡用户推送专属召回优惠券',
        type: 'triggered',
        status: 'approved',
        organizationId: 'org-001',
        projectId: 'proj-001',
        audienceId: 'aud-002',
        startTime: '2026-06-15T00:00:00.000Z',
        endTime: '2026-07-15T23:59:59.999Z',
        flowConfig: [
          {
            id: 'node-1',
            type: 'start',
            name: '开始',
            config: {},
            children: [{
              id: 'node-2',
              type: 'parallel',
              name: '多渠道触达',
              config: {},
              children: [
                {
                  id: 'node-3',
                  type: 'send',
                  name: '推送召回通知',
                  config: { channelType: 'push', templateId: 'tpl-003' },
                  children: [{ id: 'node-5', type: 'end', name: '结束', config: {} }],
                },
                {
                  id: 'node-4',
                  type: 'send',
                  name: '发送召回短信',
                  config: { channelType: 'sms', templateId: 'tpl-002' },
                  children: [{ id: 'node-6', type: 'end', name: '结束', config: {} }],
                },
              ],
            }],
          },
        ],
        createdBy: 'user-002',
        createdAt: '2026-06-10T14:00:00.000Z',
        updatedAt: '2026-06-12T09:00:00.000Z',
      },
      {
        id: 'camp-003',
        name: '新用户欢迎礼包',
        description: '新用户注册后自动发送欢迎礼包',
        type: 'triggered',
        status: 'draft',
        organizationId: 'org-001',
        projectId: 'proj-002',
        audienceId: 'aud-003',
        startTime: '2026-06-01T00:00:00.000Z',
        endTime: '2026-12-31T23:59:59.999Z',
        flowConfig: [
          { id: 'node-1', type: 'start', name: '开始', config: {} },
          { id: 'node-2', type: 'end', name: '结束', config: {} },
        ],
        createdBy: 'user-002',
        createdAt: '2026-06-13T10:00:00.000Z',
        updatedAt: '2026-06-13T16:00:00.000Z',
      },
      {
        id: 'camp-004',
        name: '会员日专属活动',
        description: '每月会员日专属优惠活动',
        type: 'recurring',
        status: 'paused',
        organizationId: 'org-001',
        projectId: 'proj-001',
        audienceId: 'aud-001',
        startTime: '2026-05-18T00:00:00.000Z',
        endTime: '2026-12-18T23:59:59.999Z',
        flowConfig: [
          { id: 'node-1', type: 'start', name: '开始', config: {} },
          { id: 'node-2', type: 'end', name: '结束', config: {} },
        ],
        createdBy: 'user-002',
        createdAt: '2026-05-10T10:00:00.000Z',
        updatedAt: '2026-06-01T09:00:00.000Z',
      },
      {
        id: 'camp-005',
        name: '双11预售活动',
        description: '双11预售阶段营销活动',
        type: 'scheduled',
        status: 'pending',
        organizationId: 'org-001',
        projectId: 'proj-002',
        audienceId: 'aud-001',
        startTime: '2026-10-20T00:00:00.000Z',
        endTime: '2026-10-31T23:59:59.999Z',
        flowConfig: [
          { id: 'node-1', type: 'start', name: '开始', config: {} },
          { id: 'node-2', type: 'end', name: '结束', config: {} },
        ],
        createdBy: 'user-002',
        createdAt: '2026-06-12T10:00:00.000Z',
        updatedAt: '2026-06-13T18:00:00.000Z',
      },
    ];

    db.data.sendRecords = [];
    for (let i = 0; i < 100; i++) {
      const channelTypes: ('email' | 'sms' | 'push' | 'wechat')[] = ['email', 'sms', 'push', 'wechat'];
      const statuses: ('pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'failed')[] = 
        ['sent', 'delivered', 'opened', 'clicked', 'failed'];
      db.data.sendRecords.push({
        id: `send-${String(i + 1).padStart(3, '0')}`,
        campaignId: 'camp-001',
        channelType: channelTypes[i % 4],
        userId: `u-${Math.floor(Math.random() * 10000)}`,
        templateId: i % 2 === 0 ? 'tpl-001' : 'tpl-002',
        status: statuses[i % 5],
        retryCount: i % 10 === 0 ? 2 : 0,
        errorMessage: i % 10 === 0 ? '连接超时' : undefined,
        sentAt: new Date(Date.now() - Math.random() * 86400000).toISOString(),
        createdAt: new Date(Date.now() - Math.random() * 86400000 * 2).toISOString(),
      });
    }

    db.data.approvals = [
      {
        id: 'appr-001',
        type: 'campaign',
        businessId: 'camp-005',
        businessData: { name: '双11预售活动', type: 'scheduled' },
        status: 'pending',
        flowId: 'flow-001',
        applicantId: 'user-002',
        currentNodeId: 'node-1',
        nodes: [
          { id: 'node-1', approvalId: 'appr-001', nodeName: '部门主管审批', status: 'pending' },
          { id: 'node-2', approvalId: 'appr-001', nodeName: '内容审核', status: 'pending' },
          { id: 'node-3', approvalId: 'appr-001', nodeName: '预算审批', status: 'pending' },
        ],
        createdAt: '2026-06-13T18:00:00.000Z',
      },
      {
        id: 'appr-002',
        type: 'template',
        businessId: 'tpl-003',
        businessData: { name: '专属优惠券推送', channelType: 'push' },
        status: 'pending',
        flowId: 'flow-002',
        applicantId: 'user-002',
        currentNodeId: 'node-1',
        nodes: [
          { id: 'node-1', approvalId: 'appr-002', nodeName: '内容审核', status: 'pending' },
        ],
        createdAt: '2026-06-14T09:00:00.000Z',
      },
    ];

    db.data.scheduledJobs = [
      {
        id: 'job-001',
        name: '每日用户数据同步',
        type: 'data_sync',
        cronExpression: '0 2 * * *',
        config: { source: 'crm', target: 'local' },
        status: 'active',
        lastRunAt: '2026-06-14T02:00:00.000Z',
        nextRunAt: '2026-06-15T02:00:00.000Z',
        createdBy: 'user-001',
        createdAt: '2026-05-01T00:00:00.000Z',
      },
      {
        id: 'job-002',
        name: '用户分群定时计算',
        type: 'scheduled',
        cronExpression: '0 */4 * * *',
        config: { audienceIds: ['aud-001', 'aud-002', 'aud-003'] },
        status: 'active',
        lastRunAt: '2026-06-14T12:00:00.000Z',
        nextRunAt: '2026-06-14T16:00:00.000Z',
        createdBy: 'user-004',
        createdAt: '2026-05-10T00:00:00.000Z',
      },
      {
        id: 'job-003',
        name: '报表生成任务',
        type: 'scheduled',
        cronExpression: '0 8 * * 1',
        config: { reportType: 'weekly', recipients: ['manager@example.com'] },
        status: 'paused',
        lastRunAt: '2026-06-09T08:00:00.000Z',
        nextRunAt: '2026-06-16T08:00:00.000Z',
        createdBy: 'user-004',
        createdAt: '2026-05-15T00:00:00.000Z',
      },
      {
        id: 'job-004',
        name: '外部API数据拉取',
        type: 'api',
        config: { url: 'https://api.example.com/data', method: 'GET', headers: {} },
        status: 'active',
        lastRunAt: '2026-06-14T10:30:00.000Z',
        createdBy: 'user-001',
        createdAt: '2026-06-01T00:00:00.000Z',
      },
    ];

    await db.write();
  }
}

export async function getDb() {
  await db.read();
  return db.data;
}
