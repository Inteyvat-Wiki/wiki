# Inteyvat-Wiki

原神文本与资料研究站点，由 Inteyvat-Wiki 组织维护。项目代码采用 [MIT 许可](LICENSE)，原始作者与贡献记录保留在 Git 历史中。游戏文本、图片及其他第三方内容不因代码许可而获得再授权，来源与许可边界见 [NOTICES.md](NOTICES.md)。本项目为非官方社区项目，不代表游戏权利人。

服务端为独立的 [wiki-server](https://github.com/Inteyvat-Wiki/wiki-server) 子模块，应保留其许可证与署名说明。

随附图标及 favicon 的来源记录见 [ASSETS.md](ASSETS.md)。

## 页面正文与搜索范围

`shared/text_fields.ts` 按 API 的**返回结构**声明详情、列表和地图中的文字字段。新增可展示的标题、描述或正文时，在相应声明中登记；数组自动遍历，按 ID 存放的字典使用 `'*'`。类型、分类标签、资源路径、数值和章节组自身的名称均不登记。不要在接口里对同一字段再次调用 `process_text`。

服务端先完成角色参数、内联引用等专有转换，再按声明替换文字。搜索消费者可以对**已渲染的结果**调用 `visit_text_fields(result, item_text_fields[category], (text, path) => …)`；列表改用 `page_text_fields`，地图用 `map_text_fields`。回调拿到的是显示字段及其具体位置，不是已去除 HTML 的索引词。不要对返回值做第二遍标记替换。

### 搜索页面与可分享的命中位置

左侧导航并列提供“全站搜索”和“在本页查找”（仅详情页及地图可用）。“全站搜索”打开独立搜索页，输入框和结果均在正文区，网址可分享，例如 `/search?q=胡桃`。“在本页查找”在左栏展开，手机使用导航抽屉；点击“导航”可返回目录。详情页可直接使用 `?q=胡桃#hit=2`：`hit` 从 1 开始，按非重叠的文本出现次数计数，而不是字段数。`q` 参与服务端查询，片段只用于浏览器定位；切换命中或章节锚点（如 `#skills`）不重新请求详情。刷新链接仍定位到同一处。多个成员依页面目录顺序排列，每个成员内依 API 声明的路径顺序。全站结果链接会优先定位到索引给出的对象和字段，跳转前用字段内序号解析整页序号，不使用个性化下标。普通搜索链接跟随读者设置的主角（未选择时用空），差异弹窗中的链接显式固定对应主角。

前端按每个对象的 `match_paths` 精确读取字段，在已经安全解析的文字节点上生成 `<mark>`，不修改 API 返回值或可复制的原文。跨格式的同一处匹配共用一个定位标记。未挂载的条件分支以带上下文的摘录定位，不改动对话选项。富文本按白名单渲染，未知标签作为文字，危险元素不渲染；已经转义的文字不再解释为 HTML。

### 服务端搜索

页内查询仅在条目详情、地图场景详情和地图记录 API 上匹配 `q`；目录 API 的显示字段仍照常渲染，不产生搜索命中，例如 `/api/task/like_melting_snow?lang=zh_hans&q=判罚之钉`。不传查询、字面查询为空白或未命中时不附加匹配信息；命中对象额外返回 `match_paths`，例如 `[["talks","3","dialogs","12","content"]]`。字典键是字符串，数组下标是数字；每个字段在 `match_paths` 中只出现一次，对应的 `match_texts` 是可见纯文本。`matches` 按每一次命中返回 `{path,start,end}`；所有区间均以本次返回的可见文本为基准，使用从 0 开始的 Unicode 码点，左闭右开。分组页面的每个成员分别查询，路径相对于各自的对象。若名称替换改变了命中字段，还会返回对应的 `match_templates`（`null` 表示与显示文字相同）。页内查询不受前端折叠和任务条件筛选影响。

全站接口：`GET /api/search?q=胡桃&lang=zh_hans`。可选 `category`（导出类型或 `map`）、`traveller=aether|lumine`（不传则使用 `settings.traveller`，未设置时用空）、`limit`（默认 20，最大 100）和 `offset`。默认查询是忽略大小写、统一 Unicode NFC 和空白的**字面子串**；单个汉字也能查，最多 128 个 Unicode 字符。搜索文字不包括 HTML 属性、内联链接的目标 ID、类型或章节组标题。

详情、地图场景和记录、全站（含差异视图）及 `/api/search/locate` 都用 `regex=1` 开启 RE2 风格的正则，例如 `/search?q=胡%5B桃%5D&regex=1`。正则区分大小写，保留首尾和连续空白，不支持反向引用或环视；`{#0}`、`{#1}`、`{#2}` 各视为一个原子。只返回非空命中，区间仍为显示文本上的 Unicode 码点。语法错误返回 400；没有必需字不等于过宽，全站查询超出候选、字符或命中等预算时才返回 422，可缩小表达式后重试。

全站搜索会独立请求另一主角（`view=differences&traveller=…`）。此视图在分页前按页面、来源对象种类、ID 和字段路径比较，返回仅一位主角命中的字段，每条带上对应的 `variants`；优先列出请求指定的主角。两位都命中同一路径时不比较文案、区间或次数。差异弹窗独立分页，不影响主结果。

两种查询的 `results` 按页面合并，标题完全匹配、标题包含、正文包含依次优先；用 `hasMore` 翻页。每页返回 `href`、`category`、`pageId`、`name` 和完整的 `fields[]`。每个字段包含 `kind`、`objectId`、`path`、`text`、所有非重叠命中的 `ranges[]`（显示文本上的 Unicode 码点半开区间）和 `variants`（1 男主、2 女主、3 两者）。`limit` / `offset` 以页面计数，不截断已返回页面内的字段或命中。同一字段相邻的命中可共用一段预览，每个高亮分别链接到其出现位置。全站索引仅收录成员详情（`item`）、地图场景详情（`scene`）和地图记录详情（`record`）。目录行和场景列表只用于发现页面、显示结果标题和生成链接，不构成命中；详情中出现的同名文字仍可搜索。页内搜索及其命中编号遵循同样的范围。地图记录如无可定位坐标，链接退回地图首页，仍返回记录 ID。全站查询用 `{#0}`、`{#1}`、`{#2}` 指代旅行者、流浪者、小家伙（URL 中的 # 须编码）。结果的 `text` 和 `ranges` 按请求设置展开和换算；搜实际名字只匹配索引中的字面文本。页内查询遵循完全相同的规则：在模板中匹配，再代入名称并换算区间。不同读者打开同一链接，命中序号和字段不变，显示文字和下标可以不同。在默认字面模式中，两处均拒绝不属于完整占位符的花括号和 #。全站链接点击时先请求 `/api/search/locate`：以来源对象、字段路径和字段内的第几次命中（`occ` 从 1 开始）精确查找，再生成最终 `#hit=N`，组页会计入所有成员。

运行环境使用 Node.js 24（内置 SQLite FTS5）。不可变数据发布成功后后台调用实际展示 API，全量遍历中英目录、成员和地图；两种主角各查一遍，三个自定义名称分别传入上述固定占位符。SQLite 以单字和相邻双字倒排选候选，再做原串匹配。同一句共用一条文本记录，不合并其页面、字段或主角出处。派生文件放在 `<WIKI_DATA_ROOT>.search/`，不上传；请给服务用户写权限，并为旧索引和重建中的新索引同时预留磁盘。首次构建完成前全站接口返回 503，页内查询不依赖索引。重建期间或失败时可继续提供同一搜索格式的上一批数据，不兼容的旧索引须重建，全站响应的 `indexRelease`、`stale` 标明状态。

管理端 `GET /api/admin/search` 查看当前版本、索引版本和本进程任务状态；`POST /api/admin/search` 请求异步重建（202），均沿用上传接口的 Bearer token。发布通知之外每 30 秒检查一次，支持服务重启和其他进程发布；`WIKI_SEARCH_AUTO=0` 可关闭自动任务。**直接覆盖本地旧式数据目录没有发布完成信号**，应在导出完全结束后手动触发重建，期间不要再写入。变更字段声明或语言资源会使旧索引过期；若修改替换、分词或索引语义，递增 `SEARCH_VERSION`。

回归：`npm run test:search` 验证字段、Unicode 和倒排查询；`npm run build` 后运行 `npm run test:search:production`，使用独立的临时数据验证完整 HTTP 流程，不修改正式数据。已配置 Playwright 和 Chromium 时，加 `-- --browser` 验证搜索表单、错误恢复及命中链接的实际跳转。

## 共享数据协议

Wiki 在读取带语言的导出 JSON 时，先用请求语言的 Vue i18n 解析完整值
`{"$t":"exported.book.collection"}`（可带命名参数 `params`），再校验文档并沿用原有的游戏文本渲染。
界面和导出文案都在 `i18n/locales/<语言>.json`，按用途分组，通用标签归入 `common`。简中和英文是完整界面语言，其他语言只维护已有的游戏文本补充。
`exported.*` 是数据协议标识，不是任意界面词条的路径；新增导出文案时，请在 `shared/export_i18n.ts` 已开放的分组下添加，或显式登记协议键与词条的对应关系。上传校验使用同一解析器，不改动发布文件。
普通字符串从不运行翻译表达式：原文里的 `$t("a.b")` 仍是文字，`{NICKNAME}` 等只由游戏标记处理器解释。

Wiki 与 wiki-data 共同使用 [`@inteyvat-wiki/wiki-contracts`](https://github.com/Inteyvat-Wiki/wiki-contracts)，维护已转换的文档、页面响应、对话和基础校验，不包含游戏原始数据。代码依赖使用明确版本的 `@inteyvat-wiki` npm 包，不要求源码仓库相邻或消费方先构建共享包；发布包包含产物，server 子模块使用主仓库安装的依赖，无需单独安装。纯公共类型直接从包导入，本地 types 仅保留扩展与语义适配。

当前首批版本尚未正式发布到 npm：维护者使用 wiki-data 仓库的 `npm run packages:local -- --help` 所述显式打包配置，提供源码位置并生成真实 tarball，通过本地包/registry 流程验证与安装，不链接源码、不发布远端。普通消费方不需要同级 clone/build；正式发布后按锁文件执行 `npm ci` 即可。未发布前的本地包验证不能视为公共 registry 已可下载这些版本。

纯转发的旧类型文件已移除；`app/types` 与 `shared` 仅保留实际适配及展示逻辑。原始键映射仍在 wiki-data。普通内容通过公共包 `registry` 将栏目绑定到导出文档、列表和展示响应，地图与菜单维持独立协议。JSON 读取首先返回 unknown；服务端 `content_boundary` 检查容器、基础页面及部分语义字段，并明确保留对可信导出文档的内部信任边界，不能视为完整深层校验。

常规验证为 `npm run typecheck`、`npm run test:misc`、`npm run typecheck:misc`、`npm run typecheck:content` 和 `npm run build`。后两项使用 Vue 类型检查器，包含目录组合、错误泛型、未校验 JSON 等编译期反例。服务端与共享代码也可分别用 `tsc --noEmit -p .nuxt/tsconfig.server.json` 和 `tsc --noEmit -p .nuxt/tsconfig.shared.json` 检查；先执行 `nuxt prepare`。

`npm run check` 是不依赖游戏导出的统一入口，包含应用、服务端、共享代码与检查脚本的类型检查，以及内容读取、地图、装扮、完整上传的合成数据回归。`test:misc` 仍用于核验本地正式数据，不作为无游戏输入环境的前提。

内容详情每次读取一份当前 ID 索引，不再跨请求永久缓存；新增和删除条目无需重启才能识别。认证完整上传通过不可变 release 和原子指针切换生效，整次服务端响应固定同一数据版本，避免多文件读取混用新旧文件。

内容 API 通过 `x-inteyvat-data-release` 响应头标记本次读取的批次，不接受客户端指定文件路径或历史批次。普通详情与归档合并页在读取目录、别名和组成条目时核对同一批次；切换发生在这些请求之间时，整页重新读取，最多尝试三次，持续更新则返回可重试错误。章节/任务页的关联任务目录也在同一读取范围内。普通 404、无效数据及缺失批次标记不会静默降级；并发打开的页面各自持有读取范围。尚未通过上传发布的旧目录标记为 `legacy`，原地修改没有不可变批次保证；异步内联预览、地图切换和图片请求仍各自读取当前批次，不属于整页事务。

界面翻译独立于游戏 TextMap；`npm run test:text` 校验各语言界面的键与插值参数一致，避免新增页面仅补一种语言后显示原始翻译键。游戏文本缺少译文时不从另一语言伪造对应内容。

## 前端组件约定

- 图鉴卡片列表使用 `AvatarDirectoryGrid` 生成当前语言的详情链接；卡片由类别提供，不使用空卡位撑布局。需要筛选栏的页面使用 `AvatarDirectoryLayout`。
- 每个资料目录都提供 `DirectorySearchInput`。图鉴目录通过 `AvatarDirectoryLayout` 统一展示，默认按名称搜索；其他目录按标签说明匹配对应字段的纯文本。独立目录的关键词放在 `search` 查询参数里，与当前分类筛选取交集；未带参数访问时才恢复记住的分类。这与全站搜索及页内查找无关。
- 档案、杂项、装扮等分类目录使用 `DirectoryListFrame` 放置标题、搜索和筛选。装扮直接展示筛选后的全部条目，不分页。需要分页的独立目录共用 `PagedDirectoryGrid`：URL 只记录筛选条件，不记录页码或每页条数；分享链接从第一页开始，从详情返回则按当前浏览历史中的卡片 ID 恢复。列表通过 `useDirectoryPages` 加载时，语言或类别变化会丢弃旧响应。
- 单张详情图用 `EntryImagePreview`；需要多图选择、缩略图及按图调整宽度时使用 `ArchiveGallery`。短信息仍放在描述区，正文与对话保留各自的阅读组件。
- 桌面侧栏、移动抽屉和主页使用 `app/utils/site_navigation.ts` 中的同一份栏目清单。站标返回首页，设置与语言固定在导航底部。分类筛选、图集比例、条目密度和正文内容由页面决定。

列表外层使用 `directory-surface`，列表使用 `directory-grid`。按内容选 `data-grid`（如头像 `avatar`、方图 `gallery`、图文 `media`、长文 `text`），最小卡宽和间距统一维护在 `app/assets/styles/directory.css`。网格按扣除导航和筛选栏后的实际宽度自动增列；末行和少量搜索结果不拉伸。图片缺失只影响卡内呈现，不改变列数。分页按实际列数保留整行，改变窗口宽度时仍显示原先定位的条目，不另外维护屏幕断点。

页面标签标题由应用外壳统一设置。栏目名随语言切换；详情通过 `useEntryTitle` 提供正式名称，分组条目取目录名。已知目标名称的链接使用 `useEntryLink`：名称只附在当前浏览器的导航记录中，不改变可复制的 URL。详情未加载时用匹配当前语言、路径的预填名；新标签页或直达链接没有预填时显示栏目名。正文仍由原有富文本组件渲染。

普通页面使用浏览器文档滚动；地图独占视口，菜单、对话面板等局部区域可以独立滚动。详情页将实际存在的章节及其稳定 ID 传给 `PageSections`。目录点击更新 URL，阅读滚动只更新高亮；直达与历史恢复由 `app/router.options.ts` 处理，不在各页再调用 `scrollIntoView`。固定页眉的留白以 `--page-inset` 为准。

## 开发说明（Nuxt starter）

### 数据目录（开发与 Node 生产服务）

`WIKI_DATA_ROOT` 是服务端 JSON 与 `/images/**` 的同一个数据根目录。支持绝对路径；相对路径固定相对于构建时的 Wiki 项目根目录，不相对于启动命令的工作目录或 `.output/server`。未设置或为空时使用现有的 `Wiki/data`，不会探测相邻 wiki-data 仓库。

例如在 PowerShell 中设置 `$env:WIKI_DATA_ROOT = 'D:/exports/wiki'` 后运行 `npm run dev`，或运行 `node .output/server/index.mjs`。目录应包含 `common/`、`zh_hans/`、`en/`、`images/`。让生成器直接输出到同一目录即可，无需人工移动数据。

此变量在服务进程运行时读取，不会在构建时固化数据目录。生产产物移动到其他机器时，请在启动前设置该机器上的绝对路径；未设置时，兼容默认值仍指向构建时的 Wiki 项目目录。改变启动环境后需重启服务。

图片通过只读文件路由提供，不再由 Nitro `publicAssets` 复制到 `.output/public/images`；JSON 与图片会一起使用当前配置，新增图片无需重建。此配置针对带 Node 服务的开发/生产运行，不提供纯静态托管的数据发布。不要让反向代理另行提供旧的 `/images` 副本。目录路径属于私有服务端配置，不进入前端数据协议。

服务端仅接收已转换的完整 Wiki 数据，不提取游戏原始数据。设置随机 32 字节编码成的 64 位小写十六进制 `WIKI_UPLOAD_TOKEN` 后，受保护的 `GET /api/admin/data` 返回当前 release 与上传限制，`POST /api/admin/data` 接收完整二进制数据包。未配置密钥即禁用（503）；密钥只通过 Bearer 请求头提交，不放进 URL、Cookie 或前端配置，浏览器 Origin 被拒绝。POST 必须携带 GET 得到的 `x-wiki-base-release`（首次为 `none`），缺失 428、冲突/并发 409。完整文件哈希、共享契约、JSON/PNG、32 字节完成尾标及 EOF 全部通过才切换。

管理状态位于同级 `${WIKI_DATA_ROOT}.publish`，不污染原导出目录或图片目录。第一次发布前仍读原目录；首次空部署只需安全且已存在的父目录，不必手工复制/创建数据目录。发布后读选中 release，修改原目录不再自动激活，必须重新发布。原数据与旧 release 保留，同 manifest 重发不会覆盖已存在 release。默认限制为 250000 文件、单文件 256 MiB、总文件 20 GiB、manifest 64 MiB、总超时 30 分钟、空闲 60 秒；可用 `WIKI_UPLOAD_MAX_FILES`、`WIKI_UPLOAD_MAX_FILE_BYTES`、`WIKI_UPLOAD_MAX_BYTES`、`WIKI_UPLOAD_MAX_MANIFEST_BYTES`、`WIKI_UPLOAD_TIMEOUT_MS`、`WIKI_UPLOAD_IDLE_TIMEOUT_MS` 降低限制。

生产管理接口必须经 TLS 反向代理暴露，Node 后端限制在回环/受控网络。代理 body limit 须另计 manifest/帧/尾标开销（默认可设 21 GiB），配置至少 30 分钟整请求与响应等待、至少 60 秒空闲预算，并避免缓冲巨型请求或记录认证头/请求体。Node 的默认 300 秒整请求截止与空闲超时不同，默认不改动；超过五分钟的上传必须在启动适配器配置足够的 server.requestTimeout，或显式启用 `WIKI_UPLOAD_EXTEND_NODE_TIMEOUT=1`。该开关会在认证上传时提升整个监听器的截止，包括其他路由，因此必须结合代理各路由限制和后端网络隔离；上传自身总时间仍受限。不会盲目信任 forwarded 请求头或启用 CORS。锁恢复、持久化平台差异、线格式、验证边界及部署说明详见 [server/README.md](server/README.md)。

上传回归：`node scripts/check_upload_http.mjs`，只用临时合成数据运行真实 HTTP 测试，不读写正式数据、不执行远程部署。

回归检查：`node scripts/check_data_root.mjs`（合成数据）；完整构建后可运行 `node scripts/check_data_root.mjs --production .output/server/index.mjs`，从不同工作目录启动真实产物并验证运行时目录切换。前者也包含在现有内容读取检查中。

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.
