#!/usr/bin/env python3
import requests
import json

BASE = "http://localhost:3002/api"

def test(name, method, path, data=None, params=None, headers=None):
    url = f"{BASE}{path}"
    kwargs = {"headers": headers or {}, "params": params}
    if data is not None:
        kwargs["json"] = data
    resp = requests.request(method, url, **kwargs)
    try:
        body = resp.json()
    except:
        body = {"raw": resp.text[:200]}
    ok = body.get("code") == 0 if isinstance(body, dict) else False
    status_color = "✅" if ok and resp.status_code < 400 else "❌"
    detail = ""
    if isinstance(body, dict):
        d = body.get("data")
        if isinstance(d, list):
            detail = f" (list len={len(d)})"
        elif isinstance(d, dict):
            detail = f" (keys={list(d.keys())[:5]})"
        msg = body.get("message", "")
        if msg and not ok:
            detail += f" msg={msg[:60]}"
    print(f"{status_color} [{resp.status_code}] {method:4s} {path:50s} {detail}")
    return resp

print("=" * 80)
print("  API Integration Test Suite")
print("=" * 80)

# 1. Login
resp = test("Login", "POST", "/auth/login", 
            {"email": "admin@example.com", "password": "admin123"})
token = resp.json()["data"]["token"]
H = {"Authorization": f"Bearer {token}"}
print(f"\n🔑 Token obtained: {token[:30]}...\n")

tests = [
    # 认证相关
    ("GET /auth/me (当前用户)", "GET", "/auth/me"),
    # 仪表盘
    ("GET /analytics/overview", "GET", "/analytics/overview"),
    ("GET /analytics/realtime", "GET", "/analytics/realtime"),
    ("GET /analytics/funnel (days=7)", "GET", "/analytics/funnel", None, {"days": 7}),
    ("GET /analytics/attribution (days=7)", "GET", "/analytics/attribution", None, {"days": 7}),
    # 营销活动
    ("GET /campaigns (list)", "GET", "/campaigns", None, {"page":1,"pageSize":3}),
    ("GET /campaigns/:id/stats", "GET", None),  # 占位
    ("POST /campaigns/:id/start", "POST", None),  # 占位
    # 渠道
    ("GET /channels (list)", "GET", "/channels", None, {"page":1,"pageSize":20}),
    ("GET /channels/:id/stats", "GET", None),  # 占位
    ("POST /channels/:id/test", "POST", None),  # 占位
    # 模板
    ("GET /templates (list)", "GET", "/templates", None, {"page":1,"pageSize":3}),
    ("POST /templates/:id/submit-approval", "POST", None),  # 占位
    ("GET /templates/:id/preview", "GET", None),  # 占位
    ("GET /templates/:id/versions", "GET", None),  # 占位
    # 用户分群
    ("GET /audiences (list)", "GET", "/audiences", None, {"page":1,"pageSize":3}),
    # 审批
    ("GET /approvals/pending", "GET", "/approvals/pending"),
    ("GET /approvals/initiated", "GET", "/approvals/initiated"),
    # 权限
    ("GET /permissions/org-tree", "GET", "/permissions/org-tree"),
    ("GET /permissions/roles", "GET", "/permissions/roles"),
    ("GET /permissions/list (权限列表)", "GET", "/permissions/list"),
    ("GET /permissions/users (检查密码过滤)", "GET", "/permissions/users", None, {"page":1,"pageSize":2}),
    # 调度
    ("GET /scheduler (list)", "GET", "/scheduler", None, {"page":1,"pageSize":3}),
    ("GET /scheduler/:id/logs", "GET", None),  # 占位
    # 监控
    ("GET /monitor/sending", "GET", "/monitor/sending"),
    ("GET /monitor/queue", "GET", "/monitor/queue"),
    ("GET /monitor/logs (list)", "GET", "/monitor/logs", None, {"page":1,"pageSize":3}),
    ("GET /monitor/metrics", "GET", "/monitor/metrics"),
    ("GET /monitor/services", "GET", "/monitor/services"),
    ("GET /monitor/alerts", "GET", "/monitor/alerts"),
]

camp_id = None
ch_id = None
tpl_id = None
job_id = None

for desc, method, path, *rest in tests:
    if path is None:
        # 需要解析ID的动态测试
        if desc.startswith("GET /campaigns/:id/stats") and camp_id:
            test(desc, method, f"/campaigns/{camp_id}/stats", headers=H)
        elif desc.startswith("POST /campaigns/:id/start") and camp_id:
            test(desc, method, f"/campaigns/{camp_id}/start", headers=H)
        elif desc.startswith("GET /channels/:id/stats") and ch_id:
            test(desc, method, f"/channels/{ch_id}/stats", headers=H)
        elif desc.startswith("POST /channels/:id/test") and ch_id:
            test(desc, method, f"/channels/{ch_id}/test", headers=H)
        elif desc.startswith("POST /templates/:id/submit") and tpl_id:
            test(desc, method, f"/templates/{tpl_id}/submit-approval", headers=H)
        elif desc.startswith("GET /templates/:id/preview") and tpl_id:
            test(desc, method, f"/templates/{tpl_id}/preview", headers=H)
        elif desc.startswith("GET /templates/:id/versions") and tpl_id:
            test(desc, method, f"/templates/{tpl_id}/versions", headers=H)
        elif desc.startswith("GET /scheduler/:id/logs") and job_id:
            test(desc, method, f"/scheduler/{job_id}/logs", headers=H)
        continue
    data = rest[0] if rest else None
    params = rest[1] if len(rest) > 1 else None
    r = test(desc, method, path, data, params, H)
    b = r.json() if r.status_code < 500 else {}
    d = b.get("data") if isinstance(b, dict) else None
    # 捕获ID
    if isinstance(d, dict) and "list" in d and isinstance(d["list"], list) and d["list"]:
        first = d["list"][0]
        if "channelType" in first and ch_id is None and "host" not in desc and "campaigns" not in desc and "templates" not in desc and "scheduler" not in desc and "permissions" not in desc and "audiences" not in desc and "monitor" not in desc:
            ch_id = first.get("id")
        if "audienceIds" in first and camp_id is None:
            camp_id = first.get("id")
        if "channelType" in first and tpl_id is None and "content" in first:
            tpl_id = first.get("id")
        if "triggerType" in first and job_id is None:
            job_id = first.get("id")
        if "roleId" in first and "password" in first:
            print(f"   ⚠️ SECURITY ISSUE: password field leaked in response!")

# 测试新增用户+密码哈希
print("\n" + "=" * 80)
print("  Testing: Create new user with password + Verify login")
print("=" * 80)
new_email = f"testuser{__import__('time').time_ns() % 10000}@example.com"
r = test("POST /permissions/users (新增用户)", "POST", "/permissions/users", 
         {"username":"testuser", "email": new_email, "phone":"13900001111",
          "roleId":"role-004", "organizationId":"org-001", "departmentId":"dept-001",
          "password":"testpass123"}, headers=H)
uid = None
if r.status_code < 300:
    d = r.json().get("data")
    if isinstance(d, dict):
        uid = d.get("id")
        if "password" in d:
            print(f"   ⚠️ SECURITY ISSUE: password leaked in create response!")
        else:
            print(f"   ✅ No password in create response")

# 尝试用新账号登录
if uid:
    r2 = test(f"New user login {new_email}", "POST", "/auth/login",
              {"email": new_email, "password": "testpass123"})
    r3 = test(f"New user login wrong password", "POST", "/auth/login",
              {"email": new_email, "password": "wrongpass"})
    b3 = r3.json() if r3.status_code < 500 else {}
    if r3.status_code == 401 or not (isinstance(b3,dict) and b3.get("code")==0):
        print(f"   ✅ Wrong password correctly rejected")
    # 删除测试用户
    if uid:
        test("DELETE cleanup test user", "DELETE", f"/permissions/users/{uid}", headers=H)

# 测试重试失败日志
print("\n" + "=" * 80)
print("  Testing: Retry failed send records")
print("=" * 80)
r = requests.get(f"{BASE}/monitor/logs", headers=H, params={"page":1,"pageSize":100})
b = r.json()
failed_ids = []
if isinstance(b, dict) and b.get("code") == 0:
    for rec in b["data"].get("list", []):
        if rec.get("status") == "failed":
            failed_ids.append(rec["id"])
        if len(failed_ids) >= 5:
            break
print(f"Found {len(failed_ids)} failed records for retry test")
if failed_ids:
    test(f"POST /monitor/logs/:id/retry (single)", "POST", 
         f"/monitor/logs/{failed_ids[0]}/retry", headers=H)
    if len(failed_ids) >= 2:
        test(f"POST batch-retry ({len(failed_ids)} ids)", "POST",
             "/monitor/logs/batch-retry", {"ids": failed_ids}, headers=H)

# 检查渠道数量
print("\n" + "=" * 80)
print("  Channel count verification")
print("=" * 80)
r = requests.get(f"{BASE}/channels", headers=H, params={"pageSize": 50})
d = r.json().get("data", {})
total = d.get("total", 0)
types = set()
for ch in d.get("list", []):
    types.add(ch.get("channelType"))
print(f"Total channels: {total}, unique types: {len(types)}")
print(f"Types: {sorted(types)}")
if total >= 10 and len(types) >= 7:
    print(f"✅ Channel count requirement MET (>=10 total, >=7 types)")
else:
    print(f"❌ Channel count requirement NOT met")

print("\n" + "=" * 80)
print("  TEST SUITE COMPLETE")
print("=" * 80)
