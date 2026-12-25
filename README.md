<div align="center">

# 故梦三国 · 侠客行

**原创古风策略回合制三国 RPG · 纯前端零后端 · 手机竖屏 / 桌面即开即玩**

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6)
![Phaser 3](https://img.shields.io/badge/Phaser-3.88-8E44AD)
![React 19](https://img.shields.io/badge/React-19-61DAFB)

</div>

---

## 实机演示

<div align="center">
  <img src="./docs/media/demo.webp" alt="故梦三国实机演示" width="280" />
  <br />
  <sub>主城游览 → 九州舆图 → 4v4 策略激战实录（<a href="./docs/media/demo.webm">查看 6.5s 高清 WebM 视频</a>）</sub>
</div>

---

## 游戏截图

| 竖版古风主城 | 4v4 策略回合战 | 一屏九州舆图 | 天命十连抽奖 |
| :---: | :---: | :---: | :---: |
| <img src="./docs/media/01-town.webp" width="190" alt="竖版古风主城" /> | <img src="./docs/media/02-battle.webp" width="190" alt="4v4策略回合战" /> | <img src="./docs/media/03-map.webp" width="190" alt="一屏九州舆图" /> | <img src="./docs/media/04-gacha.webp" width="190" alt="天命十连抽奖" /> |

---

## 玩法亮点

- **策略回合激战**：速度出手顺序条、BOSS 蓄力红警破招（眩晕 / 沉默 / 画地成牢）、舍命流与清心解控，支持智能托管与 `1x / 2x / 3x / 5x` 倍速。
- **战阵招降与先天特性**：野外收服三国名将随机觉醒珍品/奇才/金色【天命奇才】特性，合魄升星自动择优传承，并可易筋重洗对比保留。
- **全九章史诗与无尽爬塔**：28 关九章主线（黑风山麓 → 九天玄女宫）、20 项支线、过关斩将自动连爬、新手村《陌路赠贼》与集市打假彩蛋。
- **深度养成与十连寻宝**：拖拽调整前后排站位、魏蜀吴群阵营共鸣与名将情缘、五槽装备 `+1~+10` 强化与精炼词条（换装永久继承）、Lv.5 开放天命聚宝十连抽。
- **江湖微奇遇与纯单机存档**：8 类动态江湖奇遇与三维声望（仁义/威望/智谋）常驻光环；本地自动档 + 多手动档位 + JSON 跨设备备份。

---

## 本地运行

环境要求：Node.js >= 20、pnpm >= 9。

```bash
pnpm install
pnpm dev        # 启动本地开发（默认 http://localhost:5173）
pnpm test       # 运行核心引擎全部单元测试（45 项）
pnpm build      # 构建生产包（输出至 packages/web/dist）
```

---

## 一键免费部署（Cloudflare Workers / Pages）

仓库已内置 `wrangler.jsonc`、`packages/web/public/_headers` 与 GitHub Actions CI：

1. Fork 本仓库并连接至 **Cloudflare Dashboard → Workers & Pages → Create**。
2. 构建命令填 `pnpm build`，部署命令填 `npx wrangler deploy`（若用传统 Pages 则输出目录填 `packages/web/dist`），点击部署即可免费上线。

> 调试提示：如需快速体验全内容，可连续点击主城顶栏左上角侠名 **5 次**（或网址后加 `?gm=1` 在存档页）打开 GM 测试控制台。

---

## 开源协议

基于 [MIT License](./LICENSE) 开源，欢迎 Star、游玩、学习与二次创作。
