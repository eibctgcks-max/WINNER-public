# vendor/fonts —— 站内自托管字体

| 文件 | 字体 | 用途 | 许可证 | 来源 |
|---|---|---|---|---|
| smiley-sans-subset.woff2 | 得意黑 Smiley Sans | 中文展示标题（TZCC Display） | SIL OFL 1.1 | Smiley Sans v2.0.1 |
| chakra-petch-bold-italic.woff2 | Chakra Petch Bold Italic | 首页 hero「WINNER」字标（TZCC Logotype） | SIL OFL 1.1 | Google Fonts |
| tzcc-sans-var.woff2 | Inter 可变字重 100–900 | 拉丁正文 / 数字（TZCC Sans） | SIL OFL 1.1 → OFL-Inter.txt | fontsource @fontsource-variable/inter 5.0.20 |
| tzcc-cond-400.woff2 | Barlow Condensed 400 | 拉丁标题 / 标签（TZCC Cond） | SIL OFL 1.1 → OFL-BarlowCondensed.txt | fontsource @fontsource/barlow-condensed 5.3.0 |
| tzcc-cond-600.woff2 | Barlow Condensed 600 | 拉丁标题加粗（TZCC Cond） | SIL OFL 1.1 → OFL-BarlowCondensed.txt | 同上 |

全部为 latin 子集（U+0000-00FF / U+2000-206F 等），用 pyftsubset 生成；
数字等宽依赖 Inter 的 `tnum` 特性（保留在子集内）。中文字体不自托管。
