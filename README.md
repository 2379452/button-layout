# 🎛 按钮排版台 Button Layout Bench

给酒馆（SillyTavern / TauriTavern）用的**按钮排布 + 收纳**插件：入口在魔杖（扩展菜单）里，管三处地方。

| 地方 | 能做的 | 不能做的 |
| --- | --- | --- |
| **快捷回复栏** `#qr--bar` | 分行、排序、逐个收纳、悬停时显示（固定 / 自动高度） | 改按钮自己的功能 |
| **魔杖菜单** `#extensionsMenu` | 逐个收纳（保持原生一列，不分行） | 分行 / 排序 |
| **悬浮球** | 自动发现页面上固定悬浮的小球，逐个收纳或放回 | 把按钮塞进悬浮球里 |

**收纳是逐个勾选的**：只藏你取消勾选的那几个，没动的按钮/悬浮球保持原样。

**改动会自动保存**：每次勾选/换位都写进本设备的 `localStorage`（同时同步到酒馆的 `extension_settings`），刷新、重启都不丢；面板底部另有 `💾 保存` 手动兜底。

---

## 安装

把整个 `button-layout` 文件夹放到：

- TauriTavern：`TauriTavern/data/default-user/extensions/button-layout/`
- 标准 SillyTavern：`data/<用户名>/extensions/third-party/button-layout/`

刷新酒馆 → 点魔法棒 → 菜单里出现 **🎛 按钮排版**。

---

## 用法

### 快捷回复栏（分行 + 排序 + 收纳）

1. 点「🎛 按钮排版」→ 第一个标签页。
2. 第一次打开会按**当前的样子**生成基线，不会打乱现有排布。
3. 每个按钮一行：

| 操作 | 说明 |
| --- | --- |
| `保留` 勾选框 | 取消勾选 = 收纳（`display:none`），其余按钮不受影响 |
| `↑` `↓` | 换位置；到行首/行尾会挪到相邻行 |
| `↵` | 在该按钮之后断行；如果它已经是行尾，就是「把下一行接回来」 |
| 行尾「在后面断开一行」 | 把这一行从后面切开 |
| `⇥ 一键并排` | 本栏全部按钮并成一行 |
| `↺ 还原本栏` | 清掉本栏规则，按钮回到原生位置 |

### 快捷回复栏悬停显示

在「快捷回复栏」标签页勾选 **「快捷回复栏：悬停时显示」**。折叠和展开方式与毛球点心铺（Acsus-Paws-Puffs）的快捷回复隐藏保持一致：

- 平时 `#qr--bar` 高度收到 `0.1px`（过渡 0.5 秒），鼠标移到输入区（`#send_form:hover`）时展开；空栏自动隐藏；
- 展开高度默认 `30px`。勾选「固定展开高度」后可用滑块在 20–60px 间调整；勾选「自动高度」则按内容撑开（适合多行排版）。固定高度与自动高度互斥；
- 开关存在 `button-layout:config` 的 `qrHoverShow` / `qrHeightEnabled` / `qrHeight` / `qrHeightAuto` 里，刷新后保留；
- 纯 hover 触发，不靠聚焦输入框或其它容器展开；触屏设备不会获得 hover；
- 和 QR 助手的「按钮自动折叠」是同类效果，建议二选一。

### 魔杖菜单（只收纳）

菜单保持原生的一列，只提供「保留 / 收纳」勾选——不想看的入口收起来，其余照旧。

### 悬浮球（逐个收纳）

- 切到「悬浮球」标签，会扫出页面上所有**固定定位、≤150px、有层级**的小球/小窗（右下角的收纳盒球、缝合台球都会出现）。
- 取消勾选即收纳；没勾掉的照常显示。
- `🙈 全部收纳` / `👁 全部放回` 是批量开关。
- 收纳用的是 `visibility:hidden`（不是 `display:none`）：**盒子和坐标还在**，悬浮球自己的面板不会因为丢了坐标跑到左上角。

---

## 从仓库安装（手机 / 多设备推荐）

酒馆的「安装扩展」吃的是**仓库地址**，所以先把扩展推上去：

1. 建一个**公开**仓库，名字建议就叫 `button-layout`（仓库名会成为扩展目录名）。
2. 把这 4 个文件放到**仓库根目录**（GitHub / Gitee 网页端可以直接拖拽上传，不需要装 git）：

   ```
   button-layout/
   ├── manifest.json      ← 必须在根目录，安装器靠它认扩展
   ├── index.js
   ├── style.css
   └── README.md
   ```

3. 打开酒馆 → 「扩展」抽屉 → 安装扩展，填仓库地址：

   ```
   https://github.com/<你的用户名>/button-layout
   https://gitee.com/<你的用户名>/button-layout
   ```

4. 以后更新：改 `manifest.json` 里的 `version` → 提交 → 酒馆里点「更新扩展」。

> 只支持公开仓库；私有仓库需要额外的 token，酒馆这边填不了。

---

## 手机端

- 宽度 ≤640px 时面板自动变**底部抽屉**：左右贴边、底部留 `env(safe-area-inset-bottom)`，上面盖一层遮罩，点空白或 ✕ 关闭（Esc 只对桌面有用）。
- 点击目标按 40px+ 放大（标签页 42px、行高 46px、操作键 36px），`touch-action: manipulation` 去掉 300ms 延迟。
- 列表单独滚动：`touch-action: pan-y` + `-webkit-overflow-scrolling: touch`。酒馆手机版会给 `body` 设 `touch-action:none`，不加这条会滚不动。
- 排版和收纳本身跟屏幕宽度无关，手机版和桌面版规则共用同一份配置。

---

## 原理与边界

- **绝不搬动节点**。排版只做三件事：给按钮写 `flex order`、在 `#qr--bar` 里插几个零高断行占位、给它加一个布局 class（`.bl-qr-layout`，让各脚本的 `.qr--buttons` 变 `display:contents`）。
  按钮始终留在它自己的容器里——酒馆助手（Tavern Helper）是靠"清空自己的子容器"来销毁脚本按钮的，节点一旦被搬走，它关不掉，就会留下点不动的幽灵按钮，而且我们的重扫还会把幽灵一直摆出来。
- **外观零侵入**：按钮仍然处在 `#qr--bar > .qr--buttons` 的 DOM 链里，颜色、边框、字号、hover 全部沿用酒馆原生样式。
- **重建后自动重放**：酒馆和脚本会整块重建这个栏，插件用 `MutationObserver` + 2.5 秒兜底自检，按按钮指纹（`id` → `data-i18n` → 文本 → `title`）把规则重新贴回去。
- **认领以「同一容器内」为准**：两个脚本都叫「重跑工作流」时，按出现顺序一一对应。
- **悬浮球靠 `id/class/text` 认领**，元素被销毁重建后如果 class 全变了，可能认不回来，重新勾一次即可。
- 规则存在本设备 `localStorage['button-layout:config']`（同时同步 `extension_settings`），跟着酒馆设置走。
- **悬停显示只加 body class**（`bl-qr-hover-show`，自动高度再加 `bl-qr-height-auto`）：CSS 把 `#qr--bar` 高度收到 `0.1px`，悬停 `#send_form` 时按 `--bl-qr-height` 展开；不删除按钮，也不改排版规则。

---

## API

```js
ButtonLayout.open();                 // 打开面板
ButtonLayout.apply();                // 立刻重放一次
ButtonLayout.snapshot('qr');         // [{ key, text, hidden }]
ButtonLayout.setRows('qr', [[...]]); // 直接写规则（仅快捷回复栏）
ButtonLayout.scanBalls();            // [{ key, label }]
ButtonLayout.hideBall(key);          // 收纳某个悬浮球
ButtonLayout.restoreAllBalls();      // 全部放回
ButtonLayout.setQrHoverShow(true);   // 快捷回复栏：悬停时显示（false 关闭）
```

---

## 文件

| 文件 | 说明 |
| --- | --- |
| `manifest.json` | 酒馆扩展清单 |
| `index.js` | 全部逻辑（无依赖，IIFE） |
| `style.css` | 主题跟随 `--SmartTheme*`，含手机端样式 |
| `demo.html` | 本地测试页（模拟快捷回复栏 / 魔杖菜单 / 悬浮球 + 40+ 条断言） |

`demo.html` 可以直接用浏览器打开，断言结果会打在页面上；也可以用无头 Chrome 跑。

---

## 变更记录

### v1.3.2

- **修掉「保留」勾选框点了没反应**：`applyQrOrder` 重放时以前每次都先删光再重建断行占位，`MutationObserver` 因此再次触发重排，面板每帧都被 `renderPanel()` 替换；鼠标按下和抬起落在不同节点上，点击事件不成立。现在断行占位复用已有节点，只增删差额；观察器也会忽略自己插/删的 `.bl-break`。
- `demo.html` 新增回归断言：重复应用排版不重建断行占位、打开面板后列表不会被反复重建。

### v1.3.1

- 快捷回复栏的悬停与折叠改用与毛球点心铺（Acsus-Paws-Puffs）相同的方式：`height: 0.1px` + `transition: all 0.5s ease`，`#send_form:hover` 时展开，空栏隐藏；
- 新增「固定展开高度」（20–60px，默认 30px）和「自动高度」选项，两者互斥；
- 不再用 `focus-within` 或 `#form_sheld` 触发，改为纯 hover；`demo.html` 断言同步更新。

### v1.3.0

- 新增「快捷回复栏：悬停时显示」开关：平时收起快捷回复栏，悬停输入区或聚焦输入框时展开，手机端点输入框也能展开；
- 设置写入 `button-layout:config`，刷新后保留；
- `demo.html` 补充了悬停显示和面板开关的断言。

### v1.2.0

- **重写排版内核：不再搬动任何节点。** 之前把按钮剪到自建行容器里，导致酒馆助手按"清空自己容器"销毁按钮时碰不到它们——按钮会变成关不掉、点了没反应的幽灵节点，重扫还会一直把它们摆回来。现在改用 `flex order` + 零高断行占位 + `.qr--buttons{display:contents}`，按钮留在原位。
- **修掉"魔杖菜单再也打不开"**：删掉了捕获阶段抢先改 `menu.style.display` 的监听。酒馆 `popup-menu.js` 就是靠 `display === 'none'` 判断开/关，提前改状态会让它误判成"已打开"从而执行关闭。
- 新增回归断言：幽灵按钮不复活、点魔法棒能正常开菜单。

### v1.1.1

- **不再改字号/颜色**：快捷回复栏的自建行复用酒馆的 `.qr--buttons` 类，按钮的颜色、边框、字号、hover 全部走酒馆原生规则（之前少了这层壳，按钮样式会掉）。
- **打开面板会收起魔杖菜单**：不再去点魔法棒（那一下会把它重新打开），改为直接收起并让出层级；面板层级提到菜单之上，不会被盖住。下次点魔法棒会自动恢复菜单。
- **真的会保存了**：配置写进本设备 `localStorage`，并用动态 `import('/scripts/extensions.js')` 挂上酒馆的 `saveSettingsDebounced`；面板底部新增 `💾 保存`。

### v1.1.0

- 魔杖菜单改为「只收纳、不分行」。
- 新增悬浮球发现与逐个收纳（`visibility` 隐藏，保留盒子坐标）。
- 手机端底部抽屉、遮罩、40px+ 触控目标。
