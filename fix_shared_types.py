import os

filepath = 'shared/types.ts'
with open(filepath, 'r') as f:
    content = f.read()

old = "export type ChannelType = 'email' | 'sms' | 'push' | 'wechat' | 'dingtalk' | 'webhook' | 'other';"
new = "export type ChannelType = 'email' | 'sms' | 'push' | 'app_push' | 'wechat_official' | 'wechat_miniprogram' | 'wechat_work' | 'dingtalk' | 'feishu' | 'weibo' | 'webhook' | 'in_app_message' | 'whatsapp' | 'voice_call' | 'other';"

if old in content:
    print('找到旧的 ChannelType 定义，正在替换...')
    content = content.replace(old, new)
    with open(filepath, 'w') as f:
        f.write(content)
    print('替换完成！')
else:
    print('未找到旧的 ChannelType 定义！')
    # 查找当前文件中的 ChannelType 行
    for i, line in enumerate(content.split('\n'), 1):
        if 'ChannelType' in line and 'type' in line:
            print(f'第 {i} 行: {line.strip()}')
