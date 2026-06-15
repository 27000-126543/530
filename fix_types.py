# 修复 Templates.tsx
with open('src/pages/Templates.tsx', 'r') as f:
    content = f.read()

old = """const TEMPLATE_CHANNEL_TYPES: readonly [ChannelType, ...ChannelType[]] = [
  'email',
  'sms',
  'push',
  'wechat',
  'dingtalk',
  'webhook',
  'other',
]"""

new = """const TEMPLATE_CHANNEL_TYPES: readonly [ChannelType, ...ChannelType[]] = [
  'email',
  'sms',
  'push',
  'app_push',
  'wechat_official',
  'wechat_miniprogram',
  'wechat_work',
  'dingtalk',
  'feishu',
  'weibo',
  'webhook',
  'in_app_message',
  'whatsapp',
  'voice_call',
  'other',
]"""

if old in content:
    content = content.replace(old, new)
    with open('src/pages/Templates.tsx', 'w') as f:
        f.write(content)
    print('Templates.tsx 修复成功')
else:
    print('Templates.tsx 中未找到匹配文本')

# 修复 api/routes/channels.ts
with open('api/routes/channels.ts', 'r') as f:
    content = f.read()

missing = """  app_push: {
    success: '个推推送服务连接成功，测试消息已推送至测试设备',
    error: '个推推送服务连接失败：请检查AppID和AppKey配置',
  },
  feishu: {
    success: '飞书/Lark接口连接成功，应用已获取正确权限',
    error: '飞书/Lark接口连接失败：AppID或AppSecret配置错误',
  },
  weibo: {
    success: '微博粉丝服务接口连接成功',
    error: '微博粉丝服务接口连接失败：Access Token无效或过期',
  },
  in_app_message: {
    success: '应用内消息服务连接成功',
    error: '应用内消息服务连接失败：SDK配置错误',
  },
  whatsapp: {
    success: 'WhatsApp Business API连接成功',
    error: 'WhatsApp Business API连接失败：Access Token无效或号码未注册',
  },
  voice_call: {
    success: '语音呼叫服务连接成功，TTS引擎正常',
    error: '语音呼叫服务连接失败：TTS引擎配置错误或账号余额不足',
  },
"""

before = """  webhook: {
    success: 'Webhook回调成功，已收到HTTP 200响应',
    error: 'Webhook回调失败：目标地址超时或返回非200状态码',
  },
  other:"""

after = """  webhook: {
    success: 'Webhook回调成功，已收到HTTP 200响应',
    error: 'Webhook回调失败：目标地址超时或返回非200状态码',
  },
""" + missing + """  other:"""

if before in content:
    content = content.replace(before, after)
    with open('api/routes/channels.ts', 'w') as f:
        f.write(content)
    print('channels.ts 修复成功')
else:
    print('channels.ts 中未找到匹配文本')
