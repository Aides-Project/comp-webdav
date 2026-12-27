# Aides 的 WebDAV 组件

[English](README.md)

## 概览 {#overview}

在一个选定的文件夹内浏览文件、核对版本，或把单个文件另存到本地。1.3.0 开发版保留原来的手动 WebDAV 连接，增加独立的 Nextcloud 登录和文件入口。升级不会自动登录或扩大旧授权。

## 功能 {#features}

- 逐层浏览文件夹，查看名称、类型、大小、修改时间、强 ETag 和异常状态。
- 预览所选版本，或下载临时副本后另存为新文件。单次上传和下载上限为 32 MiB。
- 上传新文件或单独批准覆盖指定版本。宿主回读文件并核对 SHA-256 摘要。
- 在已授权根目录内新建文件夹、复制文件、移动文件或改名。复制和移动禁止覆盖。
- 单独允许后，在 Nextcloud 查看所选文件至多 50 条历史版本信息。部分结果可能省略较早版本。如需恢复请到原站处理。
- 单独授权刷新后，小组件可读取根目录下最近八项变更的快照。不会递归扫描、删除文件或修改共享设置。

## 使用入门 {#getting-started}

正式安装使用 Aides 已签名的官方目录。GitHub 仅展示变更说明。开发包只用于隔离的调试工作区。

### 登录 Nextcloud

1. 在设置的账户页面为 WebDAV 选择 Nextcloud，核对 HTTPS 实例、端口和部署子路径。例如实例安装在 `/team` 时填写 `https://cloud.example:8443/team`。不要附加登录地址或 DAV 路径。只对可信的内网实例开启私网访问。
2. 先允许 `dav.list`。在发起设备的默认浏览器中登录并完成双因素验证。等待确认时可以取消，超过 20 分钟须重新开始。不要把登录链接、轮询令牌或应用密码交给聊天。
3. 在目标领域为 Nextcloud 选择一个文件夹，例如 `/Work Space`。只有希望允许整个文件树时才选 `/`。绑定 Nextcloud 视图并检查第一层内容。在视图内使用相对名称，目录留空表示已选根目录。
4. 切换账号时重新选择连接和对应目录，操作前核对领域和连接名称。授权失效后用原实例、原身份重新连接。更换部署路径或账号请另建连接。

宿主通过 [Login Flow v2](https://docs.nextcloud.com/server/stable/developer_manual/client_apis/LoginFlow/index.html) 领取专用应用密码，并通过 OCS 查询本人 UID。用于登录的邮箱可能和 DAV 路径中的 UID 不同。应用密码在服务器上可能具有广泛权限，工作区宿主会另外限制来源、目录和用途。日历与通讯录分别登录、选择集合并授权。

### 手动连接 WebDAV

1. 建议在服务器端使用仅可访问目标目录的专用账号并生成可撤销的应用密码。每个 HTTPS 目录建立独立连接，名称应便于辨认。
2. 输入不含冒号的用户名和最终目录网址，例如 `https://dav.example:8443/remote.php/dav/files/test/Work%20Space/`。网址中的空格编码为 `%20`，不得含凭据、查询或片段。宿主拒绝重定向。
3. 核对账号、目录、端口和私网选项后，只在原生密码框中填写应用密码。先选 `dav.list`，在领域内绑定连接、资源 `dav` 和文件视图。测试通过仅说明目录可达，不证明有写权限。

## 示例 {#examples}

- 目录填写 `Reports`，从偏移量 0 开始浏览，选中 `June.pdf` 后预览。PDF 可选 1 到 500 范围内的有效页码。文件大小和强 ETag 必须可验证。手动 WebDAV 中请先设置文件名和页码，修改选项会使临时结果失效。
- 已授权 Nextcloud 历史版本时，查询该文件的[版本列表](https://docs.nextcloud.com/server/stable/developer_manual/client_apis/WebDAV/versions.html)。宿主复核当前文件及服务器文件编号。文件已更改或移出根目录时，请重新选择。未启用版本功能不影响普通浏览。
- 选中已授权的本地模型、连接和技能后，问“昨天 Reports 中哪些文件发生变化？”核对时区、缺失时间和分页情况。视图每次最多 50 行，聊天最多 10 行。部分结果或失败不能证明目录为空。
- 要给文件改名，目标填写同目录下完整的新相对路径。复制或移动的目标目录必须已经存在。路径中直接使用原名，如 `报告/图 100%.txt`。不要输入网址、点路径段、转义串或首尾斜线。

### 另存或整理 Nextcloud 文件

在领域内打开绑定到目标账号和文件夹的 **Nextcloud 文件**，从列表选中文件。**预览所选文件**仅读取当前版本。**查看历史版本**需要单独授权，最多显示最近的 50 个历史版本，按时间从新到旧排列，仅供查看。

要另存副本，请在所选文件上选择**下载临时副本**。核对另存名称，保留原扩展名，选择**复核本机另存副本**。这需要存储权限和工作区主机上的可写输出文件夹。暂存后仍可修改另存名称和预览页码。切换目录、编辑其他字段或失去权限后，请恢复访问，从列表重新下载。

上传新文件时，填写新文件的完整相对路径，选择已授权的本机来源文件并核对 SHA-256 摘要。替换、复制、移动或改名前，先核对当前路径，再粘贴带英文双引号的强 ETag。替换需单独复核。复制和移动要求目标位置尚无同名项目。改名时只修改路径末尾的名称。请求超时后，重试前请核对回执和两个路径。

### 查看 Nextcloud 文件变更

在领域中选择**查看 Nextcloud 文件变更**和目标 Nextcloud 文件夹。使用获准的本地模型，启用 `dav.list`、`dav.agent`、`dav.local` 和所需的读取操作。试问“昨天改了哪些文件？”，核对日期、时区和结果范围。每次仅查一层，最多十项，请单独请求下一页。查单个文件可问“报告/六月.pdf 何时修改？”。查看文件内容、版本和修改文件请打开原生 Nextcloud 页面。不要在聊天中粘贴登录信息。

### 最近文件

在“编辑小组件”中选择“WebDAV 最近更改”或“Nextcloud 最近文件”。两种预览各用一组虚构的名称和修改时间，不访问服务器。小号显示一项，默认中号最多显示三项，大号最多显示六项。仪表盘仅读取所选连接已授权的快照。

**Nextcloud 最近文件**读取单个文件夹的上次快照。在领域内选择 Nextcloud 连接和文件夹，授予 `dav.list` 和 `dav.sync`，允许展示和 `snapshot`。要更新快照，还需单独允许该文件夹的存储和自动化，并为 `refresh` 授权定时联网。小组件自身不会执行刷新。快照按可用的修改时间排列，最多包含本层八个文件或文件夹。请核对连接、状态和上次刷新时间。快照缺失或过期时，无法据此判断文件夹现状。请在同一连接的 **Nextcloud 文件** 中查看当前目录。

## 使用条件 {#requirements}

开发版需要 Aides 0.8.6 或更新版本、chatSummary v1、widgetPresentation v1 和对应的 Nextcloud 宿主支持。旧版 Aides 0.8.0 可继续使用 WebDAV 1.0.0。服务器需提供有效的 HTTPS 证书并可由工作区宿主访问。服务端费用、配额及历史版本保留期由实例运营方决定。覆盖写入要求服务端严格实施版本条件。

## 权限 {#permissions}

| 操作 | 在 dav.list 以外所需权限 |
| --- | --- |
| 浏览与检查 | 无，只读一层或单个对象 |
| 预览或下载 | dav.read |
| 本地另存 | 输出目录创建权限，Nextcloud 还需保存用途授权 |
| 新上传 | dav.create、dav.read 和本地源读取权限 |
| 条件覆盖 | dav.replace、dav.read 和本地源读取权限 |
| 新建文件夹或复制 | dav.create |
| 移动或改名 | dav.move |
| Nextcloud 历史版本 | dav.versions，仅限手动查询 |
| 最近变更 | dav.sync，刷新另需网络、自动化和存储授权 |

各项操作和服务器权限还须同时允许。Nextcloud 聊天仅支持明确选定的本地模型和元数据，须另授予 `dav.agent`、`dav.local`。不会把文件内容、历史版本或写操作交给聊天。手动 WebDAV 的聊天保留原有本地或云端选择，云端需单独允许 `dav.cloud`。文件名和元数据也可能敏感。

根目录支持增量同步时，Nextcloud 刷新使用集合令牌，否则比较当前一层的 ETag。小组件只展示已提交的快照。刷新失败请先核对连接和上次成功时间，过期快照不能代替备份。遇到 409、412 或版本不明时重新读取、核对草稿并重新审批。若请求超时，先查来源、目标和回执，不要直接重发。

断开 Nextcloud 前核对受影响的连接。撤销应用密码失败时，本地仍断开，请到原站个人安全设置中移除对应密码。手动连接需另行在服务器上撤销应用密码。各来源可单独关闭。升级不会迁移用户文件，回退前先断开新来源，在调试工作区恢复已验证旧包并检查原手动连接。

## 开发 {#development}

使用 Node.js 24.12 或更新版本，将 AIDES_COMPONENT_CLI 指向支持 `connectors/` 包目录、chatSummary v1、widgetPresentation v1 和 Nextcloud 的工具版本中的 cli/index.mts 绝对路径。发布前需将[工作流](.github/workflows/check.yml)固定到兼容的上游提交。只用空输出目录和合成测试数据。

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/nextcloud-contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

在隔离环境中验证手动连接升级、回滚、同名根目录、单项撤权、权限不足、版本冲突及丢失回执。分别检查英语和简体中文的空状态、错误和窄窗。更多调试命令见英文说明。

## 参与贡献 {#contributing}

参见[开发检查表](AGENTS.md)和[贡献说明](CONTRIBUTING.md)。提交合成回归样例并记录权限、兼容性、归档摘要及[变更](CHANGELOG.md)。不要将安装包或真实凭据提交到仓库。

## 许可 {#license}

[MIT](LICENSE)。保留版权和许可声明。
