# 1.9.48 源码完整性报告

## 结论

原始源码不完整。当前备份不能保证从纯源码独立重建与正式版等价的 Windows EXE，未执行安装包构建、发布、生产迁移或商品生成。可用作源码维护、运行时差异比对和后续混合构建输入。

## 核对依据

- 基于 source-1.9.37 的 1704760ffc0c6a33e460e80047b4f0700f3a67e9，按 Git 对象逐项核对 1004 个文件。没有用旧分支回写服务器。
- 正式 1.9.48 签名清单与服务器 latest.json 一致。按清单校验本地正式升级副本 2869 个文件，解包其中的 app.asar。release/INVENTORY.tsv 记录 894 个有效条目，列出的哈希对应正式文件。四个 Next 清单使用原构建脚本支持的占位符，构建时重新生成预览和动作密钥。
- 逐版核验 1.9.37 至 1.9.48 签名清单。scripts/history/versions.json 列出相邻版本的文件差异。1.9.47 印花保真和异常检测已经正式发布，1.9.48 入口仍包含检测功能。未把待发布代码当作当前入口。
- 本次是静态文件核对。功能定位依据入口、处理模块、历史差异和路由，不代表全部业务流程已在线复测。

## 来源及缺口

|目录|来源和范围|
|---|---|
|app、components、lib|保留历史分支 62 个 app 文件、38 个组件及 47 个 lib 文件的基础结构。对照本地主项目和正式包随附 TS，更新 lib/compose.ts。正式包自带的 API 和库文件另存 release/host。未找回完整的新版页面、API 和业务 TS/TSX，不能用根目录重新编译覆盖正式页面。|
|desktop|从正式 ASAR 提取可读代码、生成的采集脚本和验签公钥。忽略换行，原有桌面 src 中 central.cjs 有逻辑差异。运行包描述另存 release/desktop。沿用基础构建配置和锁文件，仅更新桌面版本及覆盖脚本版本标记。|
|release/host|正式 server.js、mt 模块和配置，261 个服务器 chunks 文件及 29 个静态 chunks 文件，含运行必需的页面入口和预渲染引用。首页当前加载 mt-print-faith-48a.js，旧文件留作依赖或差异参考。编译文件没有反编译或标作原始源码。|
|worker、engine、extensions|worker 与本地 Python 源码对照，保留 build-engine.mjs。未找到单独 engine 开发工程，未收录打包二进制和 DLL。extensions/lingtu 为正式运行文件，缺扩展完整上游工程。|
|gallery|取自主机图库及直连代理的磁盘代码，独立于客户端版本。package.json 按已安装 sharp 版本补充。代理原为单独部署，证书、账号库、素材和实际路径配置需独立提供。|
|scripts、desktop/scripts|保留发布器、历史增量脚本、部分测试及原构建流程。历史脚本引用当时工作目录、未收录的依赖、原图、签名环境和旧包，不能直接运行。docs 下为旧版恢复资料。|
|数据库|建表和升级逻辑见 lib/db.ts、accounts.ts、ai-usage.ts、pg.ts、gallery 的 library、catalog、migrate、migrate35、number-print、mt-styles 及 release/host 中 mt-quality、mt-ink 等。没有完整独立迁移历史。|

## 功能定位

|核对项目|关键证据|
|---|---|
|登录及管理员权限|desktop/src/central.cjs、gallery/server.cjs、lib/local-accounts.ts|
|图库同步、去重、垃圾箱及日期范围|mt-gallery-bridge.cjs、lib/product-sync.ts、dedupe.ts、gallery/catalog.cjs、当前页面|
|黑白 T、手动颜色同步、双面及双落点、批量指定或自动选模特|当前页面、lib/compose.ts、lib_compose_ts 服务端块、v38/reference|
|API 管理、模型获取和费用|当前页面、api-projects.ts、ai-model.ts、ai-usage.ts、server/app/api/ai|
|提取、修复及二创|worker、matte.ts、print-ai.ts、ai-image.ts、pipeline.ts|
|快速筛图、批量审核、标题编号、印花原图|当前页面、mt-quality.cjs、v39/reference、v41/build.cjs|
|批量英文标题、属性、街头风审核及自动修复|mt-title-priority.cjs、model-attributes.ts、当前页面、v40/street.cjs|
|智能融合、保真、异常检测、筛选、确认重做和旧图记录|mt-ink.cjs、mt-quality.cjs、lib/compose.ts、当前页面、updates/1.9.48|
|TEMU 导出、图片发布、共享款式|mt-export.cjs、mt-codes.cjs、gallery/publish.cjs、mt-styles.cjs、49 列模板|
|签名更新|desktop/src/updates.cjs、update-public.pem、gallery/server.cjs、scripts/publish.cjs|

## 安全和重建边界

检查文件类型、常见令牌、密码赋值、私钥、认证头、连接串和 Next 构建密钥。未发现待上传的真实账号、业务库、素材、环境文件或签名私钥。脚本对密钥文件的引用不含密钥内容。公开服务域名和示例地址仍在。未包含 node_modules、无关缓存或源码映射。基础项目依赖和锁文件未经正式构建复现验证。独立重建仍需找回完整前端及路由源码、扩展工程与准确的构建依赖，验证引擎、入口和覆盖步骤。发行签名由外部保管。
