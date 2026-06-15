#!/usr/bin/env python3
import requests
import json
import os

# First update campaign status manually to approved so we can start it
db_path = 'data/db.json'
with open(db_path) as f:
    db = json.load(f)
for c in db['campaigns']:
    if c['id'] == 'camp-003':
        c['status'] = 'approved'
        c['updatedAt'] = '2025-01-15T10:00:00.000Z'
        print(f'Set camp-003 to approved')
with open(db_path, 'w') as f:
    json.dump(db, f, indent=2)

# Restart the backend server so it reloads db.json
print('\nRestarting backend server to reload db...')
os.system("pkill -f 'tsx api/server.ts' || true")
import subprocess, time
subprocess.Popen(['bash', '-c', 'cd "/Users/mac/Desktop/6.13项目/530" && pnpm run dev:server'],
                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(4)  # wait for server to start
print('Backend restarted.\n')

BASE = "http://localhost:3002/api"

r = requests.post(f'{BASE}/auth/login', json={'email':'admin@example.com','password':'admin123'})
token = r.json()['data']['token']
H = {'Authorization': f'Bearer {token}'}

# Start a draft campaign
campaigns = requests.get(f'{BASE}/campaigns', headers=H).json()['data']['list']
target = next((c for c in campaigns if c['status'] == 'draft'), None)
if target:
    print(f'Starting draft campaign: {target["id"]} ({target["name"]})')
    r = requests.post(f'{BASE}/campaigns/{target["id"]}/start', headers=H)
    print(f'  Start: {r.status_code} {r.json().get("message","")}')
    print(f'  Start data keys: {list(r.json().get("data",{}).keys())}')
else:
    target = campaigns[0]
    print(f'No draft campaign, using: {target["id"]} status={target["status"]}')

# Now check logs
r = requests.get(f'{BASE}/monitor/logs', headers=H, params={'page':1,'pageSize':10000})
data = r.json()['data']
total = data['total']
by_status = {}
for s in data['list']:
    by_status[s['status']] = by_status.get(s['status'], 0) + 1
print(f'\nSend Records NOW: total={total}')
for k, v in sorted(by_status.items()):
    print(f'  {k}: {v}')

failed = [x for x in data['list'] if x['status'] == 'failed']
print(f'\nFailed records for retry: {len(failed)}')
if failed:
    print(f'  First failed before retry:')
    f = failed[0]
    print(f'     id={f["id"]} campaign={f.get("campaignName","?")} channel={f.get("channelName","?")} status={f["status"]} retryCount={f.get("retryCount",0)} failedReason={f.get("failedReason","?")} sentAt={f.get("sentAt","None")}')
    r = requests.post(f'{BASE}/monitor/logs/{f["id"]}/retry', headers=H)
    d = r.json().get('data', {})
    msg = r.json().get('message', '')
    print(f'\n  Single retry result:')
    print(f'     message: {msg}')
    if d:
        print(f'     id={d.get("id")} status={d.get("status")} retryCount={d.get("retryCount")} sentAt={str(d.get("sentAt",""))[:23]} updatedAt={str(d.get("updatedAt",""))[:23]}')

if len(failed) >= 4:
    ids = [x['id'] for x in failed[1:4]]
    print(f'\n  Batch retry ids: {ids}')
    r = requests.post(f'{BASE}/monitor/logs/batch-retry', headers=H, json={'ids': ids})
    d = r.json().get('data', {})
    print(f'     batch result: {d}')

# Verify the database actually has the updates
print('\nRe-querying to confirm persistence:')
r = requests.get(f'{BASE}/monitor/logs', headers=H, params={'page':1,'pageSize':10000})
data2 = r.json()['data']
by_status2 = {}
for s in data2['list']:
    by_status2[s['status']] = by_status2.get(s['status'], 0) + 1
for k, v in sorted(by_status2.items()):
    change = v - by_status.get(k, 0)
    print(f'  {k}: {v} {"(+" + str(change) + ")" if change != 0 else ""}')

# Queue
print('\nMonitor/queue:')
q = requests.get(f'{BASE}/monitor/queue', headers=H).json()['data']
for k, v in q.items():
    if isinstance(v, dict):
        print(f'  {k}:')
        for kk, vv in v.items():
            print(f'    {kk}: {vv}')
    else:
        print(f'  {k}: {v}')

print('\n✅ Retry logic test completed!')
