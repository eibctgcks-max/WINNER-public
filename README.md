<div align="center">

![WINNER 模拟赛车官网](screenshots/01-cover.png)

# WINNER 模拟赛车官网

**面向模拟赛车爱好者与车队的赛事平台**
赛程 · 数据 · 车队 · 社区

[🌐 访问官网](https://tzccgt.cn/) &nbsp;·&nbsp; [📋 更新日志](https://tzccgt.cn/updates.html)

</div>

---

## 关于 WINNER

WINNER 是面向模拟赛车爱好者与车队的赛事平台，围绕 **Assetto Corsa Competizione** 等模拟赛车平台组织联赛、杯赛与耐力赛。网站覆盖赛事运营的完整链路：从赛程发布、报名参赛，到成绩榜单、社区互动与赛会介绍。

本仓库为 WINNER 官网的**项目展示与界面预览**，用于了解站点的信息架构、视觉设计与前端实现。

## 功能总览

![功能总览](screenshots/02-features.png)

- **赛程与赛历** — 分站、开赛时间、报名窗口、倒计时、月历视图
- **赛事体系** — Assetto Corsa Competizione、iRacing、Le Mans Ultimate、F1 25，以游戏官方图标展示
- **数据与榜单** — 车手积分榜、圈速榜、车手评级、实时计时、参赛名单
- **统一分页与筛选** — 赛程、积分榜、圈速榜、评级、参赛名单与车队列表支持分页切换
- **账号中心** — 头像与资料、Steam 绑定、安全设置、我的数据、隐私说明弹层
- **车队系统** — 创建车队、成员搜索、入队邀请与申请审批、副队长任免、成员 SteamID 管理与踢出
- **车队与车手** — 车队档案、车手生涯、赛季档案
- **社区与内容** — 社区动态、社区报名、比赛创建、新闻、赛事相册、实机演示、系统帮助、系统帮助
- **规则与公示** — 线上竞赛规则、判罚公示、举报与申诉、封禁公示、更新日志
- **感谢名单** — 赞助商与合作伙伴、网站制作 / 视觉制作 / 内容与运维团队

## 页面展示

### 首页 · 仪表盘

![首页](screenshots/03-home.png)

下一场、最近赛果、最新动态与积分榜一屏呈现，关键信息一眼可见。

### 赛程

![赛程](screenshots/04-schedule.png)

分站赛程、报名状态与成绩入口集中管理，支持搜索与筛选。

### 车手评级

![车手评级](screenshots/05-ratings.png)

以车手为维度的评级数据与榜单视图。

### 关于我们

![关于我们](screenshots/06-about.png)

介绍 WINNER 的定位、办赛理念与发展方向。

### 感谢名单

![感谢名单](screenshots/07-credits.png)

向赞助商与制作团队致谢。

### 赞助商与合作伙伴

![赞助商与合作伙伴](screenshots/16-sponsors.png)

感谢每一位同行者的一路支持：

- **合作车队**：IDRIVE Sim Racing Team、Advent Racing、TOPWorks Racing
- **合作品牌**：CarCool、dZ、GT Show、绝PAINT、Oopz

### 移动端展示

<p align="center">
  <img src="screenshots/09-mobile-home.png" width="210" alt="移动端 · 首页">
  <img src="screenshots/10-mobile-schedule.png" width="210" alt="移动端 · 赛程">
  <img src="screenshots/11-mobile-ratings.png" width="210" alt="移动端 · 车手评级">
  <img src="screenshots/12-mobile-credits.png" width="210" alt="移动端 · 感谢名单">
</p>

<p align="center"><sub>移动端 390px：首页 · 赛程 · 车手评级 · 感谢名单</sub></p>

### 移动端介绍图（横屏）

![移动端介绍图 · 封面](screenshots/13-mobile-cover.png)

![移动端介绍图 · 功能总览](screenshots/14-mobile-features.png)

![移动端介绍图 · 设计语言](screenshots/15-mobile-design.png)

## 设计语言

![设计语言](screenshots/08-design.png)

| 项目 | 说明 |
| :--- | :--- |
| 色彩 | 暗夜底色 `#08090B` · 表面 `#10141C` · 品牌红 `#C8102E` · 金色 `#C9A45C` |
| 字体 | **TZCC Sans** × **SDK_US_Web** 自托管，中英文与数字统一 |
| 圆角 | 6 / 8 / 12 / 20 / 24 px 阶梯 |
| 页面转场 | 渐变淡入：暗金渐变幕布 + 新页面淡入上浮 + 共享元素轻抬淡出 |
| 滚动动效 | 首页暗色胶片逐条上下交替滚动、7 份序列无缝循环；首屏轮播统一模板与交互动效；克制的滚动进场与页面过渡 |
| 微交互 | 金色主按钮、遮罩渐变与统一卡片阴影；移动端底部导航与安全区适配；支持 `prefers-reduced-motion` 降级 |
| 响应式 | 桌面 1440 / 平板 1024 / 手机 390 三档适配，支持 `prefers-reduced-motion` |
| 无障碍 | 语义化标签、键盘可达、ARIA 当前态与对比度控制 |

## 技术栈

- 原生 **HTML5 / CSS3 / JavaScript**，多页面结构 + 自研 SPA 路由器
- 官方 **GSAP 3.15.1** 动效体系：ScrollTrigger、SplitText、DrawSVGPlugin、quickTo 与页面转场编排
- **渐变淡入转场** + 内容错峰入场，保留 reduced-motion 与不支持 JavaScript 时的静态回退
- 自托管字体与静态资源，通过内容哈希更新缓存版本

## 目录结构

```text
.
├── pages/       # 站点页面（首页、赛程、榜单、社区、感谢名单等）
├── css/         # 样式：设计令牌、组件、页面样式
├── js/          # 交互逻辑：导航、内容渲染、动效与数据视图
├── assets/      # 图片与静态素材
├── vendor/      # 自托管字体与官方 GSAP 插件
├── LICENSE
└── README.md
```

## 链接

- 官网：[https://tzccgt.cn/](https://tzccgt.cn/)
- 更新日志：[https://tzccgt.cn/updates.html](https://tzccgt.cn/updates.html)
- 感谢名单：[https://tzccgt.cn/credits.html](https://tzccgt.cn/credits.html)

## 版权

© 2026 WINNER 赛会. All rights reserved. 详见 [LICENSE](./LICENSE)。
