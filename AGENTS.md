# AGENTS.md

## 本机开发环境偏好

- 优先使用 D 盘保存项目、依赖缓存、全局包和开发工具。
- 项目目录优先放在 `D:\Dev\projects` 或当前 D 盘项目目录。
- npm 缓存优先使用 `D:\Dev\nodejs\npm-cache`。
- npm 全局包目录优先使用 `D:\Dev\nodejs\npm-global`。
- 新安装的 CLI 工具和开发工具优先放在 `D:\Dev\tools`。
- SDK、运行环境优先放在 `D:\Dev\sdk`。
- 通用缓存目录优先放在 `D:\Dev\cache`。
- 不要直接移动 `C:\Program Files`、`C:\Users\...\AppData` 下的已安装软件目录，避免破坏 PATH、注册表、卸载信息和软件更新。
- 安装新工具前，先说明安装内容、用途、默认位置、是否可安装到 D 盘、是否需要管理员权限。
- 如果某些系统组件、驱动、Windows 运行库或 Microsoft Store 应用必须安装到 C 盘，先说明原因，不要强行迁移。
- 优先保证项目稳定运行，不要为了迁移到 D 盘破坏现有环境。
