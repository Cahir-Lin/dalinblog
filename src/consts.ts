// 全站基础信息配置 —— 修改这里即可同步更新网站标题、简介、链接与项目卡片

export const SITE_TITLE = "Cahirlin's blog";
export const SITE_DESCRIPTION = "welcome to my blog!";
export const SITE_AUTHOR = "Cahirlin";
export const GITHUB_URL = "https://github.com/Cahir-Lin";

export interface ProjectItem {
	name: string;
	description: string;
	href: string;
	tag: string;
}

export const PROJECTS: ProjectItem[] = [
	{
		name: "Cahirlin's blog",
		description: "基于 Astro 与 Cloudflare 部署的极简博客",
		href: "https://dalinblog.cahir.workers.dev",
		tag: "Astro",
	},
	{
		name: "LibreTV",
		description: "轻量在线影音聚合与个人收藏页",
		href: "https://libretv.cahir.workers.dev",
		tag: "Workers",
	},
];
