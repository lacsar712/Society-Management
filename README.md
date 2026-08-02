一套面向小区物业服务的全栈 Web 应用，覆盖物业费收缴、电梯紧急告警、投诉工单、资产维护与门卫访客登记。

技术栈：**Next.js 14（前端）** + **Express.js（后端）** + **MongoDB**，已完整容器化，可用 Docker Desktop 一键启动。

---

## ✨ 核心特性

- 💳 **物业费收缴**：月度账单自动生成、滞纳金规则、支付记录与收据
- 🚨 **电梯紧急告警**：一键告警、状态看板与处理闭环
- 📝 **投诉管理**：提交投诉（可附图）、状态流转与处理反馈
- 🔧 **资产跟踪**：电梯 / 水泵 / 发电机等设备状态与维保记录
- 🚪 **门卫门户**：访客进出登记、车牌与来访事由（移动端友好）
- 👥 **角色权限**：Manager / Admin / Resident / Watchman 四级隔离

---

## 📂 项目结构

```text
Society-Management/
├── client/                 # Next.js 14 前端
│   ├── src/
│   ├── Dockerfile
│   └── package.json
├── server/                 # Express.js 后端 API
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── scripts/seedData.js # 演示数据种子
│   ├── Dockerfile
│   ├── docker-entrypoint.sh
│   └── package.json
├── docker-compose.yml      # 一键编排（Mongo + API + 前端）
└── README.md
```

---

## 🚀 启动指引（推荐：Docker Desktop）

请确保本机已安装并启动 [Docker Desktop](https://www.docker.com/)。

### 1. 一键编译与拉起服务

```bash
# 1. 切换至项目根目录
cd Society-Management

# 2. 一键构建并后台启动（MongoDB + 后端 + 前端）
docker-compose up -d --build
```

首次构建会拉取镜像并编译前后端，可能需要几分钟。启动后会自动：

1. 拉起本地 MongoDB  
2. 等待数据库就绪后启动 API  
3. 自动写入演示种子数据（可重复执行，已存在用户会跳过）  
4. 启动前端页面  

### 2. 访问应用

| 服务 | 地址 |
|------|------|
| 🌐 前端 | [http://localhost:3000](http://localhost:3000) |
| 🔗 后端 API | [http://localhost:4000](http://localhost:4000) |
| ❤️ 健康检查 | [http://localhost:4000/api/health](http://localhost:4000/api/health) |

### 3. 可用的测试账号

启动完成后可直接登录（统一密码：`password123`）：

| 角色 | 邮箱 |
|------|------|
| **Manager（管理员）** | `manager@example.com` |
| **Admin** | `rajesh.sharma@example.com` |
| **Resident（住户）** | `priya.patel@example.com` |
| **Watchman（门卫）** | `ramesh.watchman@example.com` |

> 说明：默认配置下 Razorpay / Brevo / ImageKit 为占位密钥。登录、权限、投诉、资产、门卫等核心流程可用；真实支付、邮件通知与图片 CDN 需在 `docker-compose.yml` 中替换为你自己的密钥。

### 4. 常用命令

```bash
# 查看日志
docker-compose logs -f

# 停止服务（保留数据卷）
docker-compose down

# 停止并清除数据库数据
docker-compose down -v

# 修改代码后重新构建启动
docker-compose up -d --build
```

---

## 🛠️ 本地开发（可选，不使用 Docker）

如需在本机直接跑 Node 开发服务：

1. 安装 **Node.js 20+**，并准备 MongoDB（可用 Docker 只起数据库：`docker-compose up -d mongo`）
2. 配置环境变量：
   - 复制 `server/.env.example` → `server/.env.local`
   - 复制 `client/.env.example` → `client/.env.local`
3. 安装依赖并启动：

```bash
# 后端
cd server && npm install && npm run seed && npm run dev

# 前端（另开终端）
cd client && npm install && npm run dev
```

- 前端：[http://localhost:3000](http://localhost:3000)  
- 后端：[http://localhost:4000](http://localhost:4000)

---

## 👥 角色权限

| 角色 | 权限概要 |
|------|----------|
| **Manager** | 全部权限、用户管理、角色分配 |
| **Admin** | 投诉 / 紧急事件处理、查看缴费、资产管理 |
| **Resident** | 缴费、投诉、触发紧急告警、查看个人数据 |
| **Watchman** | 门岗访客登记、紧急告警入口 |

---

## 🔗 主要 API

| 方法 | 端点 | 说明 |
|------|------|------|
| `POST` | `/api/auth/login` | 登录 |
| `POST` | `/api/auth/register` | 注册住户 |
| `GET` | `/api/auth/me` | 当前用户 |
| `GET` | `/api/maintenance` | 物业费记录 |
| `POST` | `/api/payment/create-order` | 创建支付订单 |
| `POST` | `/api/emergency/trigger` | 触发紧急告警 |
| `POST` | `/api/complaints` | 提交投诉 |
| `GET` | `/api/gatelog` | 门岗记录 |
| `GET` | `/api/assets` | 资产列表 |
| `GET` | `/api/health` | 健康检查 |

更完整的设计说明见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

---

## 📄 说明

本仓库已按 Docker Desktop 一键演示场景整理。生产环境请自行更换 `JWT_SECRET`、数据库与第三方服务密钥，并按需调整端口与域名。
