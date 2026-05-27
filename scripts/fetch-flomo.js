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
async function callFlomoMCP(method, args = {}, id = 1) {
  try {
    const response = await fetch(MCP_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FLOMO_TOKEN}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: method,
          arguments: args
        },
        id: id
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    // Handle SSE response
    const text = await response.text();
    const lines = text.split('\n');
    let dataLine = '';
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        dataLine = line.slice(6);
        break;
      }
    }
    
    if (!dataLine) {
      throw new Error('No data in response');
    }

    const data = JSON.parse(dataLine);
    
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
 * 获取所有笔记（分页）
 * flomo API 限制每次最多返回 50 条，使用 end_date 参数分页获取更早的数据
 */
async function getAllMemos() {
  console.log('📝 正在获取所有笔记...');
  
  let allMemos = [];
  let hasMore = true;
  let page = 1;
  let lastEndDate = null;
  const maxPages = 50; // 最多获取 50 页（2500 条）
  
  while (hasMore && page <= maxPages) {
    const args = { limit: 1000 };
    if (lastEndDate) {
      // 使用上一页最早日期前一天作为 end_date
      const date = new Date(lastEndDate);
      date.setDate(date.getDate() - 1);
      args.end_date = date.toISOString().split('T')[0];
      console.log(`📄 获取第 ${page} 页... (end_date: ${args.end_date})`);
    } else {
      console.log(`📄 获取第 ${page} 页...`);
    }
    
    const result = await callFlomoMCP('memo_search', args, page);
    const memos = result?.structuredContent?.memos || [];
    
    if (memos.length === 0) {
      hasMore = false;
      break;
    }
    
    allMemos = allMemos.concat(memos);
    
    // Get oldest date from this batch
    const dates = memos.map(m => m.created_at).sort();
    const oldestDate = dates[0];
    console.log(`   本页 ${memos.length} 条，最早: ${oldestDate.split('T')[0]}`);
    
    // If we got fewer than 50, we might be at the end
    // But also check if the oldest date is the same as last time (no progress)
    if (memos.length < 50 || oldestDate === lastEndDate) {
      hasMore = false;
    }
    
    lastEndDate = oldestDate;
    page++;
  }
  
  // Remove duplicates by id
  const seen = new Set();
  const uniqueMemos = allMemos.filter(m => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
  
  console.log(`✅ 共获取 ${uniqueMemos.length} 条笔记（去重后）`);
  return uniqueMemos;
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
    const memos = await getAllMemos();
    
    if (memos.length === 0) {
      console.warn('⚠️ 未获取到任何笔记');
      process.exit(1);
    }

    console.log(`📊 获取到 ${memos.length} 条笔记`);
    
    // Show date range
    const dates = memos.map(m => m.created_at).sort();
    console.log(`📅 时间范围: ${dates[0].split('T')[0]} 至 ${dates[dates.length-1].split('T')[0]}`);
    
    // Show source distribution
    const fromCounts = {};
    memos.forEach(m => {
      const f = m.from || 'unknown';
      fromCounts[f] = (fromCounts[f] || 0) + 1;
    });
    console.log('📊 来源分布:', Object.entries(fromCounts).map(([k, v]) => `${k}:${v}`).join(', '));
    
    saveData(memos);
    console.log('🎉 完成！运行 report.html 查看报告');
  } catch (error) {
    console.error('❌ 失败:', error.message);
    process.exit(1);
  }
}

main();