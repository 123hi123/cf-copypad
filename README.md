# Internet Clipboard 📋

一個簡潔的網路剪貼板應用，基於 Cloudflare Workers 和 KV 存儲，支援 PWA 和 Discord 通知。

## 功能特色

- 📝 **簡潔介面**：專注於內容編輯與同步
- 🔄 **即時同步**：自動保存與讀取最新內容  
- 📱 **PWA 支援**：可安裝為桌面應用
- 🔔 **Discord 通知**：內容變更時自動發送通知
- ⚡ **Cloudflare Workers**：全球邊緣節點部署

## 快速開始

### 1. 安裝依賴

```bash
npm install -g wrangler
```

### 2. 登入 Cloudflare

```bash
wrangler auth login
```

### 3. 創建 KV 命名空間

```bash
wrangler kv:namespace create "MESSAGES"
```

將生成的命名空間 ID 填入 `wrangler.toml` 的 `id` 欄位。

### 4. 設置 Discord Webhook（可選）

1. 在 Discord 服務器中創建 Webhook
2. 複製 Webhook URL
3. 設置環境變數：

```bash
wrangler secret put DISCORD_WEBHOOK_URL
```

或直接修改 `wrangler.toml` 中的相應欄位。

### 5. 部署

```bash
wrangler deploy
```

## Discord 通知功能

當剪貼板內容發生變更時，會自動向配置的 Discord 頻道發送通知，包含：

- 🆕 新內容預覽
- 📝 原內容對比（如有）
- ⏰ 變更時間戳記

## 技術架構

- **前端**：原生 HTML/CSS/JavaScript，PWA 支援
- **後端**：Cloudflare Workers
- **存儲**：Cloudflare KV
- **通知**：Discord Webhooks
- **部署**：全球 CDN 邊緣節點

## API 端點

- `GET /` - 主介面
- `GET/POST /api/message` - 獲取/保存訊息
- `GET /manifest.json` - PWA 清單檔案
- `GET /sw.js` - Service Worker

## 開發指南

### 本地開發

```bash
wrangler dev
```

### 查看日誌

```bash
wrangler tail
```

### 管理 KV 數據

```bash
# 查看 KV 內容
wrangler kv:key list --binding=MESSAGES

# 獲取特定 key
wrangler kv:key get "latest" --binding=MESSAGES

# 刪除 key
wrangler kv:key delete "latest" --binding=MESSAGES
```

## 安全考量

- 此應用為簡潔設計，適合個人或小團隊使用
- KV 存儲只能從 Cloudflare Workers 訪問，不能直接從瀏覽器訪問
- Discord Webhook URL 建議使用環境變數管理，避免硬編碼

## 許可證

MIT License