# 1.9.37 源码补充归档

对照提交 72f4d3a，服务器提供的 212 个基础文件与 Git 内容完全一致。另存 40 个补充文件，原路径统一附加 .txt，防止参与编译或误执行。清单记录原路径与 SHA-256。原有 release/host 仍用于构建。

- supplement/gallery-local 包含 13 个图库文件，涉及数据库迁移，不能直接覆盖当前图库。
- supplement/local-1.9.36 包含 8 个旧版差异文件。
- supplement/update 包含 5 个功能片段、原更新说明和清单，未附原 overlay。
- supplement/work 包含 12 个安装、测试和发布相关文件。部分脚本会写入发布目录，切勿直接运行。

## 服务端核查报告节选



下表路径为恢复时的对照位置，不能据此断言原作者使用了相同文件名。片段均在 supplement/update/reference。

|功能|找回范围与缺口|
|---|---|
|统一 API 与自动模型列表|mt-settings.jsx、mt-directory.js、mt-report.jsx 有界面和目录相关片段。缺完整设置页与接口接线，核对 api-settings.tsx 和 app/api/ai/relay/route.ts。|
|印花批量审核及规则|mt-quality.cjs 保留审核规则，mt-bulk-review.js 保留批量操作片段。缺完整页面挂载和调用逻辑。|
|英文标题与属性|mt-title-priority.cjs 保留优先级规则。缺新版标题面板和批处理整合，核对 title-ai-panel.tsx、app/api/title-batch/route.ts。|
|试穿主图匹配|更新说明有记录，未找到逐商品自动匹配与手选覆盖的完整源文件，优先找标题批处理和模特属性调用代码。|
|双面模特与双落点|基础库已有 dpx、dpy、dpw。缺单图 dual 的上传、筛选、预览、合成完整改动，核对 models-panel.tsx、app/api/models/upload/route.ts、lib/compose.ts。|
|黑白 T 与手动同步|mt-contrast.js 为算法片段，依赖外部上下文。缺完整 lib/compose.ts 与 lib/pipeline.ts 新版及成功后同步 print_tone 的调用链。|
|导出二次确认|基础 components/pod/console.tsx 仍直接导出，未找到新版确认交互源码。|
|隐藏本机共享|基础 console.tsx 仍引用 LanShare，未找到新版隐藏入口源码。|


尚不能单凭这些原始源文件重建功能一致的 1.9.37 EXE。后续需要逐项移植与验证。
