# 夜灯对决 V2.2.1 · 八位 AI 娘

独立离线的 2D 1v1。与旧版 2D、此前的 3D 项目和《AI 娘大乱斗》分开保存，不改已发 ZIP。参考 SNK 格斗规则的思路，人物图、场景、代码和声音均独立制作。

仓库内可直接打开 `dist/start.html`；也可以运行 `python3 build.py` 重建，然后用 `sha256sum -c release.sha256` 核对与已交付的 V2.2.1 单文件完全一致。

当前规则测试：`npm test`（只需 Node，不需要先安装依赖）。`tests/v211-rules.test.cjs`、`tests/v22-rules.test.cjs` 为相应旧版的回归记录，包含后来按反馈移除的落脚动作等旧行为；不属于 v2.2.1 的验收集。

## 实机截图

**对战：** Claude 在夜灯终点站以轻拳命中千问。

![夜灯对决实机：Claude 对千问](docs/screenshots/battle.jpg)

**选角：** 八位 AI 娘均可选，支持对电脑、本地双人和练习。

![夜灯对决八人选角界面](docs/screenshots/selection.jpg)

## V2.2.1 更新

近身命中后连续点按轻拳，可从第三段接回下一套首拳，不再强制多插一个落脚动作；步态图也已更新。

解压游玩 ZIP 后用 Edge／Chrome／Safari 双击 `start.html`，不需要联网、服务器或 WebGL。选择 1P 或对方，再从八人点选。对电脑、同键盘双人、练习三种模式；手机触屏只做 1P。

## V2.2：连段直衔接、超必按角色重做

- 前三击仍须实际命中。第三击命中后点轻拳（1P J / 2P F），当前踢击接落脚移重心，直接进下一套首拳，不穿插空站或防御图。没有新点按就自然收招，长按不会自动重开。
- 两套是不同连段。对手比下一套首拳更早恢复控制，可拉后挡；第二套不是无解六连。敌人被踢出范围时走近再按，游戏不瞬移或自动扣血。
- Q / P 有一格才可出超必。原画切入后接蓄势、实战镜头跟招、各角色独有释放轮廓；只在真命中打出定向余震和尾音，远处空发不播命中特效。普通气功与超必仍共用清晰可辨的实际核心判定，不把外部装饰算入伤害。
- 演出只在有效触发后开始，倒计时不因开场定格而偷跑。系统开启减少动画时，镜头取消推拉、压低光效和颗粒。声音开关同时控制角色音色和音乐。

## V2.1：平 A、跳波与超必切入

- 贴近，分开按 J → J → J（2P 用 F）。轻拳、追拳、终结踢是真做不同接触图，中间被挡／上一击挥空不会派生，长按不连发。收尾有推退和收招；原蹲攻确认和必杀取消保留。
- 全跳脚点峰值 116.23 → 134.35，短跳 25.40 不变。普通气功的亮核心和判定共用同一个椭圆；暗尾迹不是判定。中远距离迎着气功，顺势按住前＋跳；太早落地、起跳太晚或短跳仍可能中招。近处可后拉防（气功有削血）或按 E／H 翻滚过波，有恢复时间。
- 站稳后，超必 Q／P 需一格。已有气且按早会短暂缓存。练习 T 或“补气”补两格；F3 仍能按距离复位。对手选 Claude 或 DeepSeek，把陪练切到气功即可练越波。
- 成功释放才扣一格并进原画切入：独立招名、9 个逻辑帧定格、实际蓄势和释放、命中才有额外冲击。空发也会播放切入与释放，没气时只给当前进度，不假出招。

## 键位与练法

| 动作 | 1P | 2P |
| --- | --- | --- |
| 走位／蹲／跳 | A D / S / W | 方向键 |
| 轻拳、轻脚、重拳、重脚 | J K U I | F G V B 或数字键盘 1/2/4/5 |
| 翻滚、必杀、超必杀 | E、L、Q | H、O、P |
| 站防／蹲防 | 后／后下 | 同左 |

W 或向上轻点短跳、按住完整跳；连点前冲。按住下方向时四键分别为蹲轻拳、蹲轻脚、蹲重拳、扫腿，不共用站姿图，也不是全都打下段：蹲拳可站/蹲防，低位脚要蹲防；长得高的站拳会被真蹲避开。近身可用四键一招一招试。必杀支持 ↓↘→＋拳，Q 快捷放超必需 1 格气。

每位角色按 M 能看 **三条连招**，例如通用的 **按住 S，K → J → L**，每个攻击键分开按，先确认对手扣血再接。连击只在对手仍硬直、未恢复动作的时段计连续伤害，防住或落空不会计入。练习 **F2** 查看命中区、受击框、当前动作帧、朝向及挥空原因；**F3** 在近/中/远距离复位并补气。

## 旧问题与证据

用户收到的旧 HTML 哈希前缀 `6db6b12e13e0`。在旧版游戏的标准物理走位下，Claude 在 138.45px 身距面朝两侧出轻拳，实际出拳画面已到千问身上，却因旧版 110px 脚底原点距离限制报挥空。现在使用出招接触画格的拳/鞋尖坐标、前臂/腿部扫过区与对手身体交集，装饰的头发、裙摆与扇上多余图形不当作受击部位。真实接触的画格与开判的帧共用一个采样器；长拳/扇类不能卡在紧身仍无碰撞的假死区，挥空、高度不符和格挡仍存在。

- `qa/v1-miss-report.json` 是从旧版真实文件复现的证据。
- `qa/e2e-geometry-release.json` 定位新版相同距离对打、实际蹲键触发和真连。
- `qa/recipe-proofs.json` 是逐角色逐条连招的规则回归。
- `qa/crouch-browser-release.json` 用真实键盘逐个验证八人各四种蹲攻与 2P 反向蹲踢。
- `qa/final-roster-proof.json` 是八人逐名选择、真实键盘和真实成品画格的回归。
- `qa/v2-video-proof.json` 对应同构建短实录（实际画布，预览 HUD 数据读自实战）。

## 构建

开发者用：
```sh
python3 build.py
node --test tests/rules.test.cjs tests/geometry-routes.test.cjs
node tests/geometry-browser.cjs dist/start.html
node tests/roster-all.cjs
node tests/crouch-all.cjs
node tests/browser.cjs dist/start.html
node tests/record-v2.cjs
python3 pack.py
```

正式构建有八个人、每人 18 条必要动作轨检查；四站攻和四蹲攻不能复用同一幅素材。帧数可以因角色和动作不同。艺术资料经 WebP 编码，构建逐像素检查 Alpha 不变。渲染不依赖 3D 或外网。此版本为 1v1，不包含联机、队伍 3v3，也未声称经过 Windows/macOS 实机、物理键盘防冲突或手机真机验收。

完整发布回归及留证：`bash tools/verify-release.sh`，逐步日志保存在 `qa/release-*.log`。

V2.1 回归与实录：

    node --test tests/v21-rules.test.cjs
    node tests/v21-browser.cjs
    node tests/record-v21.cjs



## V2.2 专项验证

    node --test tests/rules.test.cjs tests/geometry-routes.test.cjs tests/v21-rules.test.cjs tests/v22-rules.test.cjs
    node tests/v22-browser.cjs dist/start.html
    node tests/record-v22.cjs dist/start.html
