# Spartan Vibe 在线课堂展示

在线课堂演示打开后直接进入 Feed。游客可以查看示例讨论、Poll、Battle、Rating 和分区榜。想发帖、投票、评论、评分或编辑自己的 Profile 时，使用用户名和密码注册或登录。服务每次启动都会重建独立的样例数据库。演示账号、帖子、票数和上传会随重启清空。

## 本地预览

```powershell
npm run build
npm run start:demo
```

打开 <http://localhost:3003/>。要保留本地账号和帖子，用 `npm run dev` 在 <http://localhost:3000/> 运行完整版本。用 `npm run start:showcase` 可以在 <http://localhost:3002/> 打开只读版。三个版本使用独立数据。

## Render 免费发布

1. 在 [Render 控制台](https://dashboard.render.com/) 登录，连接 GitHub。授权时只选私有仓库 `luckyfool777/Spartan_Vibe`。参考 [GitHub 授权文档](https://render.com/docs/git-provider)。
2. 选 **New → Blueprint**，连接该仓库，选择 `showcase/render` 分支，Blueprint 路径用根目录的 `render.yaml`。
3. 确认计划只创建 **spartan-vibe-course-demo** 这一项 **Free Web Service**，点击 **Deploy Blueprint**。需要时关闭 Blueprint Auto Sync，代码部署触发器已在配置中关闭。参考 [Render Blueprint 文档](https://render.com/docs/infrastructure-as-code)。
4. 打开 Render 分配的 `onrender.com` 地址。首页应显示 **Course demo**。检查 **Rating rankings → Parking** 显示样例分数，从任一可参与的投票点 **Sign in to participate**，注册后会返回原帖。

演示版使用 Render 自带 HTTPS 地址和可重建的样例。免费实例闲置后可能需要等待唤醒，现场演示前可以提前打开链接。参考 [Render 免费服务说明](https://render.com/docs/free)。

## 本地发布前验收

- `npm test` 检查本地 API 和数据规则。
- `npm run test:e2e` 检查本地双账号交互回归。
- `npm run build` 后运行 `npm run test:showcase`，用实际构建检查展示模式、分区榜、分享直达和写入拒绝。
