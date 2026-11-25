# Spartan Vibe 在线课堂展示

展示版打开后直接进入 Feed，提供示例讨论、Poll、Battle、Rating 和分区榜。示例参与数据在服务启动时从代码重建。它使用内存里的独立 SQLite，日常开发数据库、上传和本地邮件文件留在原目录。写入接口返回 `SHOWCASE_READ_ONLY`。

## 本地预览

```powershell
npm run build
npm run start:showcase
```

打开 <http://localhost:3002/>。完整交互继续在另一个终端用 `npm run dev`，地址为 <http://localhost:3000/>。可以并行运行两版。

## Render 免费发布

1. 在 [Render 控制台](https://dashboard.render.com/) 登录，连接 GitHub。授权时只选私有仓库 `luckyfool777/Spartan_Vibe`。参考 [GitHub 授权文档](https://render.com/docs/git-provider)。
2. 选 **New → Blueprint**，连接该仓库，选择 `showcase/render` 分支，Blueprint 路径用根目录的 `render.yaml`。
3. 确认计划只创建 **spartan-vibe-showcase** 这一项 **Free Web Service**，点击 **Deploy Blueprint**。需要时关闭 Blueprint Auto Sync，代码部署触发器已在配置中关闭。参考 [Render Blueprint 文档](https://render.com/docs/infrastructure-as-code)。
4. 打开 Render 分配的 `onrender.com` 地址。首页应显示 **Read-only course showcase**。检查 **Rating rankings → Parking** 显示样例分数，打开 Poll 可看到结果。访客通过分享地址可以直达话题。

演示版使用 Render 自带 HTTPS 地址和可重建的样例。免费实例闲置后可能需要等待唤醒，现场演示前可以提前打开链接。参考 [Render 免费服务说明](https://render.com/docs/free)。

## 本地发布前验收

- `npm test` 检查本地 API 和数据规则。
- `npm run test:e2e` 检查本地双账号交互回归。
- `npm run build` 后运行 `npm run test:showcase`，用实际构建检查展示模式、分区榜、分享直达和写入拒绝。
