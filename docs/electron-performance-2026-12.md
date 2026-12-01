# Electron 性能优化取舍（2026-12）

本轮暂停 WinUI3 工作。现有 Electron 架构使用虚拟瀑布流、磁盘缩略图、独立图库 worker、图像预览 worker 和有限目录返回缓存；优化这些热路径比引入另一层框架更合适。

## 已落地

- 导入摘要重复写 hidden 会触发玻璃表面全量失效；相同状态不再反复写 DOM，避免检索期间频闪。
- 页面 Ctrl+滚轮直接驱动外观滑条 controller 的完整数值范围，跨目录不保留旧滚轮目标。
- 可视卡片仍保留约一屏 overscan；数据拉取和独立封面预热覆盖上下两屏，最大每方向 2400 CSS px。预热最多4并发、64张、24 MiB估计RGBA，以低优先级执行；路线切换清理队列和引用。按缩略图生成器允许的最大竖版尺寸 tier × round(tier × 1400 / 1024) 预留RGBA预算，实际 Chromium/GPU 占用仍需测量。
- 当前路线离屏已解码卡片复用上限96张/48 MiB，保持内容、尺寸tier和位置一致性校验。目录返回缓存仍受原共享180卡片预算限制，避免扩大预热同时扩大活跃DOM。
- 仅首批最多2张关键图使用 high，其余可视图默认优先级、视口外 low。
- 安装器构建快照补入 build 输入，防止主题和图片修改没有进入发布溯源。NSIS颜色必须使用编译期常量，运行时寄存器会变成黑色。

## 检索与采用依据

1. [Electron官方性能建议](https://www.electronjs.org/docs/latest/tutorial/performance)：先剖析，再优化热点；主进程不阻塞、长任务worker化、延迟非关键模块、避免不必要依赖。现有worker架构已经满足主要方向，本轮不再增加worker数量。
2. [Building High-Performance Electron Apps](https://www.johnnyle.io/read/electron-performance)（2025）：清理监听器/子进程、低优先级工作空闲执行、缓存到期与裁剪、长时间测量。采用有界预热和切换清理，不采用无限驻留图像。
3. [Electron Memory Optimization: Fixing Leaks in Data-Heavy Apps](https://tibicle.com/blog/electron-memory-optimization-fixing-leaks-in-data-heavy-apps)：通过重复操作后的内存平台期区别缓存和泄漏；worker只适合明确CPU瓶颈。本轮不以增加线程代替图像生命周期管理。
4. [StitchVue图库工程实践](https://github.com/PavelKull/StitchVue)：虚拟化、后台优先解码、磁盘缩略图、目录切换安全。该项目使用Tauri，可借鉴图库管线设计，不能据此宣称Electron实测收益。
5. modern-web-guidance `performance`："DO restrict cache sizes and expiry"；`optimize-image-priority`：只给1–2张关键图 high，避免并发资源竞争。

## 保留的测量边界

扩大预热提高了有限内存预算，目标是减少快速滚动新卡片的空白时间，不承诺任意速度下零空白。冷磁盘、网络封面、损坏图片和高DPI仍受解码/IO上限影响。未基于不明测量移除安全设置、关闭硬件加速或增加框架依赖。正式安装器原生页面与包内Electron需要分别验收；载荷启动不能代替安装向导视觉检查。
