addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const url = new URL(request.url)
  
  if (url.pathname === '/') {
    // 在渲染 HTML 前獲取最新消息
    const latestMessage = await MESSAGES.get('latest') || '';
    const htmlWithData = HTML.replace('{{INITIAL_MESSAGE}}', latestMessage.replace(/'/g, "\\'"));
    
    return new Response(htmlWithData, {
      headers: { 'Content-Type': 'text/html' },
    })
  }
  
  if (url.pathname === '/manifest.json') {
    return new Response(JSON.stringify(MANIFEST), {
      headers: { 'Content-Type': 'application/json' },
    })
  }
  
  if (url.pathname === '/sw.js') {
    return new Response(SERVICE_WORKER, {
      headers: { 'Content-Type': 'application/javascript' },
    })
  }

  if (url.pathname === '/api/message') {
    if (request.method === 'POST') {
      const newMessage = await request.text()
      
      // 獲取當前消息以比較
      const currentMessage = await MESSAGES.get('latest') || ''
      
      // 只有內容不同時才更新並發送通知
      if (newMessage !== currentMessage) {
        await MESSAGES.put('latest', newMessage)
        
        // 發送 Discord 通知
        await sendDiscordNotification(newMessage, currentMessage)
      }
      
      return new Response('Saved', { status: 200 })
    } else if (request.method === 'GET') {
      const message = await MESSAGES.get('latest')
      return new Response(message || '', { status: 200 })
    }
  }

  return new Response('Not Found', { status: 404 })
}

// Discord Webhook 通知函數
async function sendDiscordNotification(newMessage, oldMessage) {
  // 如果沒有設置 webhook URL，跳過通知
  if (!DISCORD_WEBHOOK_URL) {
    return
  }
  
  try {
    const timestamp = new Date().toISOString()
    const truncatedNew = newMessage.length > 1000 ? newMessage.substring(0, 1000) + '...' : newMessage
    const truncatedOld = oldMessage.length > 500 ? oldMessage.substring(0, 500) + '...' : oldMessage
    
    const embed = {
      title: "📋 剪貼板內容已更新",
      color: 0x4CAF50,
      timestamp: timestamp,
      fields: [
        {
          name: "🆕 新內容",
          value: truncatedNew || "*(空白)*",
          inline: false
        }
      ],
      footer: {
        text: "Internet Clipboard"
      }
    }
    
    // 如果有舊內容且不為空，顯示變更對比
    if (oldMessage.trim()) {
      embed.fields.push({
        name: "📝 原內容",
        value: truncatedOld,
        inline: false
      })
    }
    
    const payload = {
      embeds: [embed]
    }
    
    await fetch(DISCORD_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    })
  } catch (error) {
    console.error('Discord notification failed:', error)
    // 不讓通知失敗影響主要功能
  }
}

const HTML = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Internet Clipboard</title>
    <link rel="manifest" href="/manifest.json">
    <style>
        body, html {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 0;
            height: 100%;
            display: flex;
            flex-direction: column;
        }
        .container {
            display: flex;
            flex-direction: column;
            height: 100%;
            padding: 10px;
            box-sizing: border-box;
        }
        .button-container {
            display: flex;
            gap: 10px;
            margin-bottom: 10px;
        }
        button {
            padding: 10px 20px;
            border: none;
            border-radius: 4px;
            background-color: #4CAF50;
            color: white;
            cursor: pointer;
            transition: background-color 0.3s;
        }
        button:hover {
            background-color: #45a049;
        }
        #messageInput {
            flex-grow: 1;
            border: 1px solid #ccc;
            border-radius: 4px;
            padding: 10px;
            resize: none;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="button-container">
            <button id="copyBtn">複製</button>
            <button id="refreshBtn">刷新</button>
        </div>
        <textarea id="messageInput" placeholder="輸入你的訊息...">{{INITIAL_MESSAGE}}</textarea>
    </div>
    <script>
        const messageInput = document.getElementById('messageInput');
        const copyBtn = document.getElementById('copyBtn');
        const refreshBtn = document.getElementById('refreshBtn');

        let currentMessage = messageInput.value;

        // 從 KV 空間獲取最新內容
        async function fetchLatestMessage() {
            try {
                const response = await fetch('/api/message');
                if (response.ok) {
                    const message = await response.text();
                    messageInput.value = message;
                    currentMessage = message;
                } else {
                    console.error('Failed to fetch message:', response.status);
                }
            } catch (error) {
                console.error('Error fetching message:', error);
            }
        }

        // 保存內容到 KV 空間
        async function saveMessage() {
            try {
                const newMessage = messageInput.value;
                if (newMessage !== currentMessage) {
                    const response = await fetch('/api/message', {
                        method: 'POST',
                        body: newMessage
                    });
                    if (response.ok) {
                        currentMessage = newMessage;
                    } else {
                        console.error('Failed to save message:', response.status);
                    }
                }
            } catch (error) {
                console.error('Error saving message:', error);
            }
        }

        // 輸入框內容變化時保存
        let saveTimeout;
        messageInput.addEventListener('input', () => {
            clearTimeout(saveTimeout);
            saveTimeout = setTimeout(saveMessage, 500);  // 500ms 防抖
        });

        copyBtn.addEventListener('click', () => {
            messageInput.select();
            document.execCommand('copy');
            copyBtn.textContent = '複製✅';
            setTimeout(() => {
                copyBtn.textContent = '複製';
            }, 2000);
        });

        refreshBtn.addEventListener('click', fetchLatestMessage);

        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js')
                .then(reg => console.log('Service Worker registered', reg))
                .catch(err => console.log('Service Worker registration failed', err));
        }
    </script>
</body>
</html>
`;

const MANIFEST = {
  "name": "Internet Clipboard",
  "short_name": "Clipboard",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#4CAF50",
  "icons": [
    {
      "src": "https://via.placeholder.com/192",
      "sizes": "192x192",
      "type": "image/png"
    }
  ]
};

const SERVICE_WORKER = `
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open('v1').then((cache) => {
      return cache.addAll([
        '/',
        '/manifest.json'
      ]);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
`;