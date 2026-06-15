import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const dbPath = join(__dirname, '../data/db.json');

const now = new Date().toISOString();

const channels = [
  {
    id: 'channel-001', name: '企业邮件SMTP', type: 'email',
    description: '通过SMTP协议发送企业邮件，支持TLS/SSL加密',
    status: 'active',
    config: { smtpHost: 'smtp.qiye.aliyun.com', port: 465, secure: true, username: 'noreply@company.com', password: '***', fromName: '科技公司', fromAddress: 'noreply@company.com' },
    dailyLimit: 100000, usedToday: 15680, rateLimit: 500, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-002', name: '阿里云短信SMS', type: 'sms',
    description: '阿里云SMS短信服务，支持国内和国际短信',
    status: 'active',
    config: { accessKeyId: 'LTAI5t7abc***', accessKeySecret: '***', signName: '科技公司', region: 'cn-hangzhou', templateCode: 'SMS_123456789' },
    dailyLimit: 500000, usedToday: 89420, rateLimit: 1000, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-003', name: '腾讯云短信', type: 'sms',
    description: '腾讯云SMS短信服务，国内营销短信专用',
    status: 'active',
    config: { secretId: 'AKIDabc***', secretKey: '***', signName: '科技公司', appid: '1400***', templateId: '1234567' },
    dailyLimit: 300000, usedToday: 42150, rateLimit: 800, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-004', name: '极光推送JPush', type: 'push',
    description: '极光推送JPush，iOS+Android系统级推送',
    status: 'active',
    config: { appKey: 'JPUSH_APPKEY_***', masterSecret: '***', production: true, apnsProduction: true },
    dailyLimit: 2000000, usedToday: 328950, rateLimit: 2000, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-005', name: '个推Getui', type: 'push',
    description: '个推专业移动应用推送，支持智能标签分组',
    status: 'active',
    config: { appId: 'GT_APPID_***', appKey: '***', appSecret: '***', masterSecret: '***' },
    dailyLimit: 1500000, usedToday: 248900, rateLimit: 1500, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-006', name: '微信公众号模板消息', type: 'wechat',
    description: '微信服务号/订阅号模板消息和群发',
    status: 'active',
    config: { appId: 'wx25abc***official', appSecret: '***', token: 'wx_token_***', encodingAESKey: '***' },
    dailyLimit: 100000, usedToday: 42180, rateLimit: 200, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-007', name: '微信小程序订阅消息', type: 'wechat',
    description: '微信小程序一次性/长期订阅消息',
    status: 'active',
    config: { appId: 'wx25abc***mini', appSecret: '***', token: 'mini_token_***', encodingAESKey: '***' },
    dailyLimit: 50000, usedToday: 18720, rateLimit: 100, createdBy: 'user-002', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-008', name: '企业微信应用消息', type: 'wechat',
    description: '企业微信自建应用推送和群机器人Webhook',
    status: 'active',
    config: { corpId: 'ww2abc***', agentId: '1000001', secret: '***', token: 'wecom_token_***', encodingAESKey: '***' },
    dailyLimit: 200000, usedToday: 75630, rateLimit: 300, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-009', name: '钉钉工作通知', type: 'dingtalk',
    description: '钉钉自建应用工作通知和群自定义机器人',
    status: 'inactive',
    config: { appKey: 'dingappkey_***', appSecret: '***', agentId: '100***', corpId: 'dingcorp_***' },
    dailyLimit: 50000, usedToday: 0, rateLimit: 100, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-010', name: '飞书应用消息', type: 'other',
    description: '飞书/ Lark 应用消息推送 + 群机器人',
    status: 'active',
    config: { appId: 'cli_***', appSecret: '***', verificationToken: '***', encryptKey: '***' },
    dailyLimit: 80000, usedToday: 23450, rateLimit: 150, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-011', name: '微博粉丝通', type: 'other',
    description: '微博粉丝服务私信 + 粉丝通广告触达',
    status: 'inactive',
    config: { appKey: 'WB_APPKEY_***', appSecret: '***', accessToken: '2.00abc***', redirectUri: 'https://app.company.com/callback' },
    dailyLimit: 30000, usedToday: 0, rateLimit: 50, createdBy: 'user-002', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-012', name: '通用Webhook', type: 'webhook',
    description: '通用HTTP回调接口，支持GET/POST自定义请求',
    status: 'active',
    config: { url: 'https://api.external.com/webhook/notify', method: 'POST', headers: { 'X-API-Key': 'hook_token_***' }, timeout: 5000 },
    dailyLimit: 10000, usedToday: 890, rateLimit: 100, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-013', name: '应用内消息中心', type: 'other',
    description: 'App/Web 内置消息中心，弹窗/角标/消息列表',
    status: 'active',
    config: { storage: 'redis', expireDays: 30, enablePopup: true, enableBadge: true, maxHistory: 500 },
    dailyLimit: 5000000, usedToday: 856340, rateLimit: 5000, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-014', name: 'WhatsApp Business', type: 'other',
    description: 'WhatsApp 国际商业消息，模板+会话消息',
    status: 'inactive',
    config: { accountId: 'wa_account_***', token: 'EAAZ***', phoneNumberId: '10***', verifyToken: 'wa_verify_***', businessId: '***' },
    dailyLimit: 50000, usedToday: 0, rateLimit: 80, createdBy: 'user-002', createdAt: now, updatedAt: now,
  },
  {
    id: 'channel-015', name: '阿里云语音呼叫', type: 'other',
    description: 'TTS文本转语音通知/验证码外呼',
    status: 'active',
    config: { accessKeyId: 'LTAI5tVoice***', accessKeySecret: '***', showNumber: '05718888****', ttsCode: 'TTS_1234567890', region: 'cn-hangzhou' },
    dailyLimit: 20000, usedToday: 3450, rateLimit: 30, createdBy: 'user-001', createdAt: now, updatedAt: now,
  },
];

try {
  const raw = readFileSync(dbPath, 'utf-8');
  const db = JSON.parse(raw);
  db.channels = channels;
  writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf-8');

  const types = [...new Set(channels.map(c => c.type))];
  console.log(`✅ Updated channels in db.json:
  Total: ${channels.length} channels
  Types (${types.length}): ${types.join(', ')}
  Active: ${channels.filter(c => c.status === 'active').length}
  Inactive: ${channels.filter(c => c.status === 'inactive').length}
  `);
} catch (e) {
  console.error('❌ Failed:', e);
  process.exit(1);
}
