# Spartan Vibe 本地测试

从项目目录运行 `npm ci` 和 `npm run dev`，然后打开 <http://localhost:3000/>。已经运行时直接刷新即可。日常测试用应用预置的账号。

| 字段 | 值 |
| --- | --- |
| Username | `skye`、`hoang`、`jingfu` 或 `meron` |
| Password | `SpartanDemo2026!` |

首页直接显示 Feed。点 **Sign in** 打开 **Spartan ID Pass**，用上面的预置账号登录，或者选择 **Create an account** 自己注册。默认只需要用户名和密码，注册后即可参与。可在普通窗口登录 `skye`，在无痕窗口登录 `hoang`。两个普通窗口通常共用 cookie。

## 选测邮箱验证与密码恢复

下面的步骤适用于可选的本地邮件模式。先停掉开发服务，再用 PowerShell 运行 `$env:ACCOUNT_MODE = 'email'` 和 `npm run dev`。用一个新的邮箱模式账号测试。验证结束后运行 `Remove-Item Env:ACCOUNT_MODE` 并重启服务，恢复用户名密码模式。

1. 用一个未注册的 `@sjsu.edu` 地址在本地注册，点击 **Request verification link**。
2. 在项目目录用资源管理器打开 `server/.data/outbox/`，或者在 PowerShell 执行 `explorer .\server\.data\outbox`。如果配置了 `DATA_DIR`，改为打开该目录下的 `outbox`。
3. 按修改时间找最新的对应 JSON。确认 `to` 是你刚填写的地址，`purpose` 是 `verify`。复制该文件的 `link`，在浏览器打开。
4. 勾选社区规则，点击 **Verify and activate**，再返回 Spartan Vibe。已登录的窗口也可以点击 **Check activation status**。
5. 一分钟内重复请求会出现冷却提示。先用已生成的链接。过期时再请求并打开新链接。

本地邮件适配器把测试消息保存到私有文件夹。要测试找回密码，验证账号后退出，点击 **Forgot password?**，在同一目录找 `purpose: reset` 的消息。链接属于一次性凭证，请留在本机。

## 测试评分与分区榜

1. 用 `skye` 登录，点击 **Create Post → Rating**，选 **Parking → North Garage**，填标题并发布。
2. 在详情页选择 **3** 并保存。应看到 `3.00/5 · 1 rating`。分享链接可从帖子操作栏复制。
3. 在无痕窗口用 `hoang` 登录并打开链接，选择 **5**。现在应看到 `4.00/5 · 2 ratings`。
4. 回到 `skye` 的窗口刷新并把 **3** 改为 **4**，应显示 `4.50/5 · 2 ratings`。若预置账号已给该对象打过分，请以页面初始人数为准，改分时人数应不变。
5. 关闭详情，在 **Feed → Rating rankings → Parking** 查看榜单。新建另一篇绑定 North Garage 的评分话题，应看到同一份汇总。从榜单点 **View topics**，可以看到该对象下的所有评分话题。

## 访客和举报审核

1. 在无痕窗口打开首页。可搜索、筛选、打开评分榜和帖子。分享链接可以直接打开详情。点 **Sign in to participate** 并登录后会回到原帖。退出后回到公开 Feed。
2. 用 `skye` 或 `hoang` 登录，先创建一个专门用于测试的话题。在帖子点旗标，或在评论下点 **Report**。选原因后提交，同账号重复举报同一未处理内容仍只会生成一条。
3. 审核权限默认关闭。要在本机开启，先停止已有服务，在 PowerShell 中运行：

```powershell
$env:LOCAL_MODERATOR = 'meron'
npm run dev
```

4. 用 `meron` 在另一浏览器会话登录，打开 **Feed → Moderation**。在 **Open reports** 中选择 **Dismiss report** 或 **Hide content**。**Reviewed reports** 会显示审核记录和私有备注。
5. 回到普通账号和访客页面刷新，确认隐藏内容从 Feed 和详情消失，普通账号没有审核入口。使用专门的测试帖子和评论，以便保留你的其他演示数据。

## 编辑帖子和上传图片

1. 用 `skye` 登录，选择 **Create Post → Discussion**，填写标题和正文。在 **Attach an image (optional)** 选择一张 PNG、JPEG 或 WebP。图片最多 5 MiB。确认预览后发布。
2. 用普通窗口和无痕窗口分别打开同一条分享链接。在作者窗口点铅笔 **Edit post**，修改标题、分区或正文，保存后在另一窗口刷新查看。
3. 对已经有人投票的 Poll 或 Battle 打开编辑。正文和附件可修改，题目、选项、截止时间和已有票数保留。
4. 在 **Profile → Edit Profile → Profile photo (optional)** 选图并保存。发布的帖子和评论会显示头像。移除照片时会回到首字母。

## 自动化检查

`npm test` 校验 API、排行规则和权限，`npm run build` 运行类型检查及构建，`npm run test:e2e` 在隔离数据库中用两个浏览器会话验证完整流程。浏览器测试使用本机 Chrome 或 Playwright Chromium。
