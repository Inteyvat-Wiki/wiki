# 资源来源与许可

核验日期：2026-10-31。项目自己的维护署名使用 Inteyvat-Wiki；第三方资源保留实际作者及原始许可声明。

## app/assets/icons/sparkle.svg

- 图标：Glyphs 的 `sparkle-bold`，作者 Goran Spasojevic。
- 本地首次引入：[10f208847683276e04a906c30157a24280082244](https://github.com/Inteyvat-Wiki/wiki/commit/10f208847683276e04a906c30157a24280082244)，2026-03-08。
- 核对证据：[Iconify 固定提交中的 glyphs.json](https://github.com/iconify/icon-sets/blob/8184db701496a11ea65ed2f6c1e7214c4c9a5c6f/json/glyphs.json) 的 `icons.sparkle-bold.body` 与本地 `<path>` 完全相同，viewBox 为 80×80；本地仅调整根部尺寸并添加 title。
- 原项目：[gorango/glyphs，提交 771993addf00d5a7080fadb763f0da72ddc0f716](https://github.com/gorango/glyphs/tree/771993addf00d5a7080fadb763f0da72ddc0f716)。README 将 MIT 许可署名为 Goran Spasojevic，`packages/svg/core/components.json` 中 sparkle 的 bold 变体 ID 为 `3563:70249`。不能把聚合图标仓库自己的许可替代原图标许可。
- [原始 MIT 许可](https://github.com/gorango/glyphs/blob/771993addf00d5a7080fadb763f0da72ddc0f716/license) 的版权行本身仅为 `Copyright (c) 2018`；副本原样保留，不擅自补改。作者在本说明中另行记录。
- 完整许可副本：[public/licenses/glyphs-MIT.txt](public/licenses/glyphs-MIT.txt)，网站对应路径 `/licenses/glyphs-MIT.txt`。应与包含此图标的部署产物一同提供。
- 许可副本 SHA-256（CRLF 统一为 LF）：`9ea8a12deea1b232d639881e35b0540f8678315ebcc27053a9d8359bd78ad040`。
- 当前证据确认图形与 Glyphs 匹配，不声称已确认最初下载网站、下载时间或经由哪一个聚合服务取得。

## 网站图标与首页标志

- 当前采用 [Inteyvat 图标 v2](design/inteyvat-icon-v2/USAGE.txt)，设计记录日期为 2026-11-01。主图和小尺寸 favicon 是在项目方选定的概念图上通过图像生成工具改绘的两个版本；原图、生成提示词和校验值随设计稿保留。
- 部署文件直接复制已导出的尺寸：`favicon.ico`、`favicon-96.png` 用于浏览器图标；`inteyvat-256.png` 用于首页和站点清单，`inteyvat-180.png` 用于 Apple 触控图标，`inteyvat-512.png` 用于站点清单的大图标。
- 这些图标未记录为从游戏资源提取或从其他 Wiki 下载。AI 生成不保证存在可主张的独占版权，也不保证不涉及第三方权利；软件代码的 MIT 声明不自动解决这些问题。
- 旧版 `public/favicon.svg` 不再部署；其首次引入与项目方提供的来源记录可在 Git 历史中查阅。

## 后续维护

新增图标、字体或图片时记录来源、准确版本/提交、适用条款及修改情况。保留第三方原始许可和必要版权声明；不要为统一组织署名而修改它们。本文和单个图标许可并非全部前端依赖的完整声明清单，浏览器代码和服务端部署产物仍需逐次检查。
