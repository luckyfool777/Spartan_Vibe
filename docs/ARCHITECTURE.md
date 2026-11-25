# Spartan Vibe：当前架构与数据说明

## 为什么沿用 UI、补本地 API

现有 React + Vite + Tailwind 页面和组件可复用。原型的主要障碍是所有账号共用浏览器数据。现在把共享数据放进本地 Node API 和 SQLite；页面只通过 `src/api.ts` 请求数据。这样无需云账号即可验证两个独立账号的完整流程，也能逐层解释代码。

```text
React UI → AppContext → api.ts → /api/* → Node HTTP → SQLite
                 ↑                         ↓
           loading / error            validation / permissions
```

Node 24 的内置 SQLite 在当前运行时会输出 experimental 提示。此选择适用于本地单进程开发，版本要求固定在 README；后续如迁移托管数据库，优先替换后端存储实现，保留 UI/API 边界。参考 [Node SQLite 文档](https://nodejs.org/api/sqlite.html) 和 [Node Crypto 文档](https://nodejs.org/api/crypto.html)。

## 表及关联

| 数据 | 表 | 关键约束 |
| --- | --- | --- |
| 应用账号 | `users` | 用户名唯一，密码保存 scrypt hash，注销时匿名保留公开内容 |
| 登录会话 | `sessions` | 数据库存 token hash，浏览器使用 HttpOnly 和 SameSite cookie，HTTPS 模式增加 Secure |
| 邮箱操作 | `account_tokens`、`account_mail_requests` | 只存 token hash，限时单次消费，重设密码撤销旧会话 |
| 分区与主动兴趣 | `categories`、`interests` | 每个账号对每个分区一条兴趣记录 |
| 帖子 | `posts` | 服务端从会话决定作者；Category 与 Type 独立；UTC 时间 |
| Poll 选项 | `poll_options` | 选项绑定帖子、固定显示顺序 |
| Poll 票 | `poll_votes` | `(post_id,user_id)` 唯一；复合外键限制选项属于该投票 |
| 固定评分对象、分数与话题参与 | `rating_subjects`、`ratings`、`rating_activity` | 分数按对象和账号唯一，话题记录实际从哪里提交，重复提交同分不刷新参与时间 |
| 帖赞 | `post_votes` | 与 Poll 票分离；每账号每帖一条方向记录 |
| 评论及回复 | `comments`、`comment_votes` | 评论归属帖子；回复须属于同一帖子，嵌套有限 |
| 收藏 | `saved_posts` | 每账号每帖唯一 |
| 参与基础数据 | `participation` | 每账号、帖子、参与类型记录最近有效参与时间 |
| 举报 | `reports` | 同账号同内容最多一条未处理举报。已审保留决定、时间、审核员和内部备注 |
| 图片 | `uploads` + 私有数据目录的 `uploads/` | 保存所有者、MIME、大小和服务端生成的文件名。帖子和头像引用同源媒体地址 |

Rating 话题通过 `posts.rating_subject_id` 关联目录。分属不同话题的同一对象共享平均分和人数。评分投稿的真实话题参与记录用于全站和周榜，与同话题的评论和投票通过账号去重。目录由本地固定样例提供。

## 核心流程

1. 账号 A 通过注册或密码登录获得服务器会话。
2. UI 提交标题、分区、正文和选项。服务端检查后，以事务写入帖子和选项。
3. 账号 B 的独立会话读取同一数据库，从 API 得到自己的 `userVotedOptionId`。
4. B 提交选项。服务端检查登录、截止时间与选项归属，以唯一键新增或替换一票。
5. 重复提交同一选项不新增票，也不制造新的参与时间。改票更新原记录，总票数不增加。
6. 写接口返回已保存的帖子/资料，UI 立即合并；再刷新全站快照。后台每十秒及窗口重新获得焦点时读取更新。后续可按需要替换实时机制。

客户端只能提供操作输入，不能决定 author、votes、userId、管理员身份或总数。删除在 API 检查作者，不能只依赖前端按钮隐藏。SQL 数据参数化；请求大小受限，写操作检查 Origin，登录有基本尝试节流。

## API 表

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/api/health` | API 健康状态 |
| GET | `/api/session` | 当前会话，无会话时 user 为 null |
| POST | `/api/auth/register`、`/api/auth/login`、`/api/auth/logout` | 应用账号和会话 |
| GET | `/api/state` | 当前账号看到的共享帖子、分区、个人状态 |
| GET | `/api/browse` | 访客可读的帖子、分区和评分汇总 |
| GET / POST / DELETE | `/api/posts/:id` / `/api/posts` / `/api/posts/:id` | 读取、创建、作者删除 |
| PATCH | `/api/posts/:id` | 作者编辑，字段范围按帖子类型限制 |
| POST / GET | `/api/uploads` / `/api/media/:id` | 已激活账号上传，所有者或有公开引用的图片可读取 |
| PUT | `/api/posts/:id/poll-vote` | 幂等地设置当前选项 |
| PUT | `/api/posts/:id/rating` | 幂等地设置对象的 1–5 整数评分 |
| PUT | `/api/posts/:id/vote` | 设置帖赞方向：-1/0/1 |
| POST | `/api/posts/:id/comments` | 评论或回复 |
| PUT | `/api/posts/:id/comments/:cid/vote` | 评论赞 |
| PUT | `/api/posts/:id/saved` | 幂等设置收藏布尔值 |
| PUT | `/api/interests` | 设置当前账号主动兴趣分区列表 |
| PATCH | `/api/profile` | 更新当前账号显示名称、简介和头像字符 |
| POST | `/api/posts/:id/reports` | 举报话题或该话题下的评论 |
| GET / PATCH | `/api/moderation/reports` / `/api/moderation/reports/:id` | 审核员读取队列、隐藏或驳回 |

成功返回结构化 JSON。失败返回 `{ error, code? }`。未登录 401、越权或尚未激活 403、不存在 404、关闭投票或冲突 409。可选邮箱模式将链接写入私有 outbox，验证和重置使用 POST 消费链接。

## 当前规则边界

- 新帖默认三天截止，可选一、三、七天，是本批可运行的暂定范围；不冒充最终 FR。
- `participantCount` / `weeklyParticipantCount` 是供后续排名使用的基础值。按 Poll / Comment 参与账号去重，改票视为有效新参与、相同选项重发不视为新参与；尚无 Rating 参与。
- 周榜按最近七天不同参与者计数，同分按发布时间倒序。删除评论后从保留评论重新汇总参与时间。
- Newest、Most upvoted、Popular、This week 和 For you 共用同一组主题数据。For you 以兴趣分区的周榜和全站热榜交替去重。
- 图片上传检查格式和大小。未发布的文件仅上传者可读，发布到可见话题或保存为当前头像后可公开读取。隐藏或移除唯一公开引用会收回公开访问。旧版 HTTP(S) 图片地址仍可显示。
- 当前全量读取适合小型课程项目数据，规模扩大后再分页和减少聚合查询。
- 默认账号用用户名和密码注册。可选的本地邮箱模式要求 `@sjsu.edu`，邮箱验证只确认地址控制权。正式邮件发送待配置。
- Render 演示使用独立临时数据库和 HTTPS。样例人物仅用于展示内容，访客要参与需注册自己的演示账号。服务重启时重建样例。
