import axiosInstance from './client.js';
import type {
  ApiResponse,
  PaginationParams,
  PaginationResult,
  User,
  Organization,
  Role,
  Permission,
  Campaign,
  Channel,
  Template,
  TemplateVersion,
  Audience,
  Approval,
  ScheduledJob,
  DashboardStats,
  RealtimeSendData,
  ChannelStats,
  FunnelData,
  AttributionData,
  SendRecord,
  SystemMetrics,
  ServiceStatus,
  Alert,
} from '../../shared/types.js';

interface LoginData {
  username: string;
  password: string;
}

interface LoginResponse {
  token: string;
  user: User;
}

interface ChangePasswordData {
  oldPassword: string;
  newPassword: string;
}

interface ChannelStatsResponse {
  totalSent: number;
  successRate: number;
  failureRate: number;
  byChannel: ChannelStats[];
}

interface QueueStats {
  pending: number;
  processing: number;
  failed: number;
  completed: number;
}

const request = async <T>(config: any): Promise<T> => {
  const response = await axiosInstance.request<ApiResponse<T>>(config);
  return response.data.data;
};

export const auth = {
  login: (data: LoginData): Promise<LoginResponse> =>
    request<LoginResponse>({
      method: 'POST',
      url: '/auth/login',
      data,
    }),

  logout: (): Promise<void> =>
    request<void>({
      method: 'POST',
      url: '/auth/logout',
    }),

  getCurrentUser: (): Promise<User> =>
    request<User>({
      method: 'GET',
      url: '/auth/me',
    }),

  changePassword: (data: ChangePasswordData): Promise<void> =>
    request<void>({
      method: 'PUT',
      url: '/auth/password',
      data,
    }),
};

export const campaigns = {
  getList: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<Campaign>> =>
    request<PaginationResult<Campaign>>({
      method: 'GET',
      url: '/campaigns',
      params,
    }),

  getDetail: (id: string): Promise<Campaign> =>
    request<Campaign>({
      method: 'GET',
      url: `/campaigns/${id}`,
    }),

  create: (data: Partial<Campaign>): Promise<Campaign> =>
    request<Campaign>({
      method: 'POST',
      url: '/campaigns',
      data,
    }),

  update: (id: string, data: Partial<Campaign>): Promise<Campaign> =>
    request<Campaign>({
      method: 'PUT',
      url: `/campaigns/${id}`,
      data,
    }),

  delete: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/campaigns/${id}`,
    }),

  start: (id: string): Promise<Campaign> =>
    request<Campaign>({
      method: 'POST',
      url: `/campaigns/${id}/start`,
    }),

  pause: (id: string): Promise<Campaign> =>
    request<Campaign>({
      method: 'POST',
      url: `/campaigns/${id}/pause`,
    }),

  stop: (id: string): Promise<Campaign> =>
    request<Campaign>({
      method: 'POST',
      url: `/campaigns/${id}/stop`,
    }),

  rollback: (id: string): Promise<Campaign> =>
    request<Campaign>({
      method: 'POST',
      url: `/campaigns/${id}/rollback`,
    }),

  getStats: (id: string): Promise<Record<string, any>> =>
    request<Record<string, any>>({
      method: 'GET',
      url: `/campaigns/${id}/stats`,
    }),
};

export const channels = {
  getList: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<Channel>> =>
    request<PaginationResult<Channel>>({
      method: 'GET',
      url: '/channels',
      params,
    }),

  getDetail: (id: string): Promise<Channel> =>
    request<Channel>({
      method: 'GET',
      url: `/channels/${id}`,
    }),

  create: (data: Partial<Channel>): Promise<Channel> =>
    request<Channel>({
      method: 'POST',
      url: '/channels',
      data,
    }),

  update: (id: string, data: Partial<Channel>): Promise<Channel> =>
    request<Channel>({
      method: 'PUT',
      url: `/channels/${id}`,
      data,
    }),

  test: (id: string): Promise<{ success: boolean; message: string }> =>
    request<{ success: boolean; message: string }>({
      method: 'POST',
      url: `/channels/${id}/test`,
    }),

  getStats: (id: string): Promise<ChannelStatsResponse> =>
    request<ChannelStatsResponse>({
      method: 'GET',
      url: `/channels/${id}/stats`,
    }),
};

export const templates = {
  getList: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<Template>> =>
    request<PaginationResult<Template>>({
      method: 'GET',
      url: '/templates',
      params,
    }),

  getDetail: (id: string): Promise<Template> =>
    request<Template>({
      method: 'GET',
      url: `/templates/${id}`,
    }),

  create: (data: Partial<Template>): Promise<Template> =>
    request<Template>({
      method: 'POST',
      url: '/templates',
      data,
    }),

  update: (id: string, data: Partial<Template>): Promise<Template> =>
    request<Template>({
      method: 'PUT',
      url: `/templates/${id}`,
      data,
    }),

  delete: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/templates/${id}`,
    }),

  submitApproval: (id: string): Promise<Template> =>
    request<Template>({
      method: 'POST',
      url: `/templates/${id}/submit-approval`,
    }),

  getVersions: (id: string): Promise<TemplateVersion[]> =>
    request<TemplateVersion[]>({
      method: 'GET',
      url: `/templates/${id}/versions`,
    }),

  preview: (id: string): Promise<{ content: string }> =>
    request<{ content: string }>({
      method: 'GET',
      url: `/templates/${id}/preview`,
    }),
};

export const audiences = {
  getList: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<Audience>> =>
    request<PaginationResult<Audience>>({
      method: 'GET',
      url: '/audiences',
      params,
    }),

  getDetail: (id: string): Promise<Audience> =>
    request<Audience>({
      method: 'GET',
      url: `/audiences/${id}`,
    }),

  create: (data: Partial<Audience>): Promise<Audience> =>
    request<Audience>({
      method: 'POST',
      url: '/audiences',
      data,
    }),

  update: (id: string, data: Partial<Audience>): Promise<Audience> =>
    request<Audience>({
      method: 'PUT',
      url: `/audiences/${id}`,
      data,
    }),

  delete: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/audiences/${id}`,
    }),

  calculate: (id: string): Promise<Audience> =>
    request<Audience>({
      method: 'POST',
      url: `/audiences/${id}/calculate`,
    }),

  export: (id: string): Promise<Blob> =>
    request<Blob>({
      method: 'GET',
      url: `/audiences/${id}/export`,
      responseType: 'blob',
    }),
};

export const analytics = {
  getOverview: (): Promise<DashboardStats> =>
    request<DashboardStats>({
      method: 'GET',
      url: '/analytics/overview',
    }),

  getFunnel: (params: Record<string, any>): Promise<FunnelData[]> =>
    request<FunnelData[]>({
      method: 'GET',
      url: '/analytics/funnel',
      params,
    }),

  getAttribution: (params: Record<string, any>): Promise<AttributionData[]> =>
    request<AttributionData[]>({
      method: 'GET',
      url: '/analytics/attribution',
      params,
    }),

  getRealtime: (): Promise<RealtimeSendData[]> =>
    request<RealtimeSendData[]>({
      method: 'GET',
      url: '/analytics/realtime',
    }),

  customQuery: (params: Record<string, any>): Promise<any> =>
    request<any>({
      method: 'POST',
      url: '/analytics/query',
      data: params,
    }),
};

export const approvals = {
  getPending: (): Promise<Approval[]> =>
    request<Approval[]>({
      method: 'GET',
      url: '/approvals/pending',
    }),

  getInitiated: (): Promise<Approval[]> =>
    request<Approval[]>({
      method: 'GET',
      url: '/approvals/initiated',
    }),

  getDetail: (id: string): Promise<Approval> =>
    request<Approval>({
      method: 'GET',
      url: `/approvals/${id}`,
    }),

  approve: (id: string, data: { comment?: string }): Promise<Approval> =>
    request<Approval>({
      method: 'POST',
      url: `/approvals/${id}/approve`,
      data,
    }),

  reject: (id: string, data: { comment: string }): Promise<Approval> =>
    request<Approval>({
      method: 'POST',
      url: `/approvals/${id}/reject`,
      data,
    }),

  addSigner: (id: string, data: { userId: string; nodeName: string }): Promise<Approval> =>
    request<Approval>({
      method: 'POST',
      url: `/approvals/${id}/add-signer`,
      data,
    }),

  transfer: (id: string, data: { fromUserId: string; toUserId: string }): Promise<Approval> =>
    request<Approval>({
      method: 'POST',
      url: `/approvals/${id}/transfer`,
      data,
    }),
};

export const permissions = {
  getOrgTree: (): Promise<Organization[]> =>
    request<Organization[]>({
      method: 'GET',
      url: '/permissions/org-tree',
    }),

  getRoles: (): Promise<Role[]> =>
    request<Role[]>({
      method: 'GET',
      url: '/permissions/roles',
    }),

  createRole: (data: Partial<Role>): Promise<Role> =>
    request<Role>({
      method: 'POST',
      url: '/permissions/roles',
      data,
    }),

  updateRole: (id: string, data: Partial<Role>): Promise<Role> =>
    request<Role>({
      method: 'PUT',
      url: `/permissions/roles/${id}`,
      data,
    }),

  deleteRole: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/permissions/roles/${id}`,
    }),

  getUsers: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<User>> =>
    request<PaginationResult<User>>({
      method: 'GET',
      url: '/permissions/users',
      params,
    }),

  createUser: (data: Partial<User> & { password: string }): Promise<User> =>
    request<User>({
      method: 'POST',
      url: '/permissions/users',
      data,
    }),

  updateUser: (id: string, data: Partial<User>): Promise<User> =>
    request<User>({
      method: 'PUT',
      url: `/permissions/users/${id}`,
      data,
    }),

  deleteUser: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/permissions/users/${id}`,
    }),

  getPermissions: (): Promise<Permission[]> =>
    request<Permission[]>({
      method: 'GET',
      url: '/permissions/list',
    }),
};

export const scheduler = {
  getList: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<ScheduledJob>> =>
    request<PaginationResult<ScheduledJob>>({
      method: 'GET',
      url: '/scheduler',
      params,
    }),

  getDetail: (id: string): Promise<ScheduledJob> =>
    request<ScheduledJob>({
      method: 'GET',
      url: `/scheduler/${id}`,
    }),

  create: (data: Partial<ScheduledJob>): Promise<ScheduledJob> =>
    request<ScheduledJob>({
      method: 'POST',
      url: '/scheduler',
      data,
    }),

  update: (id: string, data: Partial<ScheduledJob>): Promise<ScheduledJob> =>
    request<ScheduledJob>({
      method: 'PUT',
      url: `/scheduler/${id}`,
      data,
    }),

  delete: (id: string): Promise<void> =>
    request<void>({
      method: 'DELETE',
      url: `/scheduler/${id}`,
    }),

  execute: (id: string): Promise<ScheduledJob> =>
    request<ScheduledJob>({
      method: 'POST',
      url: `/scheduler/${id}/execute`,
    }),

  pause: (id: string): Promise<ScheduledJob> =>
    request<ScheduledJob>({
      method: 'POST',
      url: `/scheduler/${id}/pause`,
    }),

  getLogs: (id: string): Promise<Array<{ id: string; time: string; status: string; message: string }>> =>
    request<Array<{ id: string; time: string; status: string; message: string }>>({
      method: 'GET',
      url: `/scheduler/${id}/logs`,
    }),
};

export const monitor = {
  getSending: (): Promise<RealtimeSendData[]> =>
    request<RealtimeSendData[]>({
      method: 'GET',
      url: '/monitor/sending',
    }),

  getQueue: (): Promise<QueueStats> =>
    request<QueueStats>({
      method: 'GET',
      url: '/monitor/queue',
    }),

  getLogs: (params: PaginationParams & Record<string, any>): Promise<PaginationResult<SendRecord>> =>
    request<PaginationResult<SendRecord>>({
      method: 'GET',
      url: '/monitor/logs',
      params,
    }),

  retryLog: (id: string): Promise<SendRecord> =>
    request<SendRecord>({
      method: 'POST',
      url: `/monitor/logs/${id}/retry`,
    }),

  batchRetryLogs: (ids: string[]): Promise<{ success: number; failed: number }> =>
    request<{ success: number; failed: number }>({
      method: 'POST',
      url: '/monitor/logs/batch-retry',
      data: { ids },
    }),

  getMetrics: (): Promise<SystemMetrics> =>
    request<SystemMetrics>({
      method: 'GET',
      url: '/monitor/metrics',
    }),

  getServices: (): Promise<ServiceStatus[]> =>
    request<ServiceStatus[]>({
      method: 'GET',
      url: '/monitor/services',
    }),

  getAlerts: (): Promise<Alert[]> =>
    request<Alert[]>({
      method: 'GET',
      url: '/monitor/alerts',
    }),
};

export default {
  auth,
  campaigns,
  channels,
  templates,
  audiences,
  analytics,
  approvals,
  permissions,
  scheduler,
  monitor,
};
