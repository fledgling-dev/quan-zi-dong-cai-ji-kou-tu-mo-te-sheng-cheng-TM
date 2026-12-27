# MT 采集器 1.9.48

[更新说明](CHANGELOG.md) · [源码完整性](SOURCE-REPORT.md) · [逐文件记录](release/INVENTORY.tsv)

这是正式热更新的脱敏维护备份。请先阅读完整性报告。历史脚本含生产路径，禁止直接在生产环境试运行。

## 以下为历史文档，描述 1.9.37 的恢复流程


Windows 桌面客户端、商品管理页面、抠图服务及自建图库的代码归档。基于 [上游项目](https://github.com/fledgling-dev/quan-zi-dong-cai-ji-kou-tu-mo-te-sheng-cheng-TM) 整理。此分支基于 source-1.9.21 和已校验的 1.9.37 Windows 热更新包。

## 目录

| 路径 | 内容 |
| --- | --- |
| app、components、lib | Next.js 基础源码、商品管理、图像处理和导出 |
| desktop/src | Electron 客户端、统一登录、更新校验、采集器 |
| desktop/scripts | 构建和打包脚本 |
| worker | Python 抠图引擎 |
| gallery | 单独部署的图库服务、编号、索引、上传、图库路径迁移 |
| release/host | 1.9.37 的主机运行文件，保留已发布的同步界面及兼容修改 |

## 版本边界

部分功能当时直接修改了 Next.js 构建结果，尚未全部回写到 TypeScript。仅运行 pnpm dev 会看到基础版本。桌面打包在生成主机依赖后，通过 desktop/scripts/apply-release.cjs 覆盖对应版本的运行文件并生成新的构建密钥。改动前端源码后应检查覆盖步骤，否则旧的页面快照会优先生效。开发基础版可单独运行 npm run build:base。

1.9.37 整合 API 设置与模型列表、印花批量审核、标题属性与主图匹配、双面模特双落点、黑白试穿颜色同步和导出确认。

前端入口在 release/host/next-host/static/chunks/mt-sync-1936e.js。印花审核与标题规则见 release/host/mt-quality.cjs 和 mt-title-priority.cjs。桌面源码来自该版 app.asar。热更新不含完整前端源码、数据库或服务端部署环境，未随包提供的基础源码和构建脚本沿用上一份仓库归档。

## Windows 构建

建议使用 Node.js 24、项目指定的 pnpm、Python 3.12、Git 及 Windows x64。使用独立的开发目录。构建需要联网下载依赖、字体、引擎模型和扩展。

~~~powershell
pnpm install --frozen-lockfile
python -m pip install -r worker/requirements.txt pyinstaller
Set-Location desktop
npm ci
npm run dist
~~~

生成目录为 desktop/dist。仅测试页面时，在项目根目录执行 pnpm dev。启动桌面客户端前应先准备好主机、引擎和扩展资源。

## 部署和保密

- 当前版本仍包含原有图床域名 img.xbwlkj.xin、Windows 默认目录和更新验证公钥。自建时搜索并替换相关配置，使用自己的签名密钥对。不要将开发测试流量发送到生产服务。
- 图库服务入口为 gallery/server.cjs，默认仅监听 127.0.0.1 的 17890 端口。部署前在 gallery 下建立 UTF-8 的“图库路径.txt”，内容为图片根目录绝对路径。创建原图、印花、模特图、贴了印花的模特图四个子目录。账号库路径由服务进程的 APPDATA 决定，见 gallery/server.cjs。启动前需自行配置账号库和更新目录。
- 不含生产数据库、账户信息、图库文件、私钥、隧道凭证、安装程序和依赖。public 下保留项目界面素材及妙手导出模板。不要提交本地数据目录。建议先在私有仓库审查代码和第三方素材的发布权限。
- 此归档不含线上发布操作和自动部署工作流。完整安装包构建需要另行在干净的 Windows 环境验证。

[1.9.37 源码补充归档与八项功能缺口](docs/recovery-1.9.37/README.md)
