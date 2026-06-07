import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

const HEADERS = ['Date', 'Day', 'Time In', 'Time Out', 'Hours', 'Minutes', 'Activity', 'Category', 'Notes'];

function buildRow(l, getAct) {
  const a = getAct(l.act_id) || { name: 'Unknown', category: '' };
  const dayName = new Date(l.date + 'T00:00:00').toLocaleDateString([], { weekday: 'long' });
  const minutes = Math.round(l.hours * 60);
  return [l.date, dayName, l.time_in, l.time_out, parseFloat(l.hours.toFixed(2)), minutes, a.name, a.category, l.note || ''];
}

// "2026-06-07_14-30" — used in filenames to prevent overwrites
function fileTimestamp() {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${date}_${h}-${m}`;
}

// CSV export (single flat file, timestamped filename)
export async function exportActivityLog(logs, getAct) {
  const rows = [HEADERS];
  logs.forEach(l => rows.push(buildRow(l, getAct)));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const filename = `dialga_log_${fileTimestamp()}.csv`;
  const path = FileSystem.documentDirectory + filename;
  await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(path, { mimeType: 'text/csv', dialogTitle: 'Export Activity Log' });
  return logs.length;
}

// Excel export — one sheet per activity, timestamped filename
export async function exportExcelMultiSheet(activityIds, activities, logs, getAct) {
  const wb = XLSX.utils.book_new();

  for (const id of activityIds) {
    const act = activities.find(a => a.id === id);
    if (!act) continue;

    const actLogs = logs.filter(l => l.act_id === id);
    const rows = [HEADERS, ...actLogs.map(l => buildRow(l, getAct))];

    const totalHrs = actLogs.reduce((s, l) => s + l.hours, 0);
    const totalMin = Math.round(totalHrs * 60);
    rows.push([]);
    rows.push(['TOTAL', '', '', '', parseFloat(totalHrs.toFixed(2)), totalMin, act.name, act.category, '']);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
      { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
      { wch: 8 },  { wch: 8 },  { wch: 20 }, { wch: 12 }, { wch: 30 },
    ];

    const sheetName = act.name.replace(/[:\\/?*[\]]/g, '').slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, sheetName || `Act_${id.slice(-4)}`);
  }

  const filename = `dialga_export_${fileTimestamp()}.xlsx`;
  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const path = FileSystem.documentDirectory + filename;
  await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(path, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Export Activity Log',
    UTI: 'com.microsoft.excel.xlsx',
  });

  return activityIds.length;
}
