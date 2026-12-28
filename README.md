# BookCinema · 一本书变电影感骨骼动画

> 给一个书名、读书笔记或本地 PDF/TXT，**0 AI 视频积分、0 抽卡、0 npm 依赖**，自动生成带配音、自动闪避配乐、多关节 2-Bone IK 骨骼表演与电影级粒子特效的 **32–55 秒 1080p 30fps MP4 完整动画短片**。

![青绿宋画骨骼风格《长安的荔枝》实测全景](docs/preview_litchi.jpg)

![WorkBuddy 读取本 Skill 零人工改码独立复刻全新书籍《苏东坡传》](docs/preview_sudongpo.jpg)

## 为什么告别“高级 PPT 式书单视频”？

市面上的自动书单视频大多是“AI 抽几十张静态图 + 缓慢放大推拉”，看着像换了壳的 PPT，既烧生图/视频积分，又容易文字乱码。

**BookCinema 彻底改走纯代码多关节骨骼动画（Kurzgesagt 风格）+ 电影粒子光效路线**：
- **角色与动物真正演出来**：内置解析式 2-Bone IK 反向运动学引擎，支持四足战马不对称疾驰、小狐狸奔跑转端坐、小王子搬木椅追 44 次日落、唐代官吏拨算盘抱冰填瓮、职场员工挥手冒汗与眼镜老板看表亮灯泡反转；
- **一书一视觉宇宙（4 大差异化引擎）**：
  1. **`oriental_scroll`（16:9 青绿宋画国风）**：千里江山图向阳皴面、银练飞瀑、平滑丝绸飘带、分形暴雨闪电、朱砂落印冲击波（代表作：《长安的荔枝》《苏东坡传》）；
  2. **`dark_cinema`（16:9 暗黑科幻 3D 透视）**：早起/读书/跑步三实验舱、0℃ 折射冰块 36/64 晶块炸裂、37.78× 黄金复利阶梯冲刺与陀飞轮系统（代表作：《原子习惯》，免装 Blender 也能纯代码直出）；
  3. **`storybook_night`（9:16 星海童话绘本）**：多层星云、丁达尔体积光束、7 节针织金围巾物理、四足小狐狸驯养与雕花孤灯光锥（代表作：《小王子》）；
  4. **`editorial_magazine`（9:16 Vox 瑞士编辑部 × 2D 刚体物理）**：24 块职场废话便利贴真重力坍塌爆飞、3D 等距金字塔、MECE 磁吸归位与老板竖拇指反转（代表作：《金字塔原理》）。
- **零闪烁、跨平台工程底座（v1.0.1）**：
  - Node 22+ 原生 Chrome/Chromium/Edge CDP 渲染器自动扫描系统与 Playwright 缓存浏览器，内置空闲端口 CDP 轮询（兼容 Windows Edge 启动器脱离）及 GPU → SwiftShader 软件渲染 → 旧版 Headless 三档自动回退；
  - 自动剥离注释、仅锁定全片上屏唯一字符对应的 WebFont `unicode-range` 分片后再渲染第 0 帧，根除汉字闪烁；
  - `requirements.txt` 内置 `imageio-ffmpeg`，零外网下载、零 `npm install` 即可自动解析静态 `ffmpeg`，输出 `48 kHz` 立体声 AAC + 1080p H.264 MP4。

![暗黑科幻《原子习惯》与 Vox 瑞士网格《金字塔原理》实测](docs/preview_atomic.jpg)

![Vox 瑞士编辑部《金字塔原理》双人职场喜剧与刚体坍塌实测](docs/preview_pyramid.jpg)

## 在 WorkBuddy 中一键安装

### 方式一：WorkBuddy 开放平台技能库直搜（推荐）
在腾讯 WorkBuddy 客户端打开「技能市场」，搜索 **「一本书变电影感骨骼动画」**（`book-cinema`），点击安装即可。

### 方式二：一句话让 WorkBuddy 从 GitHub 自动安装
在 WorkBuddy 新建对话，直接发送：

```text
请帮我在 GitHub 找到开源项目 magicjacky/book-cinema 并安装好技能。
安装过程中如果电脑缺少 Python 音频组件或 ffmpeg，直接按 requirements.txt 自动装好。
```

### 方式三：直接下载 WorkBuddy 技能包
前往本仓库右侧 **[Releases](https://github.com/magicjacky/book-cinema/releases)** 下载 `book-cinema-workbuddy.zip` 导入 WorkBuddy。

## 装完后一句话就能出片

```text
用「一本书变电影感骨骼动画」技能，把《苏东坡传》做成一支 40 秒 16:9 青绿宋画多关节骨骼动画，展示少年高中、乌台诗案雨夜贬谪到赤壁破晓「一蓑烟雨任平生」的全程剧情，直接输出 1080p MP4。
```

## 运行环境要求与零 npm 快速排查

运行环境预检命令（可一次性排查 Python、FFmpeg、Node 与浏览器 CDP）：
```bash
python -X utf8 engine/check_env.py --probe-browser
```

- **Python 3.10+ & FFmpeg（一键解决，零 npm）**：
  ```bash
  python -m pip install -r requirements.txt
  ```
  `requirements.txt` 已包含 `edge-tts` / `numpy` / `scipy` / `pillow` / **`imageio-ffmpeg`**（PyPI 自带跨平台静态 `ffmpeg` 二进制，无需手动下载 `gyan.dev`，也不硬依赖 `ffprobe`；如需系统级 FFmpeg，Windows 可用 `winget install Gyan.FFmpeg`、macOS 用 `brew install ffmpeg`、Linux 用 `apt-get install -y ffmpeg`，或通过 `FFMPEG_PATH` 指定路径）。
- **Node.js 22+**（内置原生 `WebSocket`，严禁 `npm install`）。
- **Chrome / Chromium / Edge 浏览器**：
  已安装任意一款即可；如无本地浏览器或系统 Edge 在受限环境启动失败，可执行零 npm 方案安装免配置 Chromium（渲染器会自动识别）：
  ```bash
  python -m pip install playwright && python -m playwright install chromium
  ```
  或通过环境变量 `CHROME_PATH` 指定浏览器可执行文件绝对路径。

## License

MIT License © 2026 [magicjacky (丰泽AI)](https://github.com/magicjacky)
