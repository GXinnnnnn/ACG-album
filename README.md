# ACG-album

**给硬盘里的 ACG 收藏，一个想常常打开的相册。**

ACG-album 是一款面向 **Windows 与 macOS** 的本地收藏相册，适合整理游戏 CG、角色插画、动画截图、设定集和日常照片。沿用现有文件夹结构，把收藏变成封面卡片和连续瀑布流；通过 Bangumi 关联作品与角色资料，为相册补上名称、简介和封面，让收藏更好看，也更好找。

**当前版本：1.2.5 · Windows x64 / macOS Universal · MIT License**

[下载安装](#下载与版本选择) · [主要功能](#主要功能) · [开始使用](#开始使用) · [界面预览](#界面预览)

## 下载与版本选择

**Windows 日常使用推荐 Standard；需要完整本地资料检索时选择 Full。Mac 使用同一个 Universal 完整包，兼容 Apple Silicon 与 Intel。** 点击下表中的文件名即可直接下载，也可以打开 [全部版本与附件](https://github.com/GXinnnnnn/ACG-album/releases/tag/v1.2.5)。

| 平台与版本 | 安装包／压缩包（点击下载） | 随附内容与使用方式 |
| --- | --- | --- |
| 🪟 Windows x64 · Electron Standard | [ACG-album-Setup-1.2.5-Standard.exe](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-Setup-1.2.5-Standard.exe) | 本地相册、联网匹配与资料补全；离线资料库可按需下载 |
| 🪟 Windows x64 · Electron Full | [ACG-album-Setup-1.2.5-Full.exe](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-Setup-1.2.5-Full.exe) | 软件本体与完整 Bangumi 离线资料库，一次安装 |
| 🍎 macOS · Electron Full | [ACG-album-Setup-1.2.5-Full-universal.dmg](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-Setup-1.2.5-Full-universal.dmg) | Apple Silicon／Intel 通用，附完整离线资料库 |
| 🪟 Windows x64 · WinUI3 原生版 | [ACG-album-WinUI3-1.2.5-win-x64.zip](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-WinUI3-1.2.5-win-x64.zip) | 独立原生应用，完整解压后启动；离线资料库可按需下载 |

Standard 与 Full 提供相同的 Electron 相册功能，区别在于是否随附离线资料库。浏览本地收藏、联网匹配作品与角色都可直接使用 Standard；独立的「本地资料检索」需要离线资料库，可在「偏好设置 → 应用 → 补全离线资源包」中下载。离线资料不包含在线封面图片，获取封面仍需网络及相应访问权限。

WinUI3 与 Electron 分别保存个人资料，功能范围与使用说明见[发布页](https://github.com/GXinnnnnn/ACG-album/releases/tag/v1.2.5)。安装、切换版本和备份方式见[安装说明](docs/INSTALLATION.md)。

### 源码下载

| 对应程序 | 完整源码包（点击下载） |
| --- | --- |
| Windows／macOS Electron | [ACG-album-1.2.5-full-software-source.zip](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-1.2.5-full-software-source.zip) |
| Windows WinUI3 | [ACG-album-WinUI3-1.2.5-source.zip](https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.5/ACG-album-WinUI3-1.2.5-source.zip) |

源码包供开发、构建和研究使用；日常使用选择上方的安装包或原生应用压缩包即可。

## 主要功能

以下介绍以 Windows／macOS Electron 版为主，围绕本地收藏的浏览、资料整理、媒体查看和个性化展开。

### 相册与浏览

- **文件夹就是相册**：导入作品、角色或普通图片目录，保留原有层级，通过封面卡片和连续目录树浏览收藏。
- **后台导入与续作**：分批建立索引，边导入边浏览，显示扫描和资料匹配进度。正常退出后可继续未完成任务；明确取消的批次不会自动重开。
- **连续浏览**：图片、动画与视频统一呈现，支持详情模式、紧凑瀑布流和媒体筛选。长图保留顶部预览，打开后查看完整内容；相册往返时在缓存范围内恢复浏览位置。
- **搜索、排序与收藏**：按名称查找，按文件原名自然顺序、内容日期、创建时间、修改时间或大小排序，各页面独立记忆选择；收藏常看内容，也可按月份和地点浏览时间线。
- **增量刷新与重命名**：检查新增、移走和变动文件，复用未变化内容。应用内可重命名真实文件或目录，并同步关联、收藏与封面设置；不会覆盖同名目标。

### 作品资料与封面整理

- **Bangumi 自动关联**：按分类配置作品类型、探索深度与角色封面来源，结合原名、译名、别名、类型和续作信息匹配。结果不确定时留给人工选择，未匹配成功时使用本地首图。
- **手动整理优先**：可重新选择作品或角色条目，填写自定义角色名称与简介。单项关联先保存，封面和详情后台补全，后续刷新保留人工设置。
- **封面自由调整**：使用 Bangumi 封面、角色立绘或自选本地图片，拖动位置、缩放构图，也可恢复自动封面；只改变显示参数，不裁切原图。
- **封面确认**：成功关联后自动确认，也可逐项确认或批量确认当前目录的直接子文件夹，方便筛出尚未整理的内容。
- **本地资料检索**：使用离线资料库查询作品、人物／团体和角色，按作品类型或所属作品 ID 缩小范围，查看摘要并打开官方条目；缺少资料库时可进入补全下载。

### 图片、动画与视频

- **多格式查看**：支持 JPEG、PNG、WebP、GIF、BMP、ICO、TIFF、AVIF，以及通过随附离线解码器预览 HEIC／HEIF；按实际内容识别格式，兼容预览不覆盖原图。
- **原图查看器**：双击打开，方向键切换、滚轮缩放、拖动平移。视频优先内播，无法播放时可交给系统默认播放器。
- **图片编辑副本**：裁剪、选择比例、旋转、调整尺寸，以及亮度、对比度和饱和度；对照预览后另存 PNG、JPEG、WebP 或 GIF，拒绝覆盖原件。
- **动画编辑**：GIF 与动态 WebP 支持播放、逐帧查看、截取帧范围、调整帧时长和循环次数。所选动画导出为 GIF，其他格式保存当前帧，也可直接导出当前帧 PNG。

### 主题、玻璃与壁纸

- **明暗主题**：月之亮面与月之暗面随时切换；可选择本机字体、字体阴影与低／中／高动效，遵循系统减少动态效果等可访问性设置。
- **可调玻璃**：切换液态玻璃与磨砂玻璃，分别调整悬浮组件和弹窗透明度。切换栏模糊下方滚动内容，内层控件保持轻半透明。
- **自定义背景**：七张内置壁纸与自定义上传，亮暗主题分别记住所选图片及每张图的位置、缩放；支持编辑、移除、恢复，遮罩和背景模糊独立可调。关闭壁纸即可恢复纯色外观，选图与构图继续保留。
- **卡片与个人主页**：小／中／大档位、连续尺寸滑杆和 Ctrl＋滚轮调节，圆角可调至方角，布局适配窄窗与宽屏。首页标题和说明可原位编辑，也能自定义昵称与头像；个人选择自动保存。

### 离线来源与资料管理

- **失联目录独立处理**：移动盘拔出或目录改名时，保留缓存和人工整理，其他在线来源与新导入仍可使用。可重新连接原路径，或重新匹配现有文件夹的新位置；重新匹配不移动磁盘原图。
- **缓存管理**：查看封面、缩略图和简介缓存的实际位置与占用，迁移存储位置、清理未使用内容或清空后重建；收藏、条目关联及封面构图等整理参数保留。
- **手动检查更新**：从「偏好设置 → 应用 → 应用更新」触发，不随启动联网检查。已是最新版本时只显示提示；有新版时按当前安装内容自动选择对应文件，显示进度，下载校验完成后自动安装并重新打开，保留个人资料与壁纸。
- **补全离线资源**：应用设置中点击「补全离线资源包」，将共用的完整资料库下载、校验并装入程序目录。Electron Windows、Mac 与 WinUI3 使用同一份资源；已有受支持索引时直接识别，不重复下载。

## 开始使用

1. 安装并启动所选版本；需要本地名称检索时选择 Full，或在 Standard 中补全离线资源。
2. 点击侧栏「导入」，选择目录类型和收藏根目录，按需启用 Bangumi 匹配；普通照片可以关闭匹配。
3. 浏览已经出现的相册。需要修正资料、封面或磁盘名称时，右键相应卡片选择操作。
4. 在「偏好设置」调整外观、个人资料、Bangumi Token 和缓存位置；来源失联时使用重新连接或重新匹配入口。

## 安装与版本说明

- **Windows Electron**：运行所选安装器，按提示完成安装。切换 Standard／Full 前先正常退出并备份资料；希望保留完整离线资料库时请选择 Full。从 1.2.4 Full 首次升级到 1.2.5 时，请从发布页手动下载 Full 并覆盖原安装目录，详见[安装说明](docs/INSTALLATION.md)。
- **macOS Electron**：打开 DMG，将应用复制到「应用程序」后启动。同一包适用于 Apple Silicon 与 Intel，采用 Command 快捷键与 Dock 行为，卡片尺寸使用 Command＋滚轮调节。个人资料默认保存在 `Documents/ACG-album`。应用尚未经过 Apple 公证，首次打开如被拦截，可核对来源后按[Mac 安装说明](docs/INSTALLATION.md#macos-full-完整包)处理；构建目标为 macOS 12，系统兼容与验收范围见发布页。
- **Windows WinUI3**：将 ZIP 完整解压到可写目录，运行 `Launch-WinUI3.cmd`。字体、壁纸和运行组件随程序提供，离线资料库通过应用内补全入口下载；应用本体更新使用发布页的完整压缩包。

## 数据与使用说明

- **本地保存**：资料库、设置、收藏和人工整理保存在本机，实际路径可在「缓存与资料库」中查看。浏览、索引与封面调整不改写原件；主动重命名会修改磁盘名称，编辑结果另存副本。
- **按需联网**：Bangumi 匹配发送检索词或条目 ID，并下载资料与封面。公开条目通常可匿名查询；受限资料可能需要在「作品简介」中配置自己的 Access Token，可访问范围由账号权限决定。Token 通过 Windows／macOS 系统安全存储加密保存。
- **离线与备份**：离线可浏览已索引内容及现有缓存；打开原图、播放和编辑仍需源文件可用。备份前正常退出，复制完整实际资料目录，原始图片、视频和另存缓存需分别备份。
- **格式边界**：APNG 可查看原动画，编辑仅支持静态帧；兼容预览可能取静帧。大图、特殊编码、HDR 和宽色域存在兼容与资源限制，编辑副本为 SDR sRGB 并移除 EXIF／GPS；详见 [媒体兼容说明](docs/MEDIA_COMPATIBILITY.md)。

## 界面预览

<details>
<summary>展开查看 8 张界面截图</summary>

<img width="1920" height="1044" alt="微信图片_20261103000439_666_3" src="https://github.com/user-attachments/assets/01c29c0b-5e19-44a2-82dc-a4741983586a" />

<img width="1280" height="696" alt="QQ20261031-005456" src="https://github.com/user-attachments/assets/5e58fa1a-b245-424e-939d-93fa2d7060ef" />

<img width="1920" height="1044" alt="微信图片_20261103001133_669_" src="https://github.com/user-attachments/assets/54604889-9f14-4631-89d9-2a9ada06ba2f" />

<img width="3840" height="2088" alt="微信图片_20261103000623_667_3" src="https://github.com/user-attachments/assets/9ee376c9-6ef3-494f-9745-8b105c0301e5" />

<img width="659" height="480" alt="微信图片_20261102235436_661_3" src="https://github.com/user-attachments/assets/c21819b6-e8a7-4c7e-bf44-bf55e2a7d344" />

<img width="1025" height="1977" alt="image" src="https://github.com/user-attachments/assets/a4e61102-8f08-4878-ae6c-bc18b4e086c3" />

<img width="1920" height="1044" alt="微信图片_20261102235436_660_3" src="https://github.com/user-attachments/assets/734e2763-c14d-4ed1-9501-3d865021b3fd" />

<img width="1170" height="1169" alt="dc5406ef81b8c883cbce6dee83aa52ae" src="https://github.com/user-attachments/assets/2c19cb4d-0495-4cbe-8c3f-da8e6f9a7042" />

</details>

## 文档与反馈

[安装与备份](docs/INSTALLATION.md) · [本地检索数据](docs/LOCAL_SEARCH_DATA.md) · [媒体兼容](docs/MEDIA_COMPATIBILITY.md) · [开发与构建](docs/DEVELOPMENT.md) · [更新记录](docs/CHANGELOG.md) · [反馈问题](https://github.com/GXinnnnnn/ACG-album/issues)

## 作者与许可

作者：[友利奈绪的胖次 / GXinnnnnn](https://github.com/GXinnnnnn) · [Bilibili](https://space.bilibili.com/396517775)

作者代码采用 [MIT License](LICENSE)。第三方组件、Bangumi 数据、字体和图像资源遵循各自许可，品牌、头像、赞助二维码和用户图库不因代码采用 MIT 而自动获得相同授权。详见 [第三方声明](docs/THIRD_PARTY_NOTICES.md)。
