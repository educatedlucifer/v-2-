import jsPDF from 'jspdf';
import autoTableImport from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// Helper for currency formatting
const formatCurr = (num: number) => {
  return `Rs. ${num.toLocaleString('en-IN')}`;
};

// Helper for currency formatting in Hindi
const formatCurrHindi = (num: number) => {
  return `₹${num.toLocaleString('en-IN')}`;
};

// Clean format helper showing '-' for zero or invalid numbers
const formatVal = (v: any) => {
  const num = Number(v);
  if (isNaN(num) || num === 0) return '-';
  return num;
};

const formatIndianDate = (dateStr: string): string => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const localDate = new Date(year, month, day);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayName = days[localDate.getDay()];
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${dayName}, ${pad(day)}-${pad(month + 1)}-${year}`;
    }
    return dateStr;
  } catch (e) {
    return dateStr;
  }
};

const formatIndianDateTime = (dateObj: Date = new Date()): string => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = days[dateObj.getDay()];
  const pad = (n: number) => n.toString().padStart(2, '0');
  const day = pad(dateObj.getDate());
  const month = pad(dateObj.getMonth() + 1);
  const year = dateObj.getFullYear();
  const hours = pad(dateObj.getHours());
  const minutes = pad(dateObj.getMinutes());
  const seconds = pad(dateObj.getSeconds());
  return `${dayName}, ${day}-${month}-${year} ${hours}:${minutes}:${seconds}`;
};

const formatSalesmanNames = (salesmanIdVal: string | null | undefined, salesmenList: any[]): string => {
  if (!salesmanIdVal) return '';
  try {
    if (salesmanIdVal.startsWith('[')) {
      const ids = JSON.parse(salesmanIdVal);
      if (Array.isArray(ids)) {
        return ids.map(id => salesmenList.find(s => s.id === id)?.name || id).join(', ');
      }
    }
    if (salesmanIdVal.includes(',')) {
      const ids = salesmanIdVal.split(',').map(x => x.trim()).filter(Boolean);
      return ids.map(id => salesmenList.find(s => s.id === id)?.name || id).join(', ');
    }
    return salesmenList.find(s => s.id === salesmanIdVal)?.name || salesmanIdVal;
  } catch (e) {
    return salesmenList.find(s => s.id === salesmanIdVal)?.name || salesmanIdVal;
  }
};

// Helper to determine the best font for a given text
const getBestFontForText = (text: any, defaultFont: string): string => {
  if (!text) return 'helvetica';
  const textStr = String(text);
  const hasDevanagari = /[\u0900-\u097F]/.test(textStr);
  return hasDevanagari ? defaultFont : 'helvetica';
};

// ─────────────────────────────────────────────────────────────────────────────
// FIX 1 & 2: renderHindiToCanvas
//   • fontSize is in jsPDF "pt" units.  We need a realistic px size on the
//     canvas so the glyphs are legible.  Multiply by PDF_PT_TO_PX (≈1.333)
//     BEFORE applying the 4× super-sampling scale so every cell produces a
//     sharp image that is LARGER than the cell and gets scaled DOWN (not up).
//   • Height multiplier raised from 1.25 → 1.6 so upar/neeche matras
//     (like ि ी ु ू ँ ं ः) are never clipped.
// ─────────────────────────────────────────────────────────────────────────────
const PDF_PT_TO_PX = 1.3333; // 1 PDF pt ≈ 1.333 CSS px at 96 dpi

const renderHindiToCanvas = (
  text: string,
  fontSize: number,          // jsPDF font-size in pt
  isBold: boolean = false,
  textColor: string = '#0f172a'
): { dataUrl: string; width: number; height: number } => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const scale = 4;                                   // 4× super-sample for print sharpness
  // Convert PDF pt → CSS px THEN apply the super-sample scale
  const canvasFontSize = Math.round(fontSize * PDF_PT_TO_PX * scale);

  const weight = isBold ? '600' : '400';
  const fontStack = `'Hind', 'Noto Sans Devanagari', 'Poppins', 'Segoe UI', sans-serif`;
  ctx.font = `${weight} ${canvasFontSize}px ${fontStack}`;

  const metrics = ctx.measureText(text);
  let textWidth = Math.ceil(metrics.width);
  if (textWidth <= 0 && text.length > 0) {
    // Fallback estimate when font not yet loaded in canvas
    textWidth = Math.ceil(text.length * canvasFontSize * 0.72);
  }

  // 1.6× height gives room for ascenders + descenders + top matras (ि ी ँ ं)
  const textHeight = Math.ceil(canvasFontSize * 1.6);

  canvas.width  = textWidth + 16;   // horizontal padding (8 px each side)
  canvas.height = textHeight + 12;  // vertical padding (6 px each side)

  // Re-apply font after canvas resize (resize resets the context)
  ctx.font = `${weight} ${canvasFontSize}px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, 8, canvas.height / 2);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width:   canvas.width  / scale,
    height:  canvas.height / scale
  };
};

// Set jsPDF text color dynamically supporting array and string inputs
const setJsPDFTextColor = (doc: jsPDF, color: any) => {
  if (Array.isArray(color)) {
    doc.setTextColor(color[0], color[1], color[2]);
  } else if (typeof color === 'string') {
    doc.setTextColor(color);
  }
};

// Add Hindi text to jsPDF at a specific position with proper alignment and multi-line support
const addHindiText = (
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  isBold: boolean = false,
  align: 'left' | 'center' | 'right' = 'left',
  textColor: any = '#0f172a'
) => {
  if (!text) return;

  const lines = text.split('\n');
  let currentY = y;
  const lineSpacingMm = fontSize * 1.35 * 0.352778;

  lines.forEach((line) => {
    const hasHindi = /[\u0900-\u097F]/.test(line);
    if (!hasHindi) {
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      setJsPDFTextColor(doc, textColor);
      doc.text(line, x, currentY, { align: align as any });
    } else {
      let canvasColor = '#0f172a';
      if (Array.isArray(textColor)) {
        canvasColor = `rgb(${textColor[0]}, ${textColor[1]}, ${textColor[2]})`;
      } else if (typeof textColor === 'string') {
        canvasColor = textColor;
      }

      const { dataUrl, width, height } = renderHindiToCanvas(line, fontSize, isBold, canvasColor);
      const mmWidth  = width  * 0.264583;
      const mmHeight = height * 0.264583;

      let finalX = x;
      if (align === 'center') finalX = x - mmWidth / 2;
      else if (align === 'right') finalX = x - mmWidth;

      const finalY = currentY - mmHeight / 2 - 0.25;
      doc.addImage(dataUrl, 'PNG', finalX, finalY, mmWidth, mmHeight);
    }
    currentY += lineSpacingMm;
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// FIX 3: autoTable Hindi cell renderer
//   • Store the rendered fontSize at parse time with the same PDF_PT_TO_PX
//     correction so didDrawCell gets the correct upscaled size.
//   • In didDrawCell: render at the FULL corrected size, then SCALE DOWN to
//     fit the cell (aspect-ratio preserved).  This way text is always crisp
//     and shrinks gracefully instead of being tiny.
// ─────────────────────────────────────────────────────────────────────────────
const autoTable = (doc: any, options: any) => {
  const originalDidParseCell = options.didParseCell;
  const originalDidDrawCell  = options.didDrawCell;

  options.didParseCell = function (data: any) {
    if (data && data.cell) {
      const text = data.cell.text ? data.cell.text.join('\n') : '';
      const hasHindi = /[\u0900-\u097F]/.test(text);

      if (hasHindi && text.trim().length > 0) {
        data.cell.raw = data.cell.raw || {};
        if (typeof data.cell.raw === 'object') {
          data.cell.raw.hindiText = text;
          data.cell.raw.isBold   = data.cell.styles.fontStyle === 'bold';

          let color = '#0f172a';
          const tc = data.cell.styles.textColor;
          if (Array.isArray(tc))       color = `rgb(${tc[0]}, ${tc[1]}, ${tc[2]})`;
          else if (typeof tc === 'string') color = tc;
          data.cell.raw.textColor = color;

          // Store fontSize in pt as jsPDF gives it — renderHindiToCanvas will
          // apply the PDF_PT_TO_PX conversion internally.
          data.cell.raw.fontSize = data.cell.styles.fontSize || 5;
          data.cell.raw.halign   = data.cell.styles.halign   || 'center';
        }
        data.cell.text = []; // prevent broken glyph rendering by jsPDF
      } else {
        const docFont  = doc.getFont() ? doc.getFont().fontName : 'helvetica';
        const cellFont = getBestFontForText(text, docFont);
        data.cell.styles.font = cellFont;
        if (cellFont === 'helvetica' && text.length > 20) {
          data.cell.styles.fontSize = Math.min(data.cell.styles.fontSize || 7, 5.5);
        }
      }
    }
    if (originalDidParseCell) originalDidParseCell.call(this, data);
  };

  options.didDrawCell = function (data: any) {
    if (data && data.cell && data.cell.raw && data.cell.raw.hindiText) {
      const text      = data.cell.raw.hindiText as string;
      const isBold    = data.cell.raw.isBold    as boolean;
      const fontSize  = data.cell.raw.fontSize  as number;   // pt
      const textColor = data.cell.raw.textColor as string;
      const halign    = data.cell.raw.halign    as string;

      const { dataUrl, width, height } = renderHindiToCanvas(text, fontSize, isBold, textColor);

      // Convert canvas logical px → mm
      const mmWidth  = width  * 0.264583;
      const mmHeight = height * 0.264583;

      const cellWidth  = data.cell.width;
      const cellHeight = data.cell.height;

      // Scale DOWN to fit cell (with 1 mm padding each side)
      const maxW = cellWidth  - 2;
      const maxH = cellHeight - 1;
      let finalW = mmWidth;
      let finalH = mmHeight;

      if (finalW > maxW) {
        finalH = (maxW / finalW) * finalH;
        finalW = maxW;
      }
      if (finalH > maxH) {
        finalW = (maxH / finalH) * finalW;
        finalH = maxH;
      }

      // Horizontal alignment
      let xOffset = 1;
      if (halign === 'center') xOffset = (cellWidth - finalW) / 2;
      else if (halign === 'right') xOffset = cellWidth - finalW - 1;

      const yOffset = (cellHeight - finalH) / 2;

      doc.addImage(dataUrl, 'PNG', data.cell.x + xOffset, data.cell.y + yOffset, finalW, finalH);
    }
    if (originalDidDrawCell) originalDidDrawCell.call(this, data);
  };

  autoTableImport(doc, options);
};

let devanagariFontBase64Promise: Promise<string | null> | null = null;

const getDevanagariFontBase64 = (): Promise<string | null> => {
  if (devanagariFontBase64Promise) return devanagariFontBase64Promise;

  devanagariFontBase64Promise = (async () => {
    const urls = [
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/poppins/Poppins-Regular.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/hind/Hind-Regular.ttf',
      'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/Poppins-Regular.ttf',
      'https://raw.githubusercontent.com/google/fonts/main/ofl/hind/Hind-Regular.ttf',
      'https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@master/unhinted/ttf/NotoSansDevanagari/NotoSansDevanagari-Regular.ttf',
      'https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@main/unhinted/ttf/NotoSansDevanagari/NotoSansDevanagari-Regular.ttf',
      'https://fonts.gstatic.com/s/notosansdevanagari/v21/rax6HiKOXv020XG4zXv_xH4Ntd6X_Qv0.ttf',
      'https://fonts.gstatic.com/s/notosansdevanagari/v18/ShE8mXW6V_bDA9_bDo9O_x9W-ZWevB0Ska-9sQ.ttf'
    ];

    for (const url of urls) {
      try {
        console.log(`fetching font: ${url}`);
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) continue;
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength < 10000) continue;
        const bytes = new Uint8Array(buffer);
        let binary = '';
        const chunkSize = 65536;
        for (let i = 0; i < bytes.byteLength; i += chunkSize) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize) as any);
        }
        console.log(`Font loaded from: ${url}`);
        return btoa(binary);
      } catch (error) {
        console.warn(`Font load failed: ${url}`, error);
      }
    }
    console.error('All Devanagari font mirrors exhausted.');
    return null;
  })();

  return devanagariFontBase64Promise;
};

/**
 * 1. Export the selected shop's overall Parcha list/table to a beautiful PDF report
 */
export const exportShopParchasToPDF = async (
  groupName: string,
  shopName: string,
  shopLocation: string,
  shopId: string,
  parchasList: any[],
  salesmenList: any[]
) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const fontBase64 = await getDevanagariFontBase64();
  let fontName = 'helvetica';
  if (fontBase64) {
    doc.addFileToVFS('NotoSansDevanagari-Regular.ttf', fontBase64);
    doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari', 'normal');
    doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari', 'bold');
    doc.setFont('NotoSansDevanagari');
    fontName = 'NotoSansDevanagari';
  }

  addHindiText(doc, '|| श्री आशापुरा माताय नमः ||            || श्री मुनिराज नमः ||            || जय मातेश माताय नमः ||', 105, 10, 6.5, false, 'center', [51, 65, 85]);
  addHindiText(doc, groupName ? groupName.toUpperCase() : 'शिव शक्ति समूह', 105, 17, 16, true, 'center', [15, 23, 42]);
  addHindiText(doc, 'दुकान दैनिक बिक्री विवरण पत्रक (Shop Sales Statements Account)', 105, 22, 9, false, 'center', [15, 23, 42]);

  let dateRangeStr = 'N/A';
  if (parchasList.length > 0) {
    const dates = parchasList.map((p) => p.date).sort();
    dateRangeStr = `${formatIndianDate(dates[0])} से ${formatIndianDate(dates[dates.length - 1])}`;
  }

  const metaLeftRows = [
    ['समूह का नाम (Group)', groupName ? groupName.toUpperCase() : 'शिव शक्ति समूह'],
    ['दुकान का नाम (Shop)', shopName],
    ['दुकान क्रमांक (Shop ID)', shopId],
    ['दुकान का स्थान (Location)', shopLocation]
  ];

  const metaRightRows = [
    ['विवरण अवधि (Period)', dateRangeStr],
    ['कुल दैनिक पर्चे (Slips)', parchasList.length.toString()],
    ['मुद्रण तिथि (Generated)', formatIndianDateTime(new Date())]
  ];

  autoTable(doc, {
    startY: 28,
    margin: { left: 15 },
    tableWidth: 90,
    head: [[{ content: 'दुकान का विवरण (Shop Details)', colSpan: 2 }]],
    body: metaLeftRows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], font: fontName, fontStyle: 'bold', fontSize: 7.5, cellPadding: 1, halign: 'center' },
    styles: { font: fontName, fontSize: 7, cellPadding: 1.2 },
    columnStyles: { 0: { cellWidth: 35, fontStyle: 'bold' }, 1: { cellWidth: 55 } }
  });

  const leftFinalY = (doc as any).lastAutoTable.finalY || 52;

  autoTable(doc, {
    startY: 28,
    margin: { left: 110 },
    tableWidth: 85,
    head: [[{ content: 'विवरण अवधि (Statement Period)', colSpan: 2 }]],
    body: metaRightRows,
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255], font: fontName, fontStyle: 'bold', fontSize: 7.5, cellPadding: 1, halign: 'center' },
    styles: { font: fontName, fontSize: 7, cellPadding: 1.2 },
    columnStyles: { 0: { cellWidth: 35, fontStyle: 'bold' }, 1: { cellWidth: 50 } }
  });

  const rightFinalY = (doc as any).lastAutoTable.finalY || 52;
  const startYSummaryCard = Math.max(leftFinalY, rightFinalY) + 4;

  const totalSales       = parchasList.reduce((sum, p) => sum + p.totalSalesAmount, 0);
  const totalSubmitted   = parchasList.reduce((sum, p) => sum + p.amountSubmitted,  0);
  const totalOutstanding = parchasList.reduce((sum, p) => sum + p.outstanding,      0);
  const totalExpenses    = parchasList.reduce((sum, p) => sum + (p.expenses || 0),  0);

  autoTable(doc, {
    startY: startYSummaryCard,
    margin: { left: 15 },
    tableWidth: 180,
    head: [[
      { content: 'कुल बिक्री (Cumulative Sales)',        styles: { halign: 'center', fillColor: [30, 41, 59] } },
      { content: 'कुल व्यय (Cumulative Expenses)',       styles: { halign: 'center', fillColor: [100, 116, 139] } },
      { content: 'कुल जमा (Cumulative Deposit)',         styles: { halign: 'center', fillColor: [22, 101, 52] } },
      { content: 'कुल बकाया उधारी (Net Outstanding)',   styles: { halign: 'center', fillColor: [185, 28, 28] } }
    ]],
    body: [[ formatCurrHindi(totalSales), formatCurrHindi(totalExpenses), formatCurrHindi(totalSubmitted), formatCurrHindi(totalOutstanding) ]],
    theme: 'grid',
    styles: { font: fontName, fontSize: 9.5, fontStyle: 'bold', halign: 'center', cellPadding: 2 },
    columnStyles: {
      0: { textColor: [15, 23, 42] },
      1: { textColor: [15, 23, 42] },
      2: { textColor: [22, 101, 52] },
      3: { textColor: [185, 28, 28] }
    }
  });

  const afterStatsY = (doc as any).lastAutoTable.finalY + 4;

  const salesmanStats: { [name: string]: { count: number; sales: number; submitted: number; out: number } } = {};
  parchasList.forEach((p) => {
    const name = formatSalesmanNames(p.salesmanId, salesmenList) || 'अज्ञात विक्रेता';
    if (!salesmanStats[name]) salesmanStats[name] = { count: 0, sales: 0, submitted: 0, out: 0 };
    salesmanStats[name].count += 1;
    salesmanStats[name].sales += p.totalSalesAmount;
    salesmanStats[name].submitted += p.amountSubmitted;
    salesmanStats[name].out += p.outstanding;
  });

  const salesmanBody = Object.entries(salesmanStats).map(([name, stats]) => [
    name, stats.count.toString(),
    formatCurrHindi(stats.sales), formatCurrHindi(stats.submitted), formatCurrHindi(stats.out)
  ]);

  autoTable(doc, {
    startY: afterStatsY,
    margin: { left: 15 },
    tableWidth: 180,
    head: [[
      { content: 'विक्रेता का नाम (Salesman Name)', styles: { halign: 'left' } },
      { content: 'कुल पर्चे (Slips)',               styles: { halign: 'center' } },
      { content: 'कुल बिक्री (Sales)',               styles: { halign: 'right' } },
      { content: 'कुल जमा (Deposited)',              styles: { halign: 'right' } },
      { content: 'कुल बकाया उधारी (Outstanding)',   styles: { halign: 'right' } }
    ]],
    body: salesmanBody,
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255], font: fontName, fontStyle: 'bold', fontSize: 7, cellPadding: 1 },
    styles: { font: fontName, fontSize: 7, cellPadding: 1.2 },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right', textColor: [22, 101, 52] },
      4: { halign: 'right', textColor: [185, 28, 28] }
    }
  });

  const afterSalesmanY = (doc as any).lastAutoTable.finalY + 5;

  const sortedParchas = [...parchasList].sort((a, b) => b.date.localeCompare(a.date));
  const tableRows = sortedParchas.map((p) => {
    const name = formatSalesmanNames(p.salesmanId, salesmenList) || 'अज्ञात विक्रेता';
    return [
      formatIndianDate(p.date), name,
      formatCurrHindi(p.totalSalesAmount), formatCurrHindi(p.amountSubmitted),
      formatCurrHindi(p.expenses || 0), formatCurrHindi(p.outstanding),
      p.status === 'clear' ? 'पूर्ण भुगतान (CLEAR)' : 'बकाया शेष (PENDING)'
    ];
  });

  autoTable(doc, {
    startY: afterSalesmanY,
    head: [['दिनांक (Date)', 'विक्रेता (Salesman Name)', 'कुल बिक्री (Total Sales)', 'जमा रकम (Deposited)', 'व्यय (Expenses)', 'बकाया उधारी (Outstanding)', 'स्थिति (Status)']],
    body: tableRows,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], font: fontName, fontStyle: 'bold', fontSize: 7.5, cellPadding: 1.8 },
    styles: { font: fontName, fontSize: 7, cellPadding: 1.8 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 24, font: fontName, halign: 'center' },
      1: { cellWidth: 32, font: fontName },
      2: { halign: 'right', font: fontName },
      3: { halign: 'right', textColor: [22, 101, 52], font: fontName },
      4: { halign: 'right', font: fontName },
      5: { halign: 'right', textColor: [185, 28, 28], font: fontName },
      6: { halign: 'center', fontStyle: 'bold', font: fontName }
    },
    didParseCell: function (data: any) {
      if (data.column.index === 6) {
        const text = data.cell.text[0];
        if (text && text.includes('CLEAR'))   data.cell.styles.textColor = [22, 101, 52];
        else if (text && text.includes('PENDING')) data.cell.styles.textColor = [185, 28, 28];
      }
    }
  });

  const finalYOfTable = (doc as any).lastAutoTable.finalY || afterSalesmanY + 50;

  addHindiText(doc, 'यह रिपोर्ट ओनर पोर्टल द्वारा डिजिटल रूप से तैयार एवं सत्यापित की गई है। यह विवरणी पूर्णतः सत्यापित एवं त्रुटिहीन है।', 15, finalYOfTable + 10, 6.5, false, 'left', [148, 163, 184]);
  addHindiText(doc, '__________________________\nविक्रेता के हस्ताक्षर\n(Salesman Signature)', 50, finalYOfTable + 22, 7.5, false, 'center', [71, 85, 105]);
  addHindiText(doc, '__________________________\nपर्यवेक्षक / स्वामी के हस्ताक्षर\n(Owner Signature)', 160, finalYOfTable + 22, 7.5, false, 'center', [71, 85, 105]);

  doc.save(`${shopName.replace(/\s+/g, '_')}_Overall_Statements_${new Date().toISOString().slice(0, 10)}.pdf`);
};

/**
 * 2. Export shop parchas to Excel
 */
export const exportShopParchasToExcel = (
  groupName: string,
  shopName: string,
  shopLocation: string,
  shopId: string,
  parchasList: any[],
  salesmenList: any[]
) => {
  const sortedParchas = [...parchasList].sort((a, b) => b.date.localeCompare(a.date));
  const rows: any[] = [
    [groupName.toUpperCase()],
    [`Shop Name: ${shopName}`, `Location: ${shopLocation}`, `Shop ID: ${shopId}`],
    [`Report Title: Daily Sales Statement Summary`, `Exported On: ${formatIndianDateTime(new Date())}`],
    [],
    ['Date', 'Salesman Name', 'Total Sales Amount (Rs.)', 'Amount Deposited (Rs.)', 'Pending Outstanding (Rs.)', 'Expenses (Rs.)', 'Status']
  ];

  sortedParchas.forEach((p) => {
    const name = formatSalesmanNames(p.salesmanId, salesmenList) || 'Unknown Salesman';
    rows.push([ formatIndianDate(p.date), name, p.totalSalesAmount, p.amountSubmitted, p.outstanding, p.expenses || 0, p.status.toUpperCase() ]);
  });

  const totalSales       = parchasList.reduce((sum, p) => sum + p.totalSalesAmount, 0);
  const totalSubmitted   = parchasList.reduce((sum, p) => sum + p.amountSubmitted,  0);
  const totalOutstanding = parchasList.reduce((sum, p) => sum + p.outstanding,      0);
  const totalExpenses    = parchasList.reduce((sum, p) => sum + (p.expenses || 0),  0);
  rows.push([]);
  rows.push(['CUMULATIVE TOTALS', '', totalSales, totalSubmitted, totalOutstanding, totalExpenses, '']);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 15 }, { wch: 22 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Shop Parchas Summary');
  XLSX.writeFile(wb, `${shopName.replace(/\s+/g, '_')}_Overall_Statements_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

export const exportSingleParchaToPDF = async (
  groupName: string,
  shopName: string,
  shopLocation: string,
  shopId: string,
  salesmanName: string,
  date: string,
  itemsList: any[],
  expenses: number,
  totalSalesAmount: number,
  amountSubmitted: number,
  outstanding: number,
  denominations?: any,
  commissionTransactions?: any[]
) => {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try { await document.fonts.load('12px Hind'); } catch (e) { /* ignore */ }
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const fontBase64 = await getDevanagariFontBase64();
  let fontName = 'helvetica';
  if (fontBase64) {
    doc.addFileToVFS('NotoSansDevanagari-Regular.ttf', fontBase64);
    doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari', 'normal');
    doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari', 'bold');
    doc.setFont('NotoSansDevanagari');
    fontName = 'NotoSansDevanagari';
  }

  const getSaleVal = (item: any, type: 'B' | 'H' | 'Q') => {
    const open   = Number(item[`open${type}`])   || 0;
    const amad   = Number(item[`amad${type}`])   || 0;
    const bhejan = Number(item[`bhejan${type}`]) || 0;
    const close  = Number(item[`close${type}`])  || 0;
    return Math.max(0, open + amad - bhejan - close);
  };

  const getDenominationsTotal = (denoms: any) => {
    if (!denoms) return 0;
    return (
      (Number(denoms.note500) || 0) * 500 +
      (Number(denoms.note200) || 0) * 200 +
      (Number(denoms.note100) || 0) * 100 +
      (Number(denoms.note50)  || 0) * 50  +
      (Number(denoms.note20)  || 0) * 20  +
      (Number(denoms.note10)  || 0) * 10  +
      (Number(denoms.note5)   || 0) * 5   +
      (Number(denoms.coins)   || 0)
    );
  };

  const calcTotalsForList = (list: any[]) => {
    let openB = 0, openH = 0, openQ = 0;
    let amadB = 0, amadH = 0, amadQ = 0;
    let bhejanB = 0, bhejanH = 0, bhejanQ = 0;
    let totalB = 0, totalH = 0, totalQ = 0;
    let closeB = 0, closeH = 0, closeQ = 0;
    let saleB = 0, saleH = 0, saleQ = 0;
    let rowTotalSum = 0;
    list.forEach(i => {
      const oB = Number(i.openB) || 0; const oH = Number(i.openH) || 0; const oQ = Number(i.openQ) || 0;
      openB += oB; openH += oH; openQ += oQ;
      const aB = Number(i.amadB) || 0; const aH = Number(i.amadH) || 0; const aQ = Number(i.amadQ) || 0;
      amadB += aB; amadH += aH; amadQ += aQ;
      const bB = Number(i.bhejanB) || 0; const bH = Number(i.bhejanH) || 0; const bQ = Number(i.bhejanQ) || 0;
      bhejanB += bB; bhejanH += bH; bhejanQ += bQ;
      totalB += oB + aB - bB; totalH += oH + aH - bH; totalQ += oQ + aQ - bQ;
      const cB = Number(i.closeB) || 0; const cH = Number(i.closeH) || 0; const cQ = Number(i.closeQ) || 0;
      closeB += cB; closeH += cH; closeQ += cQ;
      const sB = getSaleVal(i, 'B'); const sH = getSaleVal(i, 'H'); const sQ = getSaleVal(i, 'Q');
      saleB += sB; saleH += sH; saleQ += sQ;
      rowTotalSum += sB * (Number(i.rateB) || 0) + sH * (Number(i.rateH) || 0) + sQ * (Number(i.rateQ) || 0);
    });
    return { openB, openH, openQ, amadB, amadH, amadQ, bhejanB, bhejanH, bhejanQ, totalB, totalH, totalQ, closeB, closeH, closeQ, saleB, saleH, saleQ, rowTotalSum };
  };

  const mapItemToRow = (item: any) => {
    const totalB = (Number(item.openB) || 0) + (Number(item.amadB) || 0) - (Number(item.bhejanB) || 0);
    const totalH = (Number(item.openH) || 0) + (Number(item.amadH) || 0) - (Number(item.bhejanH) || 0);
    const totalQ = (Number(item.openQ) || 0) + (Number(item.amadQ) || 0) - (Number(item.bhejanQ) || 0);
    const saleB = getSaleVal(item, 'B');
    const saleH = getSaleVal(item, 'H');
    const saleQ = getSaleVal(item, 'Q');
    const grandTotalRow = saleB * (Number(item.rateB) || 0) + saleH * (Number(item.rateH) || 0) + saleQ * (Number(item.rateQ) || 0);
    return [
      item.name,
      formatVal(item.openB),  formatVal(item.openH),  formatVal(item.openQ),
      formatVal(item.amadB),  formatVal(item.amadH),  formatVal(item.amadQ),
      formatVal(item.bhejanB),formatVal(item.bhejanH),formatVal(item.bhejanQ),
      formatVal(totalB),      formatVal(totalH),      formatVal(totalQ),
      formatVal(item.closeB), formatVal(item.closeH), formatVal(item.closeQ),
      formatVal(saleB),       formatVal(saleH),       formatVal(saleQ),
      formatVal(item.rateB),  formatVal(item.rateH),  formatVal(item.rateQ),
      grandTotalRow > 0 ? grandTotalRow : '-'
    ];
  };

  const getTableHeaderRow = () => [
    { content: 'उत्पाद का नाम',     rowSpan: 2, styles: { valign: 'middle', halign: 'left',  fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'प्रारंभिक स्टॉक',  colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'प्राप्त स्टॉक',    colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'स्थानांतरित स्टॉक',colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'योग स्टॉक',        colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'अंतिम स्टॉक',      colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'बिक्री',            colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'विक्रय दर (₹)',     colSpan: 3, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } },
    { content: 'कुल विक्रय मूल्य', rowSpan: 2, styles: { valign: 'middle', halign: 'right', fillColor: [241,245,249], textColor: [15,23,42],  fontStyle: 'bold' } }
  ];

  const getSubHeaderRow = (b: string, h: string, q: string) => {
    const s = (label: string) => ({ content: label, styles: { fillColor: [248,250,252], textColor: [100,116,139], fontStyle: 'bold', halign: 'center' } });
    return [ s(b),s(h),s(q), s(b),s(h),s(q), s(b),s(h),s(q), s(b),s(h),s(q), s(b),s(h),s(q), s(b),s(h),s(q), s('B'),s('H'),s('Q') ];
  };

  const getCategoryTotalRow = (title: string, list: any[]) => {
    const c = calcTotalsForList(list);
    const cs = (v: any) => ({ content: formatVal(v), styles: { fontStyle: 'bold', textColor: [15,23,42], fillColor: [241,245,249] } });
    return [
      { content: title, styles: { fontStyle: 'bold', textColor: [15,23,42], fillColor: [241,245,249], halign: 'left' } },
      cs(c.openB),cs(c.openH),cs(c.openQ), cs(c.amadB),cs(c.amadH),cs(c.amadQ),
      cs(c.bhejanB),cs(c.bhejanH),cs(c.bhejanQ), cs(c.totalB),cs(c.totalH),cs(c.totalQ),
      cs(c.closeB),cs(c.closeH),cs(c.closeQ), cs(c.saleB),cs(c.saleH),cs(c.saleQ),
      cs('-'),cs('-'),cs('-'),
      { content: c.rowTotalSum > 0 ? c.rowTotalSum : '-', styles: { fontStyle: 'bold', textColor: [15,23,42], fillColor: [241,245,249], halign: 'right' } }
    ];
  };

  const get23ColumnStyles = (fn: string) => ({
    0:  { cellWidth: 38, font: fn, halign: 'left' },
    1:  { cellWidth: 6.2 }, 2:  { cellWidth: 6.2 }, 3:  { cellWidth: 6.2 },
    4:  { cellWidth: 6.2 }, 5:  { cellWidth: 6.2 }, 6:  { cellWidth: 6.2 },
    7:  { cellWidth: 6.2 }, 8:  { cellWidth: 6.2 }, 9:  { cellWidth: 6.2 },
    10: { cellWidth: 6.2 }, 11: { cellWidth: 6.2 }, 12: { cellWidth: 6.2 },
    13: { cellWidth: 6.2 }, 14: { cellWidth: 6.2 }, 15: { cellWidth: 6.2 },
    16: { cellWidth: 6.3 }, 17: { cellWidth: 6.3 }, 18: { cellWidth: 6.3 },
    19: { cellWidth: 7.5 }, 20: { cellWidth: 7.5 }, 21: { cellWidth: 7.5 },
    22: { cellWidth: 16.6, halign: 'right', fontStyle: 'bold', font: fn }
  });

  const writePDFHeader = (title: string) => {
    addHindiText(doc, '|| श्री आशापुरा माताय नमः ||            || श्री मुनिराज नमः ||            || जय मातेश माताय नमः ||', 105, 10, 6.5, false, 'center', [100, 116, 139]);
    addHindiText(doc, `दिनांक: ${formatIndianDate(date)}`, 200, 10, 6.5, false, 'right', [100, 116, 139]);
    addHindiText(doc, groupName ? groupName.toUpperCase() : 'शिव शक्ति समूह', 105, 16, 16, true, 'center', [15, 23, 42]);
    addHindiText(doc, title, 105, 21, 8.5, false, 'center', [71, 85, 105]);
    addHindiText(doc, `दुकान का नाम: ${shopName} | दुकान ID: ${shopId} | स्थान: ${shopLocation}`, 10, 27, 7.5, false, 'left', [71, 85, 105]);
    addHindiText(doc, `विक्रेता का नाम: ${salesmanName || '__________'}`, 200, 27, 7.5, false, 'right', [71, 85, 105]);
  };

  // PAGE 1: English & Rum
  writePDFHeader('(दैनिक बिक्री विवरण पत्रक — अंग्रेजी एवं रम)');
  const p1Rows: any[] = [];
  const englishItems = itemsList.filter(i => i.category === 'English');
  if (englishItems.length > 0) {
    p1Rows.push([{ content: '★ अंग्रेजी मदिरा (English Liquor)', colSpan: 23, styles: { fillColor: [224,231,255], textColor: [30,27,75], fontStyle: 'bold', halign: 'left', fontSize: 5.5, cellPadding: 1 } }]);
    p1Rows.push(getTableHeaderRow());
    p1Rows.push(getSubHeaderRow('बो.', 'अ.', 'प.'));
    englishItems.forEach(item => p1Rows.push(mapItemToRow(item)));
    p1Rows.push(getCategoryTotalRow('अंग्रेजी योग', englishItems));
  }
  const rumItems = itemsList.filter(i => i.category === 'Rum');
  if (rumItems.length > 0) {
    p1Rows.push([{ content: '★ रम मदिरा (Rum Liquor)', colSpan: 23, styles: { fillColor: [254,243,199], textColor: [120,53,4], fontStyle: 'bold', halign: 'left', fontSize: 5.5, cellPadding: 1 } }]);
    p1Rows.push(getTableHeaderRow());
    p1Rows.push(getSubHeaderRow('बो.', 'अ.', 'प.'));
    rumItems.forEach(item => p1Rows.push(mapItemToRow(item)));
    p1Rows.push(getCategoryTotalRow('रम योग', rumItems));
  }
  autoTable(doc, {
    startY: 32, margin: { left: 10, right: 10 }, body: p1Rows, theme: 'grid',
    styles: { font: fontName, fontSize: 5.0, cellPadding: 0.7, halign: 'center', lineWidth: 0.1, lineColor: [229,231,235] },
    columnStyles: get23ColumnStyles(fontName)
  });

  // PAGE 2: Vodka, Beer, Desi
  doc.addPage();
  writePDFHeader('(दैनिक बिक्री विवरण पत्रक — वोदका, बीयर एवं देशी)');
  let currentY = 32;

  const vodkaItems = itemsList.filter(i => i.category === 'Vodka');
  if (vodkaItems.length > 0) {
    const vodkaRows: any[] = [];
    vodkaRows.push([{ content: '★ वोदका मदिरा (Vodka)', colSpan: 23, styles: { fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold', halign: 'left', fontSize: 5.5, cellPadding: 0.8 } }]);
    vodkaRows.push(getTableHeaderRow()); vodkaRows.push(getSubHeaderRow('बो.', 'अ.', 'प.'));
    vodkaItems.forEach(item => vodkaRows.push(mapItemToRow(item)));
    vodkaRows.push(getCategoryTotalRow('वोदका योग', vodkaItems));
    autoTable(doc, { startY: currentY, margin: { left: 10, right: 10 }, body: vodkaRows, theme: 'grid', styles: { font: fontName, fontSize: 4.8, cellPadding: 0.5, halign: 'center', lineWidth: 0.05, lineColor: [229,231,235] }, columnStyles: get23ColumnStyles(fontName) });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  const beerItems = itemsList.filter(i => i.category === 'Beer');
  if (beerItems.length > 0) {
    const beerRows: any[] = [];
    beerRows.push([{ content: '★ बीयर (Beer)', colSpan: 23, styles: { fillColor: [209,250,229], textColor: [6,78,59], fontStyle: 'bold', halign: 'left', fontSize: 5.5, cellPadding: 0.8 } }]);
    beerRows.push(getTableHeaderRow()); beerRows.push(getSubHeaderRow('650ml', '500ml', '330ml'));
    beerItems.forEach(item => beerRows.push(mapItemToRow(item)));
    beerRows.push(getCategoryTotalRow('बीयर योग', beerItems));
    autoTable(doc, { startY: currentY, margin: { left: 10, right: 10 }, body: beerRows, theme: 'grid', styles: { font: fontName, fontSize: 4.8, cellPadding: 0.5, halign: 'center', lineWidth: 0.05, lineColor: [229,231,235] }, columnStyles: get23ColumnStyles(fontName) });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  const desiItems = itemsList.filter(i => i.category === 'Desi');
  if (desiItems.length > 0) {
    const desiRows: any[] = [];
    desiRows.push([{ content: '★ देशी मदिरा (Desi Liquor)', colSpan: 16, styles: { fillColor: [254,243,199], textColor: [120,53,4], fontStyle: 'bold', halign: 'left', fontSize: 5.5, cellPadding: 0.8 } }]);
    desiRows.push([
      { content: 'उत्पाद का नाम', rowSpan: 2, styles: { valign: 'middle', halign: 'left', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'प्रारंभिक स्टॉक', colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'प्राप्त स्टॉक',   colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'स्थानांतरित स्टॉक', colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'योग स्टॉक',       colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'अंतिम स्टॉक',     colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'बिक्री',           colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'दर (₹)',           colSpan: 2, styles: { halign: 'center', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } },
      { content: 'कुल विक्रय मूल्य', rowSpan: 2, styles: { valign: 'middle', halign: 'right', fillColor: [241,245,249], textColor: [15,23,42], fontStyle: 'bold' } }
    ]);
    const ds = (label: string) => ({ content: label, styles: { fillColor: [248,250,252], textColor: [100,116,139], fontStyle: 'bold', halign: 'center' } });
    desiRows.push([ ds('बोतल'),ds('पव्वा'), ds('बोतल'),ds('पव्वा'), ds('बोतल'),ds('पव्वा'), ds('बोतल'),ds('पव्वा'), ds('बोतल'),ds('पव्वा'), ds('बोतल'),ds('पव्वा'), ds('B'),ds('Q') ]);
    desiItems.forEach(item => {
      const totB = (Number(item.openB)||0)+(Number(item.amadB)||0)-(Number(item.bhejanB)||0);
      const totQ = (Number(item.openQ)||0)+(Number(item.amadQ)||0)-(Number(item.bhejanQ)||0);
      const saleB = getSaleVal(item,'B'); const saleQ = getSaleVal(item,'Q');
      const rowVal = saleB*(Number(item.rateB)||0)+saleQ*(Number(item.rateQ)||0);
      desiRows.push([ item.name, formatVal(item.openB),formatVal(item.openQ), formatVal(item.amadB),formatVal(item.amadQ), formatVal(item.bhejanB),formatVal(item.bhejanQ), formatVal(totB),formatVal(totQ), formatVal(item.closeB),formatVal(item.closeQ), formatVal(saleB),formatVal(saleQ), formatVal(item.rateB),formatVal(item.rateQ), rowVal>0?rowVal:'-' ]);
    });
    const dt = calcTotalsForList(desiItems);
    const dc = (v: any) => ({ content: formatVal(v), styles: { fontStyle: 'bold', textColor: [15,23,42], fillColor: [241,245,249] } });
    desiRows.push([ { content:'देशी योग', styles:{fontStyle:'bold',textColor:[15,23,42],fillColor:[241,245,249],halign:'left'} }, dc(dt.openB),dc(dt.openQ), dc(dt.amadB),dc(dt.amadQ), dc(dt.bhejanB),dc(dt.bhejanQ), dc(dt.totalB),dc(dt.totalQ), dc(dt.closeB),dc(dt.closeQ), dc(dt.saleB),dc(dt.saleQ), dc('-'),dc('-'), { content:dt.rowTotalSum>0?dt.rowTotalSum:'-', styles:{fontStyle:'bold',textColor:[15,23,42],fillColor:[241,245,249],halign:'right'} } ]);
    autoTable(doc, {
      startY: currentY, margin: { left: 10, right: 10 }, body: desiRows, theme: 'grid',
      styles: { font: fontName, fontSize: 4.8, cellPadding: 0.5, halign: 'center', lineWidth: 0.05, lineColor: [229,231,235] },
      columnStyles: { 0:{cellWidth:40,font:fontName,halign:'left'}, 1:{cellWidth:9.3},2:{cellWidth:9.3},3:{cellWidth:9.3},4:{cellWidth:9.3},5:{cellWidth:9.3},6:{cellWidth:9.3},7:{cellWidth:9.3},8:{cellWidth:9.3},9:{cellWidth:9.3},10:{cellWidth:9.3},11:{cellWidth:9.3},12:{cellWidth:9.3},13:{cellWidth:10.3},14:{cellWidth:10.3},15:{cellWidth:18.1,halign:'right',fontStyle:'bold',font:fontName} }
    });
    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // Page 2 summary tables
  const expenseBody = [
    ['दैनिक दुकान खर्च',   formatCurrHindi(expenses)],
    ['विविध खर्च / टूट फूट', '-'],
    ['कुल खर्च योग',       formatCurrHindi(expenses)]
  ];
  autoTable(doc, {
    startY: currentY, margin: { left: 10 }, tableWidth: 55,
    head: [[{ content: 'खर्ची विवरण (Expenses)', colSpan: 2 }]],
    body: expenseBody, theme: 'grid',
    headStyles: { fillColor: [100,116,139], textColor: [255,255,255], font: fontName, fontStyle: 'bold', fontSize: 5, cellPadding: 0.6, halign: 'center' },
    styles: { font: fontName, fontSize: 4.5, cellPadding: 0.8 },
    columnStyles: { 0:{cellWidth:35,font:fontName}, 1:{cellWidth:20,halign:'right',fontStyle:'bold'} },
    didParseCell: function(data:any){ if(data.row.index===expenseBody.length-1){ data.cell.styles.fontStyle='bold'; data.cell.styles.fillColor=[241,245,249]; } }
  });

  const denomRows = [
    ['500 x', String(denominations?.note500||0), formatCurrHindi((denominations?.note500||0)*500)],
    ['200 x', String(denominations?.note200||0), formatCurrHindi((denominations?.note200||0)*200)],
    ['100 x', String(denominations?.note100||0), formatCurrHindi((denominations?.note100||0)*100)],
    ['50 x',  String(denominations?.note50 ||0), formatCurrHindi((denominations?.note50 ||0)*50)],
    ['20 x',  String(denominations?.note20 ||0), formatCurrHindi((denominations?.note20 ||0)*20)],
    ['10 x',  String(denominations?.note10 ||0), formatCurrHindi((denominations?.note10 ||0)*10)],
    ['5 x',   String(denominations?.note5  ||0), formatCurrHindi((denominations?.note5  ||0)*5)],
    ['सिक्के', '', formatCurrHindi(denominations?.coins||0)],
    ['योग',    '', formatCurrHindi(getDenominationsTotal(denominations||{}))]
  ];
  autoTable(doc, {
    startY: currentY, margin: { left: 68 }, tableWidth: 65,
    head: [[{ content: 'रकम विवरण (Denominations)', colSpan: 3 }]],
    body: denomRows, theme: 'grid',
    headStyles: { fillColor: [71,85,105], textColor: [255,255,255], font: fontName, fontStyle: 'bold', fontSize: 5, cellPadding: 0.6, halign: 'center' },
    styles: { font: fontName, fontSize: 4.2, cellPadding: 0.7 },
    columnStyles: { 0:{cellWidth:20,fontStyle:'bold'}, 1:{cellWidth:15,halign:'center'}, 2:{cellWidth:30,halign:'right',fontStyle:'bold'} },
    didParseCell: function(data:any){ if(data.row.index===denomRows.length-1){ data.cell.styles.fontStyle='bold'; data.cell.styles.fillColor=[224,231,255]; data.cell.styles.textColor=[30,27,75]; } }
  });

  const englishSumVal = calcTotalsForList(englishItems).rowTotalSum + calcTotalsForList(rumItems).rowTotalSum + calcTotalsForList(vodkaItems).rowTotalSum;
  const beerSumVal    = calcTotalsForList(beerItems).rowTotalSum;
  const desiSumVal    = calcTotalsForList(desiItems).rowTotalSum;
  const grandSalesSum = englishSumVal + beerSumVal + desiSumVal;

  const calculationsBody = [
    ['अंग्रेजी शराब बिक्री',       formatCurrHindi(englishSumVal)],
    ['बीयर बिक्री',                 formatCurrHindi(beerSumVal)],
    ['देशी बिक्री',                 formatCurrHindi(desiSumVal)],
    ['कुल बिक्री योग',              formatCurrHindi(grandSalesSum)],
    ['(-) कुल खर्चे',               formatCurrHindi(expenses)],
    ['शेष रकम (Net Sales)',         formatCurrHindi(grandSalesSum - expenses)],
    ['प्राप्त नकद (Submitted)',     formatCurrHindi(amountSubmitted)],
    ['बकाया उधारी (Outstanding)',   formatCurrHindi(outstanding)]
  ];
  autoTable(doc, {
    startY: currentY, margin: { left: 136 }, tableWidth: 64,
    head: [[{ content: 'बिक्री विवरणी गणना', colSpan: 2 }]],
    body: calculationsBody, theme: 'grid',
    headStyles: { fillColor: [30,41,59], textColor: [255,255,255], font: fontName, fontStyle: 'bold', fontSize: 5, cellPadding: 0.6, halign: 'center' },
    styles: { font: fontName, fontSize: 4.5, cellPadding: 0.8 },
    columnStyles: { 0:{cellWidth:44}, 1:{cellWidth:20,halign:'right',fontStyle:'bold'} },
    didParseCell: function(data:any){
      if(data.row.index===3||data.row.index===5){ data.cell.styles.fontStyle='bold'; data.cell.styles.fillColor=[241,245,249]; }
      else if(data.row.index===6){ data.cell.styles.fontStyle='bold'; data.cell.styles.textColor=[22,101,52]; }
      else if(data.row.index===7){ data.cell.styles.fontStyle='bold'; data.cell.styles.textColor=outstanding>0?[185,28,28]:[22,101,52]; }
    }
  });

  // PAGE 3: Commission
  doc.addPage();
  writePDFHeader('भाग ३: कमीशन विवरण एवं उधारी बही सारांश (Commission Agent Ledger)');
  const commRows: any[] = [];
  if (commissionTransactions && commissionTransactions.length > 0) {
    commissionTransactions.forEach((t: any) => {
      const itemsStr = Array.isArray(t.items) ? t.items.map((it: any) => {
        const parts: string[] = [];
        if (Number(it.qtyB)>0) parts.push(`${it.qtyB} बो. @₹${it.rateB}`);
        if (Number(it.qtyH)>0) parts.push(`${it.qtyH} अ. @₹${it.rateH}`);
        if (Number(it.qtyQ)>0) parts.push(`${it.qtyQ} प. @₹${it.rateQ}`);
        return `${it.name} (${parts.join(', ')})`;
      }).join('\n') : '';
      commRows.push([ t.agentName||t.agentId||'कमीशन ग्राहक', itemsStr||'नकद जमा / भुगतान प्रविष्टि', formatCurrHindi(t.totalAmount||0), formatCurrHindi(t.previousBalance||0), formatCurrHindi((t.totalAmount||0)+(t.previousBalance||0)), formatCurrHindi(t.amountPaid||0), formatCurrHindi(t.remainingBalance||0) ]);
    });
  } else {
    commRows.push([{ content: 'आज का कोई कमीशन या उधार लेनदेन दर्ज नहीं है।\n(No commission agent transactions recorded for today.)', colSpan: 7, styles: { halign: 'center', fontStyle: 'italic', textColor: [100,116,139], fontSize: 6.5, cellPadding: 8 } }]);
  }
  autoTable(doc, {
    startY: 32, margin: { left: 10, right: 10 },
    head: [['एजेंट / ग्राहक का नाम','मदिरा/उत्पाद विवरण','नया देय मूल्य','पूर्व शेष उधारी','कुल देय योग','प्राप्त नकद राशि','अंतिम शेष उधारी']],
    body: commRows, theme: 'grid',
    headStyles: { fillColor: [59,130,246], font: fontName, fontSize: 6.5, textColor: [255,255,255], halign: 'center' },
    styles: { font: fontName, fontSize: 5.5, cellPadding: 1.2, halign: 'center', valign: 'middle' },
    columnStyles: { 0:{cellWidth:32,halign:'left',fontStyle:'bold'}, 1:{cellWidth:50,halign:'left'}, 2:{cellWidth:18}, 3:{cellWidth:18}, 4:{cellWidth:18,fontStyle:'bold'}, 5:{cellWidth:18,textColor:[22,101,52],fontStyle:'bold'}, 6:{cellWidth:18,textColor:[185,28,28],fontStyle:'bold'} }
  });
  const secondFooterY = (doc as any).lastAutoTable.finalY + 12;
  if (secondFooterY < 275) {
    addHindiText(doc, 'विवरण भाग २ - कमीशन खाता एवं उधारी विवरण', 15, secondFooterY, 6.5, false, 'left', [148,163,184]);
    addHindiText(doc, '__________________________\nविक्रेता हस्ताक्षर', 50, secondFooterY+12, 7.5, false, 'center', [71,85,105]);
    addHindiText(doc, '__________________________\nपर्यवेक्षक हस्ताक्षर', 160, secondFooterY+12, 7.5, false, 'center', [71,85,105]);
  }

  // PAGE 4: DesiPrint
  doc.addPage();
  writePDFHeader('भाग ४: देशी मदिरा दैनिक बिक्री प्रपत्र (Page 4 Daily Sales Sheet)');
  const desiPrintItems = itemsList.filter(i => i.category === 'DesiPrint');
  const desiPrintRows: any[] = [];
  const dp = (label: string) => ({ content: label, styles: { fillColor: [248,250,252], textColor: [100,116,139], fontStyle: 'bold', halign: 'center' } });
  desiPrintRows.push([
    { content:'विवरण (Description)', rowSpan:2, styles:{valign:'middle',halign:'left',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'पिछला पोटा (Open)', colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'आमद (Recv)',        colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'भेजा गया (Send)',   colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'योग स्टॉक (Total)',colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'शेष पोटा (Close)', colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'बिक्री (Sales)',    colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'दर (Rate)',         colSpan:2, styles:{halign:'center',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} },
    { content:'कुल रकम',          rowSpan:2, styles:{valign:'middle',halign:'right',fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'} }
  ]);
  desiPrintRows.push([ dp('बोतल'),dp('पव्वा'), dp('बोतल'),dp('पव्वा'), dp('बोतल'),dp('पव्वा'), dp('बोतल'),dp('पव्वा'), dp('बोतल'),dp('पव्वा'), dp('बोतल'),dp('पव्वा'), dp('B'),dp('Q') ]);
  if (desiPrintItems.length > 0) {
    desiPrintItems.forEach(item => {
      const totB=(Number(item.openB)||0)+(Number(item.amadB)||0)-(Number(item.bhejanB)||0);
      const totQ=(Number(item.openQ)||0)+(Number(item.amadQ)||0)-(Number(item.bhejanQ)||0);
      const saleB=getSaleVal(item,'B'); const saleQ=getSaleVal(item,'Q');
      const rowVal=saleB*(Number(item.rateB)||0)+saleQ*(Number(item.rateQ)||0);
      desiPrintRows.push([ item.name, formatVal(item.openB),formatVal(item.openQ), formatVal(item.amadB),formatVal(item.amadQ), formatVal(item.bhejanB),formatVal(item.bhejanQ), formatVal(totB),formatVal(totQ), formatVal(item.closeB),formatVal(item.closeQ), formatVal(saleB),formatVal(saleQ), formatVal(item.rateB),formatVal(item.rateQ), rowVal>0?rowVal:'-' ]);
    });
    const dpt = calcTotalsForList(desiPrintItems);
    const dpc = (v:any) => ({ content:formatVal(v), styles:{fontStyle:'bold',textColor:[15,23,42],fillColor:[241,245,249]} });
    desiPrintRows.push([ {content:'कुल देशी योग',styles:{fontStyle:'bold',textColor:[15,23,42],fillColor:[241,245,249],halign:'left'}}, dpc(dpt.openB),dpc(dpt.openQ), dpc(dpt.amadB),dpc(dpt.amadQ), dpc(dpt.bhejanB),dpc(dpt.bhejanQ), dpc(dpt.totalB),dpc(dpt.totalQ), dpc(dpt.closeB),dpc(dpt.closeQ), dpc(dpt.saleB),dpc(dpt.saleQ), dpc('-'),dpc('-'), {content:dpt.rowTotalSum>0?dpt.rowTotalSum:'-',styles:{fontStyle:'bold',textColor:[15,23,42],fillColor:[241,245,249],halign:'right'}} ]);
  } else {
    desiPrintRows.push([{ content:'आज का कोई देशी दैनिक प्रपत्र डेटा उपलब्ध नहीं है।\n(No data entered in Page 4 Desi daily sheet today.)', colSpan:16, styles:{halign:'center',fontStyle:'italic',textColor:[100,116,139],fontSize:6.5,cellPadding:8} }]);
  }
  autoTable(doc, {
    startY: 32, margin: { left: 10, right: 10 }, body: desiPrintRows, theme: 'grid',
    styles: { font: fontName, fontSize: 4.8, cellPadding: 0.5, halign: 'center', lineWidth: 0.05, lineColor: [229,231,235] },
    columnStyles: { 0:{cellWidth:40,font:fontName,halign:'left'}, 1:{cellWidth:9.3},2:{cellWidth:9.3},3:{cellWidth:9.3},4:{cellWidth:9.3},5:{cellWidth:9.3},6:{cellWidth:9.3},7:{cellWidth:9.3},8:{cellWidth:9.3},9:{cellWidth:9.3},10:{cellWidth:9.3},11:{cellWidth:9.3},12:{cellWidth:9.3},13:{cellWidth:10.3},14:{cellWidth:10.3},15:{cellWidth:18.1,halign:'right',fontStyle:'bold',font:fontName} }
  });

  const p4Y = (doc as any).lastAutoTable.finalY + 5;
  const desiPrintSalesAmount = desiPrintItems.length > 0 ? calcTotalsForList(desiPrintItems).rowTotalSum : 0;
  const bottomSummaryRows = [
    ['देशी मदिरा बिक्री योग (Desi Print Sales)',     formatCurrHindi(desiPrintSalesAmount)],
    ['कमीशन कटौती (Commission Deduction)',           '_________________'],
    ['विविध टूट-फूट (Breakages)',                    '_________________'],
    ['व्यक्तिगत नामे (Personal Debit)',              '_________________'],
    ['अन्य नामे (Other Debits)',                     '_________________'],
    ['बारदाना / खाली बोरी बिक्री (Bag Sales)',      '_________________'],
    ['फाजिल / रोकड़ अंतर (Surplus/Shortfall)',      '_________________'],
    ['शुद्ध योग (Net Amount)',                       formatCurrHindi(desiPrintSalesAmount)]
  ];
  autoTable(doc, {
    startY: p4Y, margin: { left: 10 }, tableWidth: 110,
    head: [[{ content: 'दैनिक पत्रक सारांश (Daily Summary Sheet)', colSpan: 2 }]],
    body: bottomSummaryRows, theme: 'grid',
    headStyles: { fillColor: [30,41,59], textColor: [255,255,255], font: fontName, fontStyle: 'bold', fontSize: 6, cellPadding: 0.8, halign: 'center' },
    styles: { font: fontName, fontSize: 5.5, cellPadding: 1 },
    columnStyles: { 0:{cellWidth:75,font:fontName}, 1:{cellWidth:35,halign:'right',fontStyle:'bold'} },
    didParseCell: function(data:any){ if(data.row.index===0||data.row.index===bottomSummaryRows.length-1){ data.cell.styles.fontStyle='bold'; data.cell.styles.fillColor=[241,245,249]; } }
  });

  const p4FinalY = (doc as any).lastAutoTable.finalY + 12;
  if (p4FinalY < 275) {
    addHindiText(doc, '__________________________\nविक्रेता के हस्ताक्षर (Salesman)', 50,  p4FinalY+12, 7.5, false, 'center', [71,85,105]);
    addHindiText(doc, '__________________________\nपर्यवेक्षक के हस्ताक्षर (Owner)', 160, p4FinalY+12, 7.5, false, 'center', [71,85,105]);
  }

  doc.save(`Parcha_${shopName.replace(/\s+/g, '_')}_${date}.pdf`);
};

/**
 * 4. Export single parcha to Excel
 */
export const exportSingleParchaToExcel = (
  groupName: string,
  shopName: string,
  shopLocation: string,
  shopId: string,
  salesmanName: string,
  date: string,
  itemsList: any[],
  expenses: number,
  totalSalesAmount: number,
  amountSubmitted: number,
  outstanding: number
) => {
  const wsRows: any[] = [
    [groupName.toUpperCase()],
    [`Shop: ${shopName}`, `Location: ${shopLocation}`, `ID: ${shopId}`],
    [`Salesman: ${salesmanName}`, `Statement Date: ${formatIndianDate(date)}`],
    [`Export Date: ${formatIndianDateTime(new Date())}`],
    [],
    ['Brand Name','Category','Open B','Open H','Open Q','Amad B','Amad H','Amad Q','Bhejan B','Bhejan H','Bhejan Q','Stock Total B','Stock Total H','Stock Total Q','Close B','Close H','Close Q','Sale B','Sale H','Sale Q','Rate B','Rate H','Rate Q','Amount B (Rs.)','Amount H (Rs.)','Amount Q (Rs.)','Item Grand Total (Rs.)']
  ];
  const startDataRow = 7;
  itemsList.forEach((item, index) => {
    const r = startDataRow + index;
    wsRows.push([
      item.name, item.category,
      Number(item.openB)||0, Number(item.openH)||0, Number(item.openQ)||0,
      Number(item.amadB)||0, Number(item.amadH)||0, Number(item.amadQ)||0,
      Number(item.bhejanB)||0, Number(item.bhejanH)||0, Number(item.bhejanQ)||0,
      {f:`=C${r}+F${r}-I${r}`}, {f:`=D${r}+G${r}-J${r}`}, {f:`=E${r}+H${r}-K${r}`},
      Number(item.closeB)||0, Number(item.closeH)||0, Number(item.closeQ)||0,
      {f:`=L${r}-O${r}`}, {f:`=M${r}-P${r}`}, {f:`=N${r}-Q${r}`},
      Number(item.rateB)||0, Number(item.rateH)||0, Number(item.rateQ)||0,
      {f:`=R${r}*U${r}`}, {f:`=S${r}*V${r}`}, {f:`=T${r}*W${r}`},
      {f:`=X${r}+Y${r}+Z${r}`}
    ]);
  });
  const lastDataRow = startDataRow + itemsList.length - 1;
  wsRows.push([]);
  wsRows.push(['TOTAL SALES OF DAY','','','','','','','','','','','','','','','','','','','','','','',{f:`=SUM(X${startDataRow}:X${lastDataRow})`},{f:`=SUM(Y${startDataRow}:Y${lastDataRow})`},{f:`=SUM(Z${startDataRow}:Z${lastDataRow})`},{f:`=SUM(AA${startDataRow}:AA${lastDataRow})`}]);
  wsRows.push(['TOTAL EXPENSES (-) (खर्चा विवरण)', '', expenses]);
  wsRows.push(['NET AMOUT PAYABLE (शुद्ध योग)', '', {f:`=AA${lastDataRow+2}-C${lastDataRow+3}`}]);
  wsRows.push(['CASH RECEIVED / SUBMITTED (जमा की गई राशि)', '', amountSubmitted]);
  wsRows.push(['PENDING OUTSTANDING CREDIT (शेष उधार)', '', {f:`=C${lastDataRow+4}-C${lastDataRow+5}`}]);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsRows);
  ws['!cols'] = [{wch:22},{wch:10},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:13},{wch:13},{wch:13},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:8},{wch:13},{wch:13},{wch:13},{wch:20}];
  XLSX.utils.book_append_sheet(wb, ws, `Parcha_${date}`);
  XLSX.writeFile(wb, `Parcha_${shopName.replace(/\s+/g, '_')}_${date}.xlsx`);
};

// Eagerly pre-fetch font on module load
getDevanagariFontBase64().catch(err => console.warn('Font pre-fetch failed:', err));
