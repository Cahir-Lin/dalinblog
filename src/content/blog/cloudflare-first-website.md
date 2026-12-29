---
title: '用 Cloudflare 免费搭好我的第一个网站'
description: '记录从零部署 Astro 极简博客、修改 workers.dev 子域名到配置整站密码的过程。'
pubDate: '2026-12-29'
tag: '折腾'
---

今天把 **Cahirlin's blog** 正式搭起来了。整个过程比想象中简单，而且完全免费。

## 部署思路

1. 在 Cloudflare 控制台进入 **Compute → Workers & Pages**，创建一个新的 Astro 项目模板。
2. 绑定 GitHub 私有仓库，以后每次修改内容并提交，Cloudflare 都会自动构建部署。
3. 把账号默认子域名改成自己喜欢的 `cahir.workers.dev`，开启 `Production` 访问地址即可。

## 整站固定密码保护

这个站点已经在 Worker 层接入了极简密码门禁，密码不会写进代码仓库里：

- 打开 Cloudflare 控制台 → 进入 `dalinblog` → **Settings** → **Variables and Secrets**
- 添加一个类型为 **Secret** 的变量，名称填 `SITE_PASSWORD`，值填你想设置的固定密码
- 保存后立即生效：访问首页、文章、图片都会先看到极简密码验证页，输入正确后 **30 天**内免重复输入
- 以后想**修改密码**直接编辑这个 Secret；想**恢复公开访问**，删除它即可

## 写作新文章

在 `src/content/blog/` 目录下新建一个 `.md` 文件，开头写好标题、简介、日期和标签就行：

```markdown
---
title: '我的新文章'
description: '一句话简介'
pubDate: '2026-12-30'
tag: '随笔'
---

这里开始写正文。
```
