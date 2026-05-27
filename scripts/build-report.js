/**
 * Build Report Script
 * 
 * 读取 data/flomo-data.json 并生成内联数据的 report.html
 */

const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'flomo-data.json');
const TEMPLATE_FILE = path.join(__dirname, '..', 'report.html');
const OUTPUT_FILE = path.join(__dirname, '..', 'report-final.html');

// 检查数据文件是否存在
if (!fs.existsSync(DATA_FILE)) {
  console.error('❌ 错误：未找到数据文件');
  console.error('请先运行：node scripts/fetch-flomo.js');
  process.exit(1);
}

// 读取数据
const rawData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
const memos = rawData.data || rawData;

console.log(`📊 读取到 ${memos.length} 条笔记`);

// 读取模板
let template = fs.readFileSync(TEMPLATE_FILE, 'utf-8');

// 获取日期范围
const dates = memos.map(m => new Date(m.created_at)).sort((a, b) => a - b);
const earliest = dates[0].toLocaleDateString('zh-CN');
const latest = dates[dates.length - 1].toLocaleDateString('zh-CN');

// 替换标题
template = template.replace(
  '<title>Flomo 数据报告</title>',
  `<title>Flomo 数据报告 · ${earliest} 至 ${latest}</title>`
);

// 替换整个 JavaScript 部分
// 找到 <script> 标签并开始替换
const scriptStart = template.indexOf('<script>');
const scriptEnd = template.lastIndexOf('</script>') + '</script>'.length;

const newScript = `<script>
    // ===== 真实数据 =====
    const flomoData = ${JSON.stringify(memos, null, 2)};

    // 从真实数据加载
    async function loadData() {
      console.log('📊 使用真实数据：' + flomoData.length + ' 条笔记');
      return flomoData;
    }

    // ===== 数据分析函数 =====
    function analyzeData(memos) {
      const stats = {
        totalMemos: memos.length,
        totalChars: memos.reduce((sum, m) => sum + (m.content?.length || 0), 0),
        avgChars: Math.round(memos.reduce((sum, m) => sum + (m.content?.length || 0), 0) / memos.length) || 0,
        longestMemo: memos.reduce((max, m) => (m.content?.length || 0) > (max.content?.length || 0) ? m : max, memos[0] || {}),
        dateRange: getDateRange(memos),
        tags: extractTags(memos),
        dailyStats: getDailyStats(memos),
        monthlyStats: getMonthlyStats(memos),
        hourlyStats: getHourlyStats(memos),
        weekdayStats: getWeekdayStats(memos)
      };
      
      return stats;
    }

    function getDateRange(memos) {
      if (!memos.length) return { earliest: '-', latest: '-', days: 0 };
      const dates = memos.map(m => new Date(m.created_at)).sort((a, b) => a - b);
      const earliest = dates[0];
      const latest = dates[dates.length - 1];
      const days = Math.ceil((latest - earliest) / (1000 * 60 * 60 * 24)) + 1;
      
      return {
        earliest: earliest.toLocaleDateString('zh-CN'),
        latest: latest.toLocaleDateString('zh-CN'),
        days: days,
        earliestObj: earliest,
        latestObj: latest
      };
    }

    function extractTags(memos) {
      const tagMap = {};
      memos.forEach(memo => {
        const tags = memo.tags || [];
        tags.forEach(tag => {
          tagMap[tag] = (tagMap[tag] || 0) + 1;
        });
      });
      
      return Object.entries(tagMap)
        .sort((a, b) => b[1] - a[1])
        .map(([tag, count]) => ({ tag: '#' + tag, count }));
    }

    function getDailyStats(memos) {
      const daily = {};
      memos.forEach(memo => {
        const date = memo.created_at.split('T')[0];
        daily[date] = (daily[date] || 0) + 1;
      });
      
      return Object.entries(daily)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, count]) => ({ date, count }));
    }

    function getMonthlyStats(memos) {
      const monthly = {};
      memos.forEach(memo => {
        const month = memo.created_at.substring(0, 7);
        monthly[month] = (monthly[month] || 0) + 1;
      });
      
      return Object.entries(monthly)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, count]) => ({ month, count }));
    }

    function getHourlyStats(memos) {
      const hourly = new Array(24).fill(0);
      memos.forEach(memo => {
        const hour = new Date(memo.created_at).getHours();
        hourly[hour]++;
      });
      return hourly;
    }

    function getWeekdayStats(memos) {
      const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const stats = weekdays.map(name => ({ name, count: 0 }));
      memos.forEach(memo => {
        const day = new Date(memo.created_at).getDay();
        stats[day].count++;
      });
      return stats;
    }

    // ===== 图表生成 =====
    function generateLineChart(data, title) {
      const width = 800;
      const height = 320;
      const margin = { top: 20, right: 40, bottom: 50, left: 60 };
      const chartWidth = width - margin.left - margin.right;
      const chartHeight = height - margin.top - margin.bottom;
      
      const maxValue = Math.max(...data.map(d => d.count));
      const yScale = chartHeight / (maxValue * 1.1 || 1);
      const xScale = chartWidth / (data.length - 1 || 1);
      
      let pathD = '';
      let points = '';
      
      data.forEach((d, i) => {
        const x = margin.left + i * xScale;
        const y = margin.top + chartHeight - d.count * yScale;
        
        if (i === 0) pathD += 'M ' + x + ' ' + y;
        else pathD += ' L ' + x + ' ' + y;
        
        points += '\u003ccircle cx="' + x + '" cy="' + y + '" r="4" fill="#1B365D" stroke="#f5f4ed" stroke-width="1.5"/>';
      });
      
      const skip = Math.ceil(data.length / 12);
      let xLabels = '';
      data.forEach((d, i) => {
        if (i % skip === 0 || i === data.length - 1) {
          const x = margin.left + i * xScale;
          const label = d.month || d.date.substring(5);
          xLabels += '\u003ctext x="' + x + '" y="' + (height - 15) + '" fill="#6b6a64" font-size="11" text-anchor="middle">' + label + '\u003c/text>';
        }
      });
      
      const ySteps = 5;
      let gridLines = '';
      let yLabels = '';
      for (let i = 0; i <= ySteps; i++) {
        const value = Math.round((maxValue * 1.1 / ySteps) * i);
        const y = margin.top + chartHeight - (value * yScale);
        gridLines += '\u003cline x1="' + margin.left + '" y1="' + y + '" x2="' + (width - margin.right) + '" y2="' + y + '" stroke="#e8e7e1" stroke-width="0.8"/>';
        yLabels += '\u003ctext x="' + (margin.left - 10) + '" y="' + (y + 4) + '" fill="#6b6a64" font-size="10" text-anchor="end">' + value + '\u003c/text>';
      }
      
      return '\u003cdiv class="chart-container">\u003cdiv class="chart-title">' + title + '\u003c/div><svg viewBox="0 0 ' + width + ' ' + height + '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#faf9f5"/>' + gridLines + '\u003cpath d="' + pathD + '" fill="none" stroke="#1B365D" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' + points + xLabels + yLabels + '\u003cline x1="' + margin.left + '" y1="' + (margin.top + chartHeight) + '" x2="' + (width - margin.right) + '" y2="' + (margin.top + chartHeight) + '" stroke="#141413" stroke-width="0.8"/></svg></div>';
    }

    function generateBarChart(data, title) {
      const width = 800;
      const height = 320;
      const margin = { top: 20, right: 40, bottom: 50, left: 60 };
      const chartWidth = width - margin.left - margin.right;
      const chartHeight = height - margin.top - margin.bottom;
      
      const maxValue = Math.max(...data.map(d => d.count));
      const barWidth = (chartWidth / data.length) * 0.7;
      const barGap = (chartWidth / data.length) * 0.3;
      
      let bars = '';
      let xLabels = '';
      
      data.forEach((d, i) => {
        const x = margin.left + i * (barWidth + barGap) + barGap / 2;
        const barHeight = (d.count / (maxValue * 1.1 || 1)) * chartHeight;
        const y = margin.top + chartHeight - barHeight;
        
        bars += '\u003crect x="' + x + '" y="' + y + '" width="' + barWidth + '" height="' + barHeight + '" fill="#1B365D" rx="2"/>';
        
        const label = d.month || d.date;
        const displayLabel = label.length > 7 ? label.substring(5) : label;
        xLabels += '\u003ctext x="' + (x + barWidth / 2) + '" y="' + (height - 15) + '" fill="#6b6a64" font-size="10" text-anchor="middle" transform="rotate(-30 ' + (x + barWidth / 2) + ' ' + (height - 15) + ')">' + displayLabel + '\u003c/text>';
      });
      
      const ySteps = 5;
      let gridLines = '';
      let yLabels = '';
      for (let i = 0; i <= ySteps; i++) {
        const value = Math.round((maxValue * 1.1 / ySteps) * i);
        const y = margin.top + chartHeight - ((value / (maxValue * 1.1 || 1)) * chartHeight);
        gridLines += '\u003cline x1="' + margin.left + '" y1="' + y + '" x2="' + (width - margin.right) + '" y2="' + y + '" stroke="#e8e7e1" stroke-width="0.8"/>';
        yLabels += '\u003ctext x="' + (margin.left - 10) + '" y="' + (y + 4) + '" fill="#6b6a64" font-size="10" text-anchor="end">' + value + '\u003c/text>';
      }
      
      return '\u003cdiv class="chart-container">\u003cdiv class="chart-title">' + title + '\u003c/div><svg viewBox="0 0 ' + width + ' ' + height + '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#faf9f5"/>' + gridLines + bars + xLabels + yLabels + '\u003cline x1="' + margin.left + '" y1="' + (margin.top + chartHeight) + '" x2="' + (width - margin.right) + '" y2="' + (margin.top + chartHeight) + '" stroke="#141413" stroke-width="0.8"/></svg></div>';
    }

    function generateDonutChart(tags, title) {
      const width = 400;
      const height = 400;
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = 140;
      const innerRadius = 80;
      
      const total = tags.reduce((sum, t) => sum + t.count, 0);
      let currentAngle = -Math.PI / 2;
      
      let segments = '';
      const colors = ['#1B365D', '#2D5A8A', '#4A7BA7', '#6B9AC4', '#8BB8D0', 
                      '#504e49', '#6b6a64', '#8a8878', '#a8a590', '#c4c2a8'];
      
      const topTags = tags.slice(0, 10);
      
      topTags.forEach((tag, i) => {
        const angle = (tag.count / total) * Math.PI * 2;
        const endAngle = currentAngle + angle;
        
        const x1 = centerX + Math.cos(currentAngle) * radius;
        const y1 = centerY + Math.sin(currentAngle) * radius;
        const x2 = centerX + Math.cos(endAngle) * radius;
        const y2 = centerY + Math.sin(endAngle) * radius;
        
        const x3 = centerX + Math.cos(endAngle) * innerRadius;
        const y3 = centerY + Math.sin(endAngle) * innerRadius;
        const x4 = centerX + Math.cos(currentAngle) * innerRadius;
        const y4 = centerY + Math.sin(currentAngle) * innerRadius;
        
        const largeArc = angle > Math.PI ? 1 : 0;
        
        segments += '\u003cpath d="M ' + x1 + ' ' + y1 + ' A ' + radius + ' ' + radius + ' 0 ' + largeArc + ' 1 ' + x2 + ' ' + y2 + ' L ' + x3 + ' ' + y3 + ' A ' + innerRadius + ' ' + innerRadius + ' 0 ' + largeArc + ' 0 ' + x4 + ' ' + y4 + ' Z" fill="' + colors[i % colors.length] + '" stroke="#faf9f5" stroke-width="2"/>';
        
        currentAngle = endAngle;
      });
      
      let legend = '';
      topTags.forEach((tag, i) => {
        const y = 60 + i * 24;
        const percentage = ((tag.count / total) * 100).toFixed(1);
        legend += '\u003crect x="320" y="' + (y - 8) + '" width="12" height="12" fill="' + colors[i % colors.length] + '" rx="2"/>\u003ctext x="340" y="' + (y + 2) + '" fill="#3d3d3a" font-size="12">' + tag.tag + '\u003c/text>\u003ctext x="340" y="' + (y + 14) + '" fill="#6b6a64" font-size="10">' + tag.count + ' (' + percentage + '%)\u003c/text>';
      });
      
      return '\u003cdiv class="chart-container">\u003cdiv class="chart-title">' + title + '\u003c/div>\u003csvg viewBox="0 0 ' + width + ' ' + height + '" xmlns="http://www.w3.org/2000/svg">\u003crect width="100%" height="100%" fill="#faf9f5"/>' + segments + '\u003ctext x="' + centerX + '" y="' + (centerY - 5) + '" fill="#1B365D" font-size="1.5rem" font-weight="500" text-anchor="middle">' + total + '\u003c/text>\u003ctext x="' + centerX + '" y="' + (centerY + 15) + '" fill="#6b6a64" font-size="0.8rem" text-anchor="middle">总计\u003c/text>' + legend + '\u003c/svg>\u003c/div>';
    }

    function generateHeatmap(hourlyStats) {
      const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      const maxValue = Math.max(...hourlyStats);
      
      let cells = '';
      weekdays.forEach((day) => {
        cells += '\u003cdiv class="heatmap-label">' + day + '\u003c/div>';
        for (let hour = 0; hour < 24; hour++) {
          const value = hourlyStats[hour];
          const intensity = maxValue > 0 ? value / maxValue : 0;
          const color = intensity > 0.8 ? '#1B365D' : 
                       intensity > 0.6 ? '#2D5A8A' :
                       intensity > 0.4 ? '#4A7BA7' :
                       intensity > 0.2 ? '#8BB8D0' : '#EEF2F7';
          cells += '\u003cdiv class="heatmap-cell" style="background:' + color + '" title="' + day + ' ' + hour + ':00 (' + value + ')">\u003c/div>';
        }
      });
      
      return '\u003cdiv class="chart-container">\u003cdiv class="chart-title">活跃时段分布\u003c/div>\u003cdiv class="heatmap">\u003cdiv class="heatmap-label">\u003c/div>' + Array.from({length: 24}, (_, i) => '\u003cdiv class="heatmap-label" style="justify-content:center">' + i + '\u003c/div>').join('') + cells + '\u003c/div>\u003c/div>';
    }

    // ===== 报告生成 =====
    function generateReport(stats) {
      const longestContent = stats.longestMemo.content || '';
      const longestLen = longestContent.length;
      const mostActive = stats.dailyStats.reduce((max, d) => d.count > max.count ? d : max, stats.dailyStats[0] || {date: '-', count: 0});
      
      return '\u003cdiv class="eyebrow">Flomo Data Report\u003c/div>' +
        '\u003ch1>Flomo 数据报告\u003c/h1>' +
        '\u003cp class="subtitle">从 ' + stats.dateRange.earliest + ' 至 ' + stats.dateRange.latest + ' · 共 ' + stats.dateRange.days + ' 天\u003c/p>' +

        '\u003ch2>统计概览\u003c/h2>' +
        '\u003cdiv class="stats-grid">' +
        '\u003cdiv class="stat-card">\u003cdiv class="stat-value">' + stats.totalMemos.toLocaleString() + '\u003c/div>\u003cdiv class="stat-label">总笔记数\u003c/div>\u003c/div>' +
        '\u003cdiv class="stat-card">\u003cdiv class="stat-value">' + stats.totalChars.toLocaleString() + '\u003c/div>\u003cdiv class="stat-label">总字数\u003c/div>\u003c/div>' +
        '\u003cdiv class="stat-card">\u003cdiv class="stat-value">' + stats.tags.length + '\u003c/div>\u003cdiv class="stat-label">标签数量\u003c/div>\u003c/div>' +
        '\u003cdiv class="stat-card">\u003cdiv class="stat-value">' + stats.avgChars + '\u003c/div>\u003cdiv class="stat-label">平均字数\u003c/div>\u003c/div>' +
        '\u003c/div>' +

        '\u003ch2>时间分析\u003c/h2>' +
        generateLineChart(stats.monthlyStats, '每月笔记趋势') +
        generateBarChart(stats.monthlyStats.slice(-12), '最近12个月笔记统计') +
        generateHeatmap(stats.hourlyStats) +

        '\u003ch2>内容分析\u003c/h2>' +
        '\u003ch3>热门标签 TOP ' + Math.min(15, stats.tags.length) + '\u003c/h3>' +
        '\u003cdiv class="tag-list">' + stats.tags.slice(0, 15).map(t => '\u003cspan class="tag">' + t.tag + '\u003cspan class="count">' + t.count + '\u003c/span>\u003c/span>').join('') + '\u003c/div>' +

        (stats.tags.length > 0 ? generateDonutChart(stats.tags, '标签分布') : '') +

        '\u003ch3>详细统计\u003c/h3>' +
        '\u003ctable>\u003ctr>\u003cth>指标\u003c/th>\u003cth>数值\u003c/th>\u003c/tr>' +
        '\u003ctr>\u003ctd>最长笔记字数\u003c/td>\u003ctd>' + longestLen + '\u003c/td>\u003c/tr>' +
        '\u003ctr>\u003ctd>最活跃日期\u003c/td>\u003ctd>' + mostActive.date + ' (' + mostActive.count + ' 条)\u003c/td>\u003c/tr>' +
        '\u003ctr>\u003ctd>日均笔记数\u003c/td>\u003ctd>' + (stats.totalMemos / stats.dateRange.days).toFixed(1) + '\u003c/td>\u003c/tr>' +
        '\u003c/table>' +

        '\u003ch3>月度明细\u003c/h3>' +
        '\u003ctable>\u003ctr>\u003cth>月份\u003c/th>\u003cth>笔记数\u003c/th>\u003cth>占比\u003c/th>\u003c/tr>' +
        stats.monthlyStats.map(m => '\u003ctr>\u003ctd>' + m.month + '\u003c/td>\u003ctd>' + m.count + '\u003c/td>\u003ctd>' + ((m.count / stats.totalMemos) * 100).toFixed(1) + '%\u003c/td>\u003c/tr>').join('') +
        '\u003c/table>' +

        '\u003cdiv class="footer">' +
        '\u003cp>报告生成时间：' + new Date().toLocaleString('zh-CN') + '\u003c/p>' +
        '\u003cp>数据来源：flomo · 使用 Kami 设计系统排版\u003c/p>' +
        '\u003c/div>';
    }

    // ===== 主函数 =====
    async function main() {
      try {
        const memos = await loadData();
        const stats = analyzeData(memos);
        document.getElementById('report-content').innerHTML = generateReport(stats);
      } catch (error) {
        console.error('错误:', error);
        document.getElementById('report-content').innerHTML = '\u003cdiv class="error">\u003cstrong>错误：\u003c/strong>' + error.message + '\u003c/div>';
      }
    }

    main();
  </script>`;

template = template.substring(0, scriptStart) + newScript + template.substring(scriptEnd);

// 保存最终报告
fs.writeFileSync(OUTPUT_FILE, template, 'utf-8');
console.log(`✅ 报告已生成：${OUTPUT_FILE}`);
console.log(`📅 数据时间范围：${earliest} 至 ${latest}`);
console.log(`📊 笔记数量：${memos.length} 条`);

// 同时更新 report.html 作为模板（保留数据加载逻辑）
console.log(`📄 模板文件：${TEMPLATE_FILE}`);