# Inteyvat-Wiki

用于查阅《原神》游戏文本、对话和地图资料的非官方网站。Nuxt 同时提供页面和 HTTP API；[wiki-server](https://github.com/Inteyvat-Wiki/wiki-server) 是本仓库的 `server/` 子模块，不是需要另外起一个端口的服务。

- **部署网站**：按本页操作。网站只消费发布好的 JSON 和 PNG，不需要游戏客户端、AnimeStudio 或源数据仓库。
- **调用接口**：见[后端 API 文档](https://github.com/Inteyvat-Wiki/wiki-server/blob/HEAD/docs/api.md)，含栏目、地图、搜索、上传与索引管理。
- **制作和更新数据**：见 [wiki-data 完整导出与发布指南](https://github.com/Inteyvat-Wiki/wiki-data#readme)。

## 本地启动

使用带 `node:sqlite` 的 Node.js；参考 Linux 部署使用 Node 24。克隆时取出子模块，使页面和 API 处于主仓库记录的同一版本：

```sh
git clone --recurse-submodules https://github.com/Inteyvat-Wiki/wiki.git
cd wiki
# 已有克隆或更新代码后：
git submodule update --init --recursive
```

安装锁定依赖。有对应的 npm 发布包时用 `npm ci`。内部包尚未发布时，按 [wiki-data 的本地包安装步骤](https://github.com/Inteyvat-Wiki/wiki-data#readme)为本仓库执行 `packages:local -- install --consumer …`；不要从另一台机器复制 `node_modules`，也不要跳过完整性校验。

让 `WIKI_DATA_ROOT` 指向**包含** `common/`、`images/` 和全部 15 个语言目录的导出根目录，不要指向其中一个语言目录。未设置时读取项目的 `data/`。例如：

```sh
# Linux / macOS
WIKI_DATA_ROOT=/absolute/path/to/export npm run dev
```

```powershell
# Windows PowerShell
$env:WIKI_DATA_ROOT = 'D:\exports\wiki-data'
npm run dev
```

打开 `http://localhost:4000`，先检查 `/api/menu` 和 `/api/characters?lang=zh_hans`。有页面框架但没有资料，先看子模块、数据根和所选 release，不要靠重装前端修复。直接读取的目录称为 `legacy`：页面可以原地联调，但已有的搜索索引不会因文件变化自动失效，需显式重建。

## 部署生产服务

**手动部署**：在含子模块和开发依赖的构建环境运行：

```sh
npm run build
NODE_ENV=production NITRO_HOST=127.0.0.1 NITRO_PORT=4780 \
  WIKI_DATA_ROOT=/var/lib/inteyvat-wiki/data node .output/server/index.mjs
```

部署**整个** `.output/`，不要只取 `.output/public/`；`npm run generate` 和纯静态托管不能提供在线查询、上传或搜索建库。用服务管理器运行 Node，以非 root 服务账号启动。为数据、发布版本及索引预留持久化存储；数据根已有的路径组件必须是真实目录，不能使用符号链接或 junction。

**Linux 部署**：固定提交构建、预览部署、验收与正式晋升由 [wiki-release](https://github.com/Inteyvat-Wiki/wiki-release#readme) 编排，systemd 和 Nginx 示例也在该仓库。手动运行时同样只在回环监听管理接口；外层反代只开放浏览并屏蔽 `/api/admin`。对公网提供正式服务时在反代终止 HTTPS；不要在公开 HTTP 端口传递管理令牌。**仅发布数据不需要重启**。

## 接收数据和建立索引

| 设置 / 目录 | 用途 |
| --- | --- |
| `WIKI_DATA_ROOT` | 基准目录；首次上传前可不存在，但其父目录必须已存在。部署推荐绝对路径。 |
| `WIKI_DATA_ROOT` 同级的 `<目录名>.publish/` | 完整、不可变的数据版本和活动指针。首次上传成功后，修改原始导出目录不再影响网站。旧版本不自动清理。 |
| `WIKI_DATA_ROOT` 同级的 `<目录名>.search/` | SQLite 搜索索引、临时建库及并发控制文件。服务账号需要写权限。 |
| `WIKI_UPLOAD_TOKEN` | 管理接口共享凭证。使用安全随机的 32 字节，编码为 64 位小写十六进制；通过密钥管理或私有环境文件注入，不能放进 URL 或 Nuxt public 配置。未配置时仍能浏览已有数据。 |
| `WIKI_SEARCH_AUTO` | 发布模式默认自动检查并建索引。设为 `0` 可禁用自动调度；手动重建仍可用。 |

1. 生成端按 [wiki-data 指南](https://github.com/Inteyvat-Wiki/wiki-data#readme)导出并校验快照，由 [wiki-release](https://github.com/Inteyvat-Wiki/wiki-release#readme)交付。管理端可通过 SSH 隧道访问回环端口，无需改变 Nginx 的只读策略。
2. 用 `GET /api/admin/data` 核对活动 releaseId；再检查各语言的详情、地图和真实图片。请求使用活动版本，不能用客户端参数强选服务器文件路径。旧的双语数据目录只能供原有语言读取，不能作为新版的完整上传或搜索索引来源。
3. 用 `GET /api/admin/search` 确认 `fresh: true`。上传成功只代表数据已切换；索引重建期间可能仍提供上次结果。只读预览 `legacy` 或需要强制重建时，在管理端执行下列命令（shell 变量来自私有环境，不要粘贴真实 token）：

```sh
curl -fsS -X POST -H "Authorization: Bearer $WIKI_UPLOAD_TOKEN" http://127.0.0.1:4780/api/admin/search
curl -fsS -H "Authorization: Bearer $WIKI_UPLOAD_TOKEN" http://127.0.0.1:4780/api/admin/search
```

`POST` 返回 202 是**已受理**，不是建库已完成。`GET /api/search?q=胡桃` 可作功能验证。仅搜索 503 时检查索引状态、磁盘和目录权限；资料与图片都还是旧版则先查活动 release。不要靠删除数据库、活动指针或锁文件切换版本。

搜索会为每种语言读取两种旅行者视图。相较双语，遍历规模约为 7.5 倍；上线前用完整快照测量耗时、磁盘峰值和查询延迟，为现有索引、新建索引及保留的数据版本留出空间。语言范围改变后需要重建索引，旧双语索引不能代用。构建和验收请使用配套的 Wiki、server 和已打包的新版 `@inteyvat-wiki/wiki-contracts`，不要复用旧构建或旧依赖中的协议。

## 部署后验收

从能访问站点的机器运行，不用登录服务器、不传管理凭证，也不读取本地导出目录。先按上文安装 Wiki 依赖（测试会读取当前版本的公共 HTTP 契约），再安装独立的测试依赖。需要 Node.js 22.18+ 和本机 Chrome；也可以用环境变量 `WIKI_TEST_BROWSER` 指定兼容的 Chrome/Chromium 可执行文件。测试不下载浏览器。

```sh
npm ci --prefix tests/deployment --ignore-scripts
node --test tests/deployment/harness.test.mjs
npm run test:deployment -- http://127.0.0.1:4780 --smoke
npm run test:deployment -- http://127.0.0.1:4780 --report acceptance.json
```

默认先跑 API，再跑 Puppeteer。传入待验收网站的**根地址**（可用实际反代入口）。在数据切换、搜索索引就绪后，先用 `--smoke` 检查全部 15 种语言的胡桃详情、搜索结果链接与命中定位；正式晋升仍需全量验收。单独复测某种语言的浏览器用例可用 `--phase ui --case locales/ja`；报告分组为 `ui/locales/ja`。

- **API**：按[公开路由表](shared/content_routes.ts)请求 15 套完整目录，逐行校验，跟随 `items`、`related_items`，包括隐藏条目与合并页成员；每种类型、每种语言内同一对象只请求一次。按[公开响应类型](tests/deployment/contracts.ts)检查详情的嵌套结构。地图遍历所有场景和记录分页（记录已在分页内返回），另查菜单、任务依赖和搜索。响应须为有效 JSON，且不能在验收中途切换数据版本。
- **浏览器**：全部语言检查页面语言、搜索与命中定位；全量模式仍在中英站点分别从真实列表点击不同条目，并覆盖子分类、筛选与清除、翻页、任务与对话选项、地图、移动端设置等操作。每个用例使用独立的浏览器上下文，并记录页面异常、控制台错误、水合不一致及同源请求错误。
- **复测**：只查后端用 `--phase api`，只查前端用 `--phase ui`；例如 `--phase ui --case npc-pagination` 只复测一个用例。详情请求并发默认 3，可设 `--concurrency 1` 至 `8`。发现失败仍继续其余可枚举对象和用例；有任一失败进程即返回非零。报告按栏目、语言或场景列出数量、失败对象及原因；`--report` 必须使用新文件名，不传则将 JSON 输出到终端。

项目由 Inteyvat-Wiki 维护。代码见 [LICENSE](LICENSE)；游戏内容不随代码重新授权，见 [NOTICES](NOTICES.md)、[图标来源](ASSETS.md)及 [server 署名](https://github.com/Inteyvat-Wiki/wiki-server/blob/HEAD/NOTICES.md)。
