# 公开版制作资源

这次更新补充了可独立使用的镜头骨架、精选动作组件、制作参考和声音交付流程。更多模板、完整制作资源及商业授权，可到 [lieflat.work](https://lieflat.work/skills/code-video/) 购买。

## 包含什么

| 方向 | 入口 | 内容 |
|---|---|---|
| UI 拍摄 | [references/ui-craft.md](references/ui-craft.md) | 字号、主体比例、构图、材质与景深 |
| 节奏 | [references/rhythm-templates.md](references/rhythm-templates.md) | 连续变形、主张与证明、快速节奏、慢速特写四类方案 |
| 镜头与衔接 | [skeleton/README.md](skeleton/README.md) | 可运行镜头骨架、锚点、相机、连续光标、共享背景与跨镜头承接 |
| 精选组件 | [moves/README.md](moves/README.md)、[skeleton/fillers/README.md](skeleton/fillers/README.md) | 3 个动作模块、6 个填充组件及依赖 |
| 声音 | [references/sound.md](references/sound.md) | 配乐、音效、可选旁白的配置、预览、导出和音轨验收 |
| 成片检查 | skeleton/scripts/check.ts、scripts/verify_film.py、scripts/verify_audio.mjs | 配置结构、实际画面的空白/冻结/节奏，以及音轨存在性、可听性和时长检查 |

精选组件：input-bar-ask、checklist-narration、icon-replaces-letter、carried-key-window-swap、point-line-open、curved-card-orbit、colourway-flip、deck-fly-in、end-lockup。

组件使用本次产品自己的内容和素材。默认画面是通用占位演示；未加入 Lieflat Charts 真实截图、完整案例工程或全部模板库。公开仓库原有 assets/ 继续作为观看参考，使用范围见 [USAGE.md](USAGE.md)。

## 开始使用

先阅读根目录 SKILL.md，再运行：

```bash
node skeleton/new.mjs ../my-film
cd ../my-film
npm ci
# 将可用配乐放入 public/，配置 src/soundtrack.json，再继续：
npm run typecheck
npm run check
npm run preview
npm run render
```

需要 Node.js 22+。初始化目标目录必须为空。完整安装和验证说明见 skeleton/README.md。原有 starter/ 也可单独使用，并已增加配乐配置检查和导出后的音轨检查。

宣传片默认要求配乐，旁白按叙事需要决定；没有附带固定音乐。未配置声音的样例只可作为静音草稿，正式导出会拒绝缺失音乐或全静音音轨。用户明确要求静音时需记录原因。

## 验证范围

已在 macOS 的干净目录初始化并安装锁定依赖，通过类型检查。中性示例曾完成 23 秒、690 帧的 1080p 画面渲染，9 个组件均完成静帧测试。

声音流程使用三条合成测试音轨完成 23 秒、690 帧的 960×540 预览，画面与音轨检查通过；解码验证时序、淡入淡出及三个视频分段接缝连续性。另以短片验证正式渲染和明确请求静音的分支。缺失音乐、缺失文件、无理由静音、无音轨、全零音轨均被拦截。测试音不随包分发，也不代表实际配乐的审美验收。

配置音乐后，中性示例的结构检查为 0 FAIL、2 WARN、19 PASS。保留的两项 WARN 分别是一个短强调镜头，以及部分事件不在半拍网格；新片仍须逐项检查和解释。未验证 Windows/Linux、中文换稿或所有模型的独立首用效果。自动检查不能替代观看和试听。
