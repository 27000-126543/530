#!/usr/bin/env python3
import requests
import json

BASE = "http://localhost:3002/api"

def pt(title, r):
    try:
        body = r.json()
    except:
        body = {}
    ok = body.get("code") == 0
    flag = "✅" if (ok and r.status_code < 300) else "❌"
    d = body.get("data")
    info = ""
    if isinstance(d, dict):
        info = f" keys={list(d.keys())[:5]}"
        if "total" in d:
            info += f" total={d['total']}"
    elif isinstance(d, list):
        info = f" list(len={len(d)})"
    if not ok:
        msg = body.get("message", "")[:50]
        if msg:
            info += f" msg='{msg}'"
    print(f"  {flag} [{r.status_code:3d}] {title:50s}{info}")
    return body.get("data")

r = requests.post(f'{BASE}/auth/login', json={'email':'admin@example.com','password':'admin123'})
token = r.json()['data']['token']
H = {'Authorization': f'Bearer {token}'}

print("="*80)
print("  End-to-End API Integration Tests")
print("="*80)

# 1. Campaigns
print("\n📢 Campaigns:")
d = pt("GET  /campaigns (page=1,size=1)", requests.get(f'{BASE}/campaigns', headers=H, params={'page':1,'pageSize':1}))
camp = d['list'][0]
pt(f"GET  /campaigns/{camp['id']}/stats", requests.get(f'{BASE}/campaigns/{camp["id"]}/stats', headers=H))
if camp['status'] != 'running':
    pt(f"POST /campaigns/{camp['id']}/start", requests.post(f'{BASE}/campaigns/{camp["id"]}/start', headers=H))

# 2. Channels
print("\n📡 Channels (15 total, 7 types expected):")
d = pt("GET  /channels (size=20)", requests.get(f'{BASE}/channels', headers=H, params={'page':1,'pageSize':20}))
channels = d['list']
types = sorted({c.get('type') for c in channels})
print(f"     Info: {d['total']} total, {len(types)} types: {types}, active={sum(1 for c in channels if c['status']=='active')}")
active = next((c for c in channels if c['status'] == 'active'), channels[0])
pt(f"POST /channels/{active['id']}/test", requests.post(f'{BASE}/channels/{active["id"]}/test', headers=H))
pt(f"GET  /channels/{active['id']}/stats", requests.get(f'{BASE}/channels/{active["id"]}/stats', headers=H))

# 3. Templates
print("\n📝 Templates:")
d = pt("GET  /templates (size=3)", requests.get(f'{BASE}/templates', headers=H, params={'page':1,'pageSize':3}))
tpl = d['list'][0]
pt(f"POST /templates/{tpl['id']}/submit-approval", requests.post(f'{BASE}/templates/{tpl["id"]}/submit-approval', headers=H))
pt(f"GET  /templates/{tpl['id']}/preview", requests.get(f'{BASE}/templates/{tpl["id"]}/preview', headers=H))
pt(f"GET  /templates/{tpl['id']}/versions", requests.get(f'{BASE}/templates/{tpl["id"]}/versions', headers=H))

# 4. Analytics
print("\n📊 Analytics:")
pt("GET  /analytics/overview", requests.get(f'{BASE}/analytics/overview', headers=H))
pt("GET  /analytics/funnel?days=7", requests.get(f'{BASE}/analytics/funnel', headers=H, params={'days':7}))
pt("GET  /analytics/attribution?days=7", requests.get(f'{BASE}/analytics/attribution', headers=H, params={'days':7}))
pt("GET  /analytics/realtime", requests.get(f'{BASE}/analytics/realtime', headers=H))

# 5. Permissions
print("\n🔐 Permissions:")
pt("GET  /permissions/org-tree", requests.get(f'{BASE}/permissions/org-tree', headers=H))
pt("GET  /permissions/roles", requests.get(f'{BASE}/permissions/roles', headers=H))
pt("GET  /permissions/list", requests.get(f'{BASE}/permissions/list', headers=H))
d = pt("GET  /permissions/users (size=2)", requests.get(f'{BASE}/permissions/users', headers=H, params={'page':1,'pageSize':2}))
u = d['list'][0]
if 'password' in u:
    print("     ⚠️  SECURITY BUG: password field leaked!")
else:
    print("     ✅ No password field in response")

# Create new user + verify login
print("\n👤 New user creation + password verification:")
email = f"newuser_{__import__('time').time_ns() % 99999}@company.com"
pwd = "TestPass123!"
d = pt("POST /permissions/users (create user)", requests.post(f'{BASE}/permissions/users', headers=H, json={
    'username':'newuser', 'email': email, 'phone':'13912345678',
    'roleId':'role-004', 'organizationId':'org-001', 'departmentId':'dept-001',
    'password': pwd,
}))
uid = d.get('id') if isinstance(d, dict) else None
if 'password' in (d or {}):
    print("     ⚠️  SECURITY BUG: password leaked in create response!")
else:
    print("     ✅ Password not in create response")

if uid:
    r = requests.post(f'{BASE}/auth/login', json={'email': email, 'password': pwd})
    ok = r.json().get('code') == 0
    print(f"   {'✅' if ok else '❌'} New user login with '{pwd}' -> status={r.status_code} ok={ok}")
    r2 = requests.post(f'{BASE}/auth/login', json={'email': email, 'password': 'WrongPwd'})
    ok2 = r2.json().get('code') != 0
    print(f"   {'✅' if ok2 else '❌'} Wrong password correctly rejected -> {r2.status_code}")
    pt(f"DELETE /permissions/users/{uid} (cleanup)", requests.delete(f'{BASE}/permissions/users/{uid}', headers=H))

# 6. Scheduler
print("\n⏰ Scheduler:")
d = pt("GET  /scheduler (size=3)", requests.get(f'{BASE}/scheduler', headers=H, params={'page':1,'pageSize':3}))
job = d['list'][0]
pt(f"GET  /scheduler/{job['id']}/logs", requests.get(f'{BASE}/scheduler/{job["id"]}/logs', headers=H))

# 7. Monitor
print("\n🖥️  Monitor:")
pt("GET  /monitor/sending", requests.get(f'{BASE}/monitor/sending', headers=H))
pt("GET  /monitor/queue", requests.get(f'{BASE}/monitor/queue', headers=H))
pt("GET  /monitor/metrics", requests.get(f'{BASE}/monitor/metrics', headers=H))
pt("GET  /monitor/services", requests.get(f'{BASE}/monitor/services', headers=H))
pt("GET  /monitor/alerts", requests.get(f'{BASE}/monitor/alerts', headers=H))
d = pt("GET  /monitor/logs (size=10)", requests.get(f'{BASE}/monitor/logs', headers=H, params={'page':1,'pageSize':10}))
failed = [x for x in d['list'] if x['status'] == 'failed']
print(f"     Info: {d['total']} total, {len(failed)} failed for retry test")
if failed:
    pt(f"POST /monitor/logs/{failed[0]['id']}/retry", requests.post(f'{BASE}/monitor/logs/{failed[0]["id"]}/retry', headers=H))
if len(failed) >= 2:
    pt(f"POST /monitor/logs/batch-retry ({len(failed)} ids)", requests.post(f'{BASE}/monitor/logs/batch-retry', headers=H, json={'ids':[x['id'] for x in failed]}))

# 8. Audiences + Approvals
print("\n👥 Audiences + Approvals:")
pt("GET  /audiences", requests.get(f'{BASE}/audiences', headers=H, params={'page':1,'pageSize':3}))
pt("GET  /approvals/pending", requests.get(f'{BASE}/approvals/pending', headers=H))
pt("GET  /approvals/initiated", requests.get(f'{BASE}/approvals/initiated', headers=H))

# 9. Auth me (token correctly carried)
print("\n🔑 Auth verification:")
me = pt("GET  /auth/me (with token)", requests.get(f'{BASE}/auth/me', headers=H))
if isinstance(me, dict):
    if 'password' in me:
        print("     ⚠️  SECURITY BUG: password leaked in /auth/me!")
    else:
        print(f"     ✅ /auth/me: user={me.get('username')}, roleId={me.get('roleId')}, no password field")

# 10. Without token -> should 401
r = requests.get(f'{BASE}/campaigns')
ok = r.status_code == 401 or (r.status_code < 300 and r.json().get('code') != 0)
print(f"\n   {'✅' if ok else '❌'} Request without token -> {r.status_code} (expected 401)")

print("\n" + "="*80)
print("  ✅ TEST SUITE COMPLETED")
print("="*80)
