export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginationResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface User {
  id: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  avatar?: string;
  roleId: string;
  role?: Role;
  organizationId: string;
  departmentId: string;
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  parentId?: string;
  type: 'org' | 'department' | 'project';
  config?: Record<string, any>;
  createdAt: string;
  children?: Organization[];
}

export interface Role {
  id: string;
  name: string;
  code: string;
  description?: string;
  permissions?: Permission[];
  createdAt: string;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  type: 'menu' | 'data' | 'button';
  resource: string;
  action: string;
}

export type CampaignStatus = 'draft' | 'pending' | 'approved' | 'warmup' | 'running' | 'paused' | 'completed' | 'stopped';
export type CampaignType = 'scheduled' | 'triggered' | 'recurring';

export interface Campaign {
  id: string;
  name: string;
  description?: string;
  type: CampaignType;
  status: CampaignStatus;
  organizationId: string;
  projectId: string;
  audienceId?: string;
  audience?: Audience;
  startTime: string;
  endTime: string;
  flowConfig: FlowNode[];
  abTestConfig?: ABTestConfig;
  channels?: CampaignChannel[];
  createdBy: string;
  creator?: User;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignChannel {
  id: string;
  campaignId: string;
  channelId: string;
  channel?: Channel;
  templateId: string;
  template?: Template;
  sendTime?: string;
  frequencyLimit: number;
  priority: number;
}

export interface FlowNode {
  id: string;
  type: 'start' | 'send' | 'condition' | 'delay' | 'parallel' | 'end';
  name: string;
  config: Record<string, any>;
  children?: FlowNode[];
}

export interface ABTestConfig {
  enabled: boolean;
  groups: ABTestGroup[];
  trafficSplit: number;
  metric: string;
  autoSelectWinner: boolean;
}

export interface ABTestGroup {
  id: string;
  name: string;
  templateId: string;
  trafficPercentage: number;
}

export type ChannelType = 'email' | 'sms' | 'push' | 'wechat' | 'dingtalk' | 'webhook' | 'other';
export type ChannelStatus = 'active' | 'inactive' | 'error';

export interface Channel {
  id: string;
  name: string;
  type: ChannelType;
  description?: string;
  status: ChannelStatus;
  config: Record<string, any>;
  dailyLimit: number;
  usedToday: number;
  rateLimit?: number;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export type TemplateStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface Template {
  id: string;
  name: string;
  channelType: ChannelType;
  category: string;
  content: string;
  variables: TemplateVariable[];
  version: number;
  status: TemplateStatus;
  createdBy: string;
  creator?: User;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean';
  required: boolean;
  defaultValue?: any;
}

export interface TemplateVersion {
  id: string;
  templateId: string;
  version: number;
  content: string;
  variables: TemplateVariable[];
  createdBy: string;
  createdAt: string;
}

export type AudienceStatus = 'calculating' | 'ready' | 'error';

export interface Audience {
  id: string;
  name: string;
  description?: string;
  rules: AudienceRule[];
  estimatedCount: number;
  actualCount?: number;
  status: AudienceStatus;
  createdBy: string;
  creator?: User;
  createdAt: string;
  updatedAt: string;
}

export interface AudienceRule {
  field: string;
  operator: string;
  value: any;
  logic: 'and' | 'or';
}

export type SendRecordStatus = 'pending' | 'sent' | 'failed' | 'delivered' | 'opened' | 'clicked';

export interface SendRecord {
  id: string;
  campaignId: string;
  campaign?: Campaign;
  channelId?: string;
  channelType: ChannelType;
  audienceId?: string;
  userId: string;
  user?: User;
  phone?: string;
  email?: string;
  templateId: string;
  template?: Template;
  content?: string;
  status: SendRecordStatus;
  retryCount: number;
  errorMessage?: string;
  failedReason?: string;
  scheduledAt?: string;
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ApprovalType = 'campaign' | 'template' | 'budget';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Approval {
  id: string;
  type: ApprovalType;
  businessId: string;
  businessData: Record<string, any>;
  status: ApprovalStatus;
  flowId: string;
  applicantId: string;
  applicant?: User;
  currentNodeId: string;
  nodes?: ApprovalNode[];
  createdAt: string;
}

export interface ApprovalNode {
  id: string;
  approvalId: string;
  nodeName: string;
  approverId?: string;
  approver?: User;
  status: 'pending' | 'approved' | 'rejected' | 'skipped';
  comment?: string;
  approvedAt?: string;
}

export type JobStatus = 'active' | 'paused' | 'completed' | 'failed';
export type JobType = 'scheduled' | 'triggered' | 'api' | 'data_sync';

export interface ScheduledJob {
  id: string;
  name: string;
  type: JobType;
  cronExpression?: string;
  config: Record<string, any>;
  status: JobStatus;
  lastRunAt?: string;
  nextRunAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface DashboardStats {
  totalCampaigns: number;
  runningCampaigns: number;
  totalSent: number;
  todaySent: number;
  totalUsers: number;
  openRate: number;
  clickRate: number;
  conversionRate: number;
}

export interface RealtimeSendData {
  time: string;
  count: number;
}

export interface ChannelStats {
  name: string;
  value: number;
  color: string;
}

export interface FunnelData {
  name: string;
  value: number;
  rate: number;
}

export interface AttributionData {
  channel: string;
  contribution: number;
  value: number;
}

export interface SystemMetrics {
  cpu: number;
  memory: number;
  disk: number;
  network: number;
  history: Array<{
    time: string;
    cpu: number;
    memory: number;
    network: number;
  }>;
}

export type ServiceHealthStatus = 'healthy' | 'warning' | 'critical';

export interface ServiceStatus {
  id: string;
  name: string;
  version: string;
  status: ServiceHealthStatus;
  cpu: number;
  memory: number;
  responseTime: number;
  lastHeartbeat: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface Alert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  serviceName: string;
  createdAt: string;
}
