# 山间信号

一个用 Markdown 写作的中文学习博客，基于 Vue 3、VitePress 和 Teek。自定义首页与阅读页，使用 Teek 的文章索引、日期排序和 Markdown 扩展。编译后是静态网页，无需配置数据库。

## 在 Windows 打开博客

安装 Node.js 22 或更新版后，双击根目录下的 **启动博客.cmd**。它会检查写作依赖、编译本地编辑器并打开博客。第一次安装依赖需要联网。写作时保持窗口打开，用 Ctrl+C 停止服务。

## 创建账号和切换博客

打开[本地博客](http://127.0.0.1:5173/)，点右上角的 **登录 / 注册**。登录后这里会显示 **写作后台**。窄屏上这两个入口分别显示为人像和铅笔图标。也可以直接打开[登录入口](http://127.0.0.1:5173/admin/)。端口被占用时，使用启动窗口显示的地址。

1. 首次打开时，点 **创建站主账号**。请由原博客的主人先完成这一步。这个账号沿用原站地址、现有文章、草稿、回收站和个人资料。没有预设密码。
2. 在文章管理页右上角点 **退出**，再点 **注册新账号**。用户名可用 2 至 24 位中文、英文、数字、短横线或下划线，英文不区分大小写。密码为 8 至 128 个字符，请妥善保存，目前没有自助找回功能。
3. 新用户从空白博客开始。点 **个人资料** 设置站名和头像，点 **查看博客** 打开自己的主页。浏览别人的博客时，点右上角的 **我的博客** 可以返回自己的主页。例如用户名为 `xiaolin` 的博客地址是 `http://127.0.0.1:5173/u/xiaolin/`。用户名也是公开网址的一部分。
4. 同一浏览器的标签页共享登录状态。切换前请保存当前编辑内容。需要同时使用两个账号时，可以用两个独立浏览器配置文件。

访客无需登录即可阅读已发布的文章。搜索、标签、分类和归档只列出当前博客的公开内容。每个用户只能管理自己的博客，站主也无法从后台查看其他用户的草稿或回收站。

## 在浏览器里写文章

1. 登录写作后台，确认当前账号和站名。
2. 点 **写文章**，填写标题和正文。支持可视化排版、代码块、表格、Markdown 源码模式。正文框中按 Ctrl+V 可粘贴截图，也可以拖入图片或点 **插入图片**。支持单张不超过 8 MB 的 PNG、JPEG、WebP 和 GIF 文件。
3. 在文章设置中选分类、日期、封面，输入标签后按回车或逗号。摘要留空时将从正文开头提取。
4. 点 **保存草稿** 或按 Ctrl+S。草稿不会出现在博客中。修改已发布文章时也可存草稿，公开版本会保留到下一次发布。
5. 点 **发布到本地博客**，再点 **查看文章**。后台自动生成 Markdown 文件，更新本机首页、分类、标签和搜索索引。这个操作不会推送到 GitHub。

**管理内容**　点文章标题或铅笔图标继续编辑。删除需要确认，之后可在 **回收站** 恢复。恢复已发布文章会让它重新出现在本地网站上。个人资料页可改昵称、站名、简介、首页文字、头像、横幅和 GitHub 主页。站主的自我介绍长文仍在 `docs/about.md` 编辑，其他用户的关于页使用个人资料。

## 本地数据和登录方式

| 数据 | 保存位置 |
| --- | --- |
| 站主的公开文章、资料、图片 | `docs/posts`、`docs/.vitepress/profile.json`、`docs/public/images` |
| 站主的草稿、回收站、待发布图片 | `.studio/drafts`、`.studio/trash`、`.studio/uploads` |
| 其他用户的全部博客数据 | `.studio/blogs/<随机账号 ID>/`，每个账号有独立的 `docs` 和 `.studio` |
| 账号和会话记录 | `.studio/auth/`，其中 `owner.json` 对应原站站主 |

备份时同时保存 `docs` 和 `.studio`，将备份放在受保护的位置。`.studio` 已被 Git 忽略，里面有其他用户的文章和账号信息，请勿删除或提交。已发布的图片在删除文章后仍保留，以免其他文章或恢复的文章缺图。

[登录模块](studio/accounts.mjs) 为每个密码生成随机盐，使用 scrypt 保存密码哈希。登录后，浏览器用 HttpOnly、SameSite=Strict Cookie 携带随机会话令牌。服务器按令牌的 SHA-256 摘要查找会话，12 小时后失效，退出时立即撤销。[后台服务](studio/server.mjs) 核对请求来源和会话，按登录账号选择数据目录，并检查标签页是否还属于当前会话。[个人主页服务](studio/public.mjs) 只读取发布目录里的文章和图片。

**使用范围**　登录和多用户博客随本机开发服务启动。它们只在这台电脑上使用，不能阻止可直接访问项目文件的电脑用户读取数据。请勿把开发端口转发至公网。静态构建和 GitHub Pages 只包含站主的公开博客，不包含登录服务或其他用户的博客。

## 用命令启动

也可以在项目目录的 PowerShell 中运行以下命令。

```powershell
npm.cmd ci
npm.cmd run docs:dev
```

按终端中显示的地址访问。用 Ctrl+K 或 / 打开搜索，右上角切换深浅色。首页的两个视图按钮可以切换文章列表和网格。

## 站主的资料和主题文件

| 要改的内容 | 在哪里修改 |
| --- | --- |
| 昵称、站名、个人简介、插画和 GitHub 链接 | 写作后台 → 个人资料，或 [profile.json](docs/.vitepress/profile.json) |
| 关于我的正文 | [about.md](docs/about.md) |
| 文章内容 | [docs/posts](docs/posts) |
| 插画、头像和文章封面 | [docs/public/images](docs/public/images) |
| 可下载的文件 | [docs/public/files](docs/public/files)，列表在 [Reader.vue](docs/.vitepress/theme/Reader.vue) 的 downloads 中 |
| 栏目和主导航 | [blog.ts](docs/.vitepress/theme/blog.ts) |
| 颜色、布局和手机样式 | [style.css](docs/.vitepress/theme/style.css) |
| 站点设置、中文搜索 | [config.mts](docs/.vitepress/config.mts) |
| 评论开关 | [comments.ts](docs/.vitepress/comments.ts) |

站名“山间信号”、昵称“Long”、自我介绍和六篇带日期的文章都是示例。上线前请改成你愿意公开的资料。图片用内置 imagegen 生成，[文件和提示词](cover-prompts.md) 已归档。封面只用来说明主题，文章中的硬件示例没有上板实测。

## 手动编写 Markdown

在 `docs/posts` 中新建 UTF-8 编码的 `.md` 文件，建议用短英文文件名，例如 `uart-start.md`。复制下面的内容，按需修改。日期用引号包起来。

```md
---
title: "串口调试的第一步"
date: '2026-12-12'
category: 学习笔记
tags: [STM32, 串口]
description: "记录串口参数设置、收发验证和常见问题。"
---

## 准备工作

在这里写正文。
```

- `category` 选用“学习笔记”“硬件设计”“项目实战”“技术随笔”之一。首页、归档、分类统计、标签和搜索索引在构建时自动生成。
- 文章标题由页面展示，正文从二级标题开始，二级标题会进入文章目录。
- 自定义封面时，先放入 `docs/public/images`，然后在头部加上 `cover: /images/uart.webp`。省略时使用山湖插画。
- 修改正文可直接预览。新建、删除文件或修改文章头部后，如果列表还没更新，重启开发服务以刷新 Teek 索引。
- 所有放入 `docs` 的公开内容都有可能进入发布产物。草稿、Wi-Fi 密码、令牌和不公开的图纸请保留在项目之外。

## 构建和预览

```powershell
npm.cmd run docs:build
npm.cmd run docs:preview -- --host 127.0.0.1 --port 4173
```

预览地址为 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。静态文件在 `docs/.vitepress/dist`。修改源码后重新构建，重启预览服务使新资源生效。

## GitHub Pages

项目已附带[发布工作流](.github/workflows/pages.yml)。准备公开时，将源码推送到你选定的 GitHub 仓库，进入仓库的 **Settings → Pages**，在 **Build and deployment → Source** 中选 **GitHub Actions**。可以在 **Actions → Publish blog to GitHub Pages** 手动运行一次。随后推送到 main 或 master 分支会重新构建。仓库未启用 Pages 时，工作流跳过发布。

工作流从 Pages 配置读取站点路径，同时适配域名根目录和仓库子目录。发布使用 GitHub 为任务签发的临时凭证，不用把个人令牌写进仓库。使用本地后台写完文章后，提交并推送相应的 Markdown、资料和图片即可更新已配置的 Pages 站点。

## 可选评论

默认关闭，不会加载评论脚本。需要评论时，在公开仓库启用 Discussions，安装 Giscus 应用，然后在 [Giscus 配置页](https://giscus.app/zh-CN) 选择仓库和讨论分类。把生成的四个公开值 `repo`、`repoId`、`category`、`categoryId` 填入 [comments.ts](docs/.vitepress/comments.ts)，将 `enabled` 改为 `true` 并重新构建。读者点击“加载评论”后才会连接 Giscus。评论按页面路径对应，文章发布后尽量保留文件名。
