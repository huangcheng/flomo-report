/**
 * Flomo MCP Bridge Script
 * 
 * 通过 HTTP 调用 flomo MCP API 获取所有 memo 数据
 * 保存为 data/flomo-data.json 供报告生成使用
 * 
 * 使用方法：
 *   export FLOMO_TOKEN="your-token"
 *   node scripts/fetch-flomo.js
 */

const fs = require('fs');
const path = require('path');

const MCP_URL = 'https://flomoapp.com/mcp';
const DATA_DIR = path.join(__dirname, '..', 'data');
const OUTPUT_FILE = path.join(DATA_DIR, 'flomo-data.json');

// 获取环境变量中的 token
const FLOMO_TOKEN = process.env.FLOMO_TOKEN;

if (!FLOMO_TOKEN) {
  console.error('❌ 错误：未找到 FLOMO_TOKEN 环境变量');
  console.error('请设置环境变量：export FLOMO_TOKEN="your-token"');
  console.error('或创建 .env 文件（参考 .env.example）');
  process.exit(1);
}

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * 调用 flomo MCP API
 */
async function callFlomoMCP() {
  console.log('📝 正在连接 flomo MCP...');

  try {
    // MCP Streamable HTTP 调用
    const response = await fetch(MCP_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FLOMO_TOKEN}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'get_memos',
          arguments: {}
        },
        id: 1
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`MCP Error: ${data.error.message || JSON.stringify(data.error)}`);
    }

    return data.result;
  } catch (error) {
    console.error('❌ 调用 flomo API 失败:', error.message);
    throw error;
  }
}

/**
 * 保存数据到文件
 */
function saveData(data) {
  const output = {
    fetched_at: new Date().toISOString(),
    data: data
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`✅ 数据已保存到 ${OUTPUT_FILE}`);
}

/**
 * 主函数
 */
async function main() {
  try {
    const result = await callFlomoMCP();
    
    // 提取 memos 数据
    let memos = [];
    if (result && result.content) {
      // MCP 返回的是 text content，需要解析
      const textContent = result.content.find(c => c.type === 'text');
      if (textContent) {
        try {
          memos = JSON.parse(textContent.text);
        } catch (e) {
          console.error('解析返回数据失败:', e.message);
          console.log('原始数据:', textContent.text.substring(0, 500));
          process.exit(1);
        }
      }
    }

    console.log(`📊 获取到 ${memos.length} 条笔记`);
    
    saveData(memos);
    console.log('🎉 完成！运行 report.html 查看报告');
  } catch (error) {
    console.error('❌ 失败:', error.message);
    process.exit(1);
  }
}

main();