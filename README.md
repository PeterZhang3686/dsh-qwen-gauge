![千问额度条图标](./icon.svg)

# 千问额度条

> 千问额度条（Qwen Gauge）— 在 DeepSeek Harness 侧栏显示千问 Token Plan 个人版剩余额度的进度条。

[功能特性](#功能特性) · [运行要求](#运行要求) · [安装](#安装) · [配置](#配置) · [使用说明](#使用说明) · [工作原理](#工作原理) · [开发与测试](#开发与测试) · [English](#english-overview)

## 功能特性

- **侧栏额度进度条**：在侧栏底部、账户区域上方显示剩余额度比例；正常状态使用主题强调色渐变（回退色为蓝紫色），剩余低于 20% 转为橙色，低于 10% 转为红色。
- **详情卡片**：悬停、键盘聚焦或固定后查看剩余百分比、重置时间与数据更新时间；将指针悬停或键盘聚焦在百分比上，可查看“剩余量 / 总量”。
- **快捷操作**：左键单击进度条发起刷新；右键固定详情；卡片右上角提供“打开千问控制台”“设置”“固定详情”三个图标按钮。
- **Host 轮询与状态管理**：默认每 5 分钟由 DSH Host 轮询，支持 30–3600 秒整数间隔；并发刷新会合并为一次上游请求，登录失效时暂停自动轮询。
- **本地凭证保护**：Cookie 仅保存在本机 DSH 凭证存储中，不会出现在浏览器状态快照、源码或插件日志中。
- **双语与可访问性**：内置简体中文与英文文案，支持键盘操作、设置对话框焦点约束以及 `prefers-reduced-motion`。

## 运行要求

| 项目 | 要求 |
| --- | --- |
| 宿主 | DeepSeek Harness `^0.4.0-rc.2`（当前运行版本为 `0.4.0-rc.2`） |
| 界面 | DSH Web UI，侧栏需处于宽布局；收起或过窄时不会渲染进度条 |
| 千问账户 | 千问 AI 平台 Token Plan **个人版**，区域为 `cn-beijing` |
| 登录方式 | 浏览器控制台会话 Cookie（不是 API Key，也不使用官方 OpenAPI） |
| 网络 | 可访问 `platform.qianwenai.com` 与 `cn-beijing-cs-data.qianwenai.com` |
| 运行时依赖 | 无第三方运行时依赖，无需构建步骤 |

> 本项目为非官方插件，与千问、阿里云或 DeepSeek 官方无关联。插件读取的是千问控制台网页使用的额度接口，接口或页面结构变化可能导致读取失败。

## 安装

当前包 `@local/dsh-qwen-usage` 标记为 `private`，不发布到 npm，安装时从 GitHub 仓库或本地目录读取源码。项目没有第三方运行时依赖或安装期构建脚本。

### DSH Desktop / Web 界面

1. 打开本仓库的 GitHub 页面，点击 **Code → HTTPS** 复制仓库地址；也可以先按下方命令把仓库克隆到本地。
2. 打开 DSH，进入 **插件** → **已安装** → **添加插件**。
3. 输入上一步复制的 GitHub 仓库地址或 `github:` 简写，或选择克隆后仓库根目录的本地绝对路径；仓库根目录需包含 `package.json`。
4. 按界面提示完成安装；若提供 **立即启用**，选择启用。
5. 启用后，进度条会出现在 DSH 侧栏底部的账户区域上方。

### DSH CLI

已安装 `dsh` 命令时，可以先克隆仓库再从本地目录安装：

```bash
# 克隆仓库（也可以从 GitHub 仓库页面复制 SSH 地址）
git clone https://github.com/PeterZhang3686/dsh-qwen-gauge.git

# 从本地仓库目录安装到指定 profile
dsh plugin --profile <profile> add ./dsh-qwen-gauge

# 启动对应 profile
dsh --profile <profile>
```

请将 `<profile>` 替换为实际 profile 名称。DSH 也支持 `github:PeterZhang3686/dsh-qwen-gauge` 写法。安装后若未自动启用，请在 **插件** 页面启用 `@local/dsh-qwen-usage`。

## 配置

首次启用时进度条处于“尚未配置”状态，需要添加千问控制台的会话 Cookie。

### 获取 Cookie

1. 在浏览器中登录[千问 Token Plan 控制台](https://platform.qianwenai.com/home/analytics/token-plan/individual?region=cn-beijing)。
2. 打开浏览器开发者工具（`F12`），进入 **网络 / Network** 面板。
3. 在控制台刷新用量，或在 Network 面板中筛选 `tokenplan` / `usage` 请求。
4. 选择个人的 Token Plan 用量请求（路径包含 `tokenplan/personal/api/v2/usage`）。
5. 在请求标头（Request Headers）中复制完整的 `Cookie` 值。

> 不要只复制 `document.cookie`：部分登录凭证是无法通过脚本读取的 HttpOnly Cookie。不要将 Cookie 粘贴到 Issue、聊天记录或截图中。

### 在插件中保存

1. 将鼠标悬停在进度条上，点击详情卡片右上角的齿轮图标打开设置。
2. 将完整的 Cookie 粘贴到“登录凭证（Cookie）”输入框中，可点击“显示 / 隐藏”核对内容。
3. 按需设置自动刷新间隔：取值 `30`–`3600` 的整数秒，默认 `300` 秒。
4. 点击 **保存并验证**。插件会先保存设置，再立即向千问发起一次刷新以验证凭证。

说明：

- 插件接受原始 Cookie 请求头值，也会自动去掉开头的 `Cookie:` 前缀。
- Cookie 必须包含 `name=value` 形式、总长度不超过 16384 个字符，且不能包含换行或非 ASCII 字符。
- 已保存的 Cookie 不会回显。输入框留空保存只会更新刷新间隔，不会清除已有凭证。
- 若提示“已保存，但暂时无法验证”，设置已经写入；请根据错误提示修复后再次保存，或点击进度条重试。

## 使用说明

| 操作 | 效果 |
| --- | --- |
| 悬停进度条，或使用键盘聚焦进度条 | 展开详情卡片 |
| 左键单击进度条 | 发起一次额度刷新；并发刷新由 Host 合并 |
| 右键单击进度条，或按 `ContextMenu` / `Shift+F10` | 固定详情卡片 |
| 悬停或键盘聚焦详情中的百分比 | 显示“剩余量 / 总量” |
| 点击卡片右上角的“在系统默认浏览器中打开千问” | 打开千问控制台 |
| 点击卡片右上角的齿轮 | 打开设置对话框 |
| 点击卡片右上角的图钉 | 固定或取消固定详情卡片 |
| 按 `Esc` | 关闭详情卡片或设置对话框，并在适用时归还焦点 |

详情卡片展示：

- **剩余百分比**：按 `remainingFraction × 100` 以一位小数显示。
- **剩余量 / 总量**：数值来自千问接口的 credits，使用千位分隔并最多保留两位小数。
- **重置时间** 与 **数据更新**：以 `YYYY-MM-DD HH:mm:ss` 显示，使用浏览器本地时区。
- **刷新失败状态**：保留并标注上次成功数据，同时显示错误原因与处理建议。

状态与行为：

- 正常状态下进度条使用主题强调色渐变；剩余低于 20% 为橙色，低于 10% 为红色。
- 未配置、加载中或出错时，进度条显示为中性色；刷新进行中会显示扫光动画。
- 固定详情后，卡片不会因鼠标移开或点击外部而关闭；再次点击图钉可取消固定，按 `Esc` 可关闭详情卡片。
- 移动端窄视口、侧栏收起或侧栏不可见时，不渲染进度条；重新处于宽布局后会恢复读取状态。

## 工作原理

```text
千问控制台与额度接口
        ▲   HTTPS：Cookie + SEC_TOKEN（仅由 Host 发起）
        │
DSH Host
  ├─ 本地 DSH 凭证存储（qwen-usage/settings）
  ├─ 轮询控制器：定时刷新、登录失效暂停、并发去重
  └─ 同源鉴权路由：/_dsh/qwen-usage/*
        ▲
        │  同源 JSON，仅返回不含凭证的状态快照
        │
DSH Web 侧栏（client.js）
```

1. DSH Host 启动时读取本机凭证。若已配置 Cookie，会立即刷新一次，并按设定间隔继续轮询。
2. 每次刷新先请求千问控制台页面，从服务端渲染内容中提取 `SEC_TOKEN`；随后携带同一 Cookie 和表单参数 POST 到额度接口。
3. Host 从响应中读取 `per1MonthUsedCredits`、`per1MonthTotalCredits`、`per1MonthResetTime`，计算剩余额度与比例，并生成不含 Cookie、`SEC_TOKEN` 或响应头的状态快照。
4. 侧栏的额度数据请求仅发往 DSH Host：侧栏为宽布局且页面可见时每 3 秒读取一次 `/state`；左键刷新时调用 `/refresh`；保存设置时调用 `/settings`。
5. 修改 Cookie 时，Host 会等待旧的刷新请求结束，清除旧数据的展示后再验证新凭证，避免不同账户的数据混用。

### Host 内部路由

以下路由仅用于插件自身的 Client 与 Host 通信，不属于稳定的公共 API：

| 方法与路径 | 用途 | 访问控制 |
| --- | --- | --- |
| `GET /_dsh/qwen-usage/state` | 返回当前状态快照 | DSH 鉴权 + 同源校验；`Cache-Control: no-store` |
| `POST /_dsh/qwen-usage/refresh` | 立即刷新并重新安排下一次轮询 | DSH 鉴权 + 同源校验 + `X-DSH-Qwen-Usage: 1` |
| `POST /_dsh/qwen-usage/settings` | 校验并保存 Cookie / 刷新间隔，然后立即验证 | 同上一行，另要求 JSON 请求体不超过 32 KiB |

状态快照包含 `revision`、`ready`、`configured`、`refreshing`、`data`、`error`、`lastAttemptAt` 和 `settings`，不包含 Cookie 或 `SEC_TOKEN`。

## 安全与隐私

- **本地存储**：Cookie 与刷新间隔保存在本机 DSH 凭证存储的 `qwen-usage/settings` 记录中，不写入浏览器 `localStorage`、源码或插件日志。
- **最小暴露**：返回给浏览器的状态快照不包含 Cookie 或 `SEC_TOKEN`；设置输入框默认隐藏明文，且不回显已保存凭证。
- **限制发送目标**：Cookie 仅发往 `platform.qianwenai.com` 与 `cn-beijing-cs-data.qianwenai.com`；HTTP 重定向不自动跟随，而是按登录失效处理，避免凭证被转发到其他站点。
- **路由保护**：依赖 DSH 路由鉴权，并校验同源请求；所有写操作还要求自定义请求头 `X-DSH-Qwen-Usage: 1`。
- **错误脱敏**：上游错误只向浏览器暴露稳定的错误码，不返回千问响应体、响应头或请求细节。
- **敏感凭证提示**：Cookie 等价于你的千问登录会话，请像保护密码一样保护它。插件不会主动撤销千问会话；在千问控制台退出登录或修改密码后，该 Cookie 通常会失效。

## 错误处理

| 错误码 | 含义 | 行为与处理 |
| --- | --- | --- |
| `NOT_CONFIGURED` | 尚未保存 Cookie | 不发起轮询；在设置中粘贴 Cookie 并保存验证 |
| `AUTH_EXPIRED` | Cookie 失效、登录重定向或页面缺少 `SEC_TOKEN` | 暂停自动轮询；更新 Cookie，或手动点击进度条重试成功后恢复 |
| `INVALID_COOKIE` / `INVALID_INTERVAL` | Cookie 或刷新间隔格式不合法 | 在写入前拒绝；按设置提示修正 |
| `TIMEOUT` / `NETWORK` | 单次上游请求超过 15 秒，或网络不可达 | 保留上次成功数据；随后按间隔自动重试 |
| `UPSTREAM_UNAVAILABLE` / `UPSTREAM_REJECTED` / `SCHEMA_ERROR` | 千问服务异常、拒绝请求，或响应格式不符合预期 | 保留上次成功数据；可手动重试，若持续失败请检查接口或更新插件 |
| `STORAGE_ERROR` / `INTERNAL_ERROR` / `HOST_ERROR` / `HOST_UNREACHABLE` | 本地凭证存储、插件或 DSH 后端异常 | 检查 DSH 运行状态、插件是否启用及 Host 日志后重试 |

## 开发与测试

项目使用原生 ESM 与 Node.js 内置测试运行器，无第三方依赖，也不需要安装依赖或构建：

```bash
# 运行全部测试
npm test

# 仅做 JavaScript 语法检查
npm run check
```

当前测试共 43 项，覆盖：

- 千问适配器：Cookie / 间隔校验、`SEC_TOKEN` 提取、响应解析、错误分类与超时中止；
- 控制器：首次启动、凭证持久化、轮询调度、登录失效暂停与恢复、并发刷新合并；
- Host 路由：状态缓存头、同源与自定义请求头校验、请求体限制、错误脱敏；
- Client：中英文文案一致性、快捷键与可访问性、卡片定位、金额提示、悬停/固定逻辑及样式约束。

测试与语法检查已在 Node.js `v24.18.0` 下通过；当前运行宿主版本为 DSH `0.4.0-rc.2`。修改插件代码后，请重新加载或重启对应的 DSH profile 以应用变更。

## 项目结构

```text
.
├── index.js              # Host 入口：注册轮询控制器与鉴权路由
├── client.js             # Client 入口：侧栏进度条、详情卡片、设置对话框、双语与样式
├── lib/
│   ├── controller.js     # 凭证读取、轮询状态机、刷新调度与设置更新
│   ├── qwen-api.js       # 千问控制台/额度接口适配、输入校验与错误分类
│   └── routes.js         # 同源 Host 路由、请求体限制与错误脱敏
├── locale/
│   ├── zh.json           # 插件管理界面的中文元信息
│   └── en.json           # 插件管理界面的英文元信息
├── test/
│   ├── qwen-api.test.mjs
│   ├── controller.test.mjs
│   ├── routes.test.mjs
│   └── client.test.mjs
├── assets/
│   └── icon-180.png      # awesome-dsh-plugin 条目可选图标（180×180 位图）
├── cordis.patch.yml      # DSH bundle 的插件插入声明
├── .gitignore            # 本地依赖、构建产物与临时文件忽略规则
├── icon.svg              # 插件图标
├── package.json          # 包清单、DSH bundle/client 声明与脚本
├── README.md             # 项目说明
└── LICENSE               # MIT 许可证
```

## 已知限制

- 仅适配千问 AI 平台 **Token Plan 个人版** 的 `cn-beijing` 区域，不覆盖企业版、团队版或其他区域。
- 依赖控制台页面中的 `SEC_TOKEN` 与网页额度接口；千问调整页面或接口后，插件可能需要更新。
- 仅保存一份有效凭证，即同一时间监控一个千问账户；不提供多账户切换、历史曲线或通知提醒。
- 设置界面不提供“清除已保存 Cookie”的按钮；输入框留空保存不会删除已有凭证。
- 侧栏收起或处于窄布局时不显示进度条，也不会在后台渲染详情卡片。
- 时间按浏览器本地时区展示；额度数值按接口返回的 credits 格式化展示（千位分隔，最多两位小数）。

## English Overview

**Qwen Gauge** (`@local/dsh-qwen-usage`) is an unofficial DeepSeek Harness bundle that shows a compact remaining-allowance bar for Qianwen AI Platform **Token Plan Individual** (`cn-beijing`) in the sidebar footer.

- Polls from the DSH Host every 300 seconds by default (30–3600 seconds configurable), merges concurrent refreshes, pauses automatic polling when authentication expires, and keeps the last successful reading across transient failures.
- Stores the Qianwen console Cookie in the local DSH credential store and never exposes it to the browser snapshot or plugin logs.
- Requires DSH `^0.4.0-rc.2`, a wide sidebar, and a Qianwen Token Plan Individual account in `cn-beijing`.
- The package is marked `private` and is not published to npm. Install it through **Plugins → Add plugin** using the GitHub repository address or an absolute local path, or clone the repository and run `dsh plugin --profile <profile> add ./dsh-qwen-gauge`. No build step or dependency installation is required.
- Run `npm test` and `npm run check` for verification. See the Chinese sections above for configuration, Cookie acquisition, security details, and limitations.

## 许可证

本项目基于 [MIT License](LICENSE) 开源。千问、Qianwen AI、DeepSeek Harness 等名称归其各自权利人所有。
