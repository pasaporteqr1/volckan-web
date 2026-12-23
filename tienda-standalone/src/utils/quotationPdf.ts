import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  QUOTATION_STATUS_META,
  addDaysIso,
  amountToSpanishWords,
  formatDateEs,
  formatMoney,
  type BrandProfile,
  type Quotation,
  type QuotationTotals,
  type ResolvedQuotationItem,
} from '../data/quotationData';

function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  return fallback;
}

function mixWithWhite(rgb: [number, number, number], whiteRatio: number): [number, number, number] {
  const r = Math.round(rgb[0] + (255 - rgb[0]) * whiteRatio);
  const g = Math.round(rgb[1] + (255 - rgb[1]) * whiteRatio);
  const b = Math.round(rgb[2] + (255 - rgb[2]) * whiteRatio);
  return [r, g, b];
}

// Limpia caracteres fuera de Latin-1 (emojis, etc.) para que Helvetica en jsPDF nunca muestre símbolos corruptos
function safePdfText(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '·')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function tryLoadImageAsDataUrl(url?: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 2500) : null;
  try {
    const res = await fetch(url, {
      mode: 'cors',
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function triggerPdfDownload(pdf: jsPDF, fileName: string): void {
  try {
    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    pdf.save(fileName);
  }
}

export interface GenerateQuotationPdfParams {
  quotation: Quotation;
  brand: BrandProfile;
  items: ResolvedQuotationItem[];
  totals: QuotationTotals;
  shareUrl: string;
}

export async function generateQuotationPdf({
  quotation,
  brand,
  items,
  totals,
  shareUrl,
}: GenerateQuotationPdfParams): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter', // 215.9 x 279.4 mm
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const footerH = 14;

  const primary = hexToRgb(brand.colors.primary, [109, 40, 217]);
  const secondary = hexToRgb(brand.colors.secondary, [16, 185, 129]);
  const accent = hexToRgb(brand.colors.accent, [6, 182, 212]);
  const dark: [number, number, number] = [15, 23, 42];
  const slate: [number, number, number] = [71, 85, 105];
  const muted: [number, number, number] = [100, 116, 139];
  const border: [number, number, number] = [226, 232, 240];
  const softBg: [number, number, number] = [248, 250, 252];

  const primarySoft = mixWithWhite(primary, 0.93);
  const primaryBorder = mixWithWhite(primary, 0.65);
  const secondarySoft = mixWithWhite(secondary, 0.92);
  const secondaryBorder = mixWithWhite(secondary, 0.58);
  const accentSoft = mixWithWhite(accent, 0.88);

  // Cargar QR y logo opcional en paralelo
  const [qrDataUrl, logoDataUrl] = await Promise.all([
    QRCode.toDataURL(shareUrl, {
      margin: 1,
      width: 180,
      color: { dark: '#0f172a', light: '#ffffff' },
    }).catch(() => null),
    tryLoadImageAsDataUrl(brand.logoUrl),
  ]);

  const drawTricolorBar = (y: number, h: number) => {
    pdf.setFillColor(...primary);
    pdf.rect(0, y, pageW * 0.52, h, 'F');
    pdf.setFillColor(...accent);
    pdf.rect(pageW * 0.52, y, pageW * 0.24, h, 'F');
    pdf.setFillColor(...secondary);
    pdf.rect(pageW * 0.76, y, pageW * 0.24, h, 'F');
  };

  // --- ENCABEZADO HERO ---
  const heroH = 44;
  drawTricolorBar(0, 3.2);

  // Fondo gradiente simulado por franjas sutiles (vectorial puro, cero peso)
  const bands = 28;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const r = Math.round(primary[0] + (accent[0] - primary[0]) * t * 0.72);
    const g = Math.round(primary[1] + (accent[1] - primary[1]) * t * 0.72);
    const b = Math.round(primary[2] + (accent[2] - primary[2]) * t * 0.72);
    pdf.setFillColor(r, g, b);
    pdf.rect(0, 3.2 + (i * heroH) / bands, pageW, heroH / bands + 0.4, 'F');
  }

  // Pills superiores
  pdf.setFillColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.8);
  const roleText = safePdfText(brand.roleLabel).toUpperCase();
  const roleW = Math.min(72, pdf.getTextWidth(roleText) + 7);
  pdf.roundedRect(marginX, 9.5, roleW, 5.2, 2.6, 2.6, 'F');
  pdf.setTextColor(...primary);
  pdf.text(roleText, marginX + 3.5, 13.1);

  const viaText = safePdfText(`Emitida vía ${quotation.issuedVia}`);
  const viaX = marginX + roleW + 2.5;
  const viaW = Math.min(80, pdf.getTextWidth(viaText) + 6);
  pdf.setFillColor(15, 23, 42);
  pdf.roundedRect(viaX, 9.5, viaW, 5.2, 2.6, 2.6, 'F');
  pdf.setTextColor(224, 242, 254);
  pdf.setFont('helvetica', 'normal');
  pdf.text(viaText, viaX + 3, 13.1);

  // Monograma o Logo
  const logoSize = 18;
  const logoY = 18;
  if (logoDataUrl) {
    try {
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(marginX, logoY, logoSize, logoSize, 3, 3, 'F');
      const imgType = logoDataUrl.includes('image/jpeg') || logoDataUrl.includes('image/jpg') ? 'JPEG' : 'PNG';
      pdf.addImage(logoDataUrl, imgType, marginX + 1.5, logoY + 1.5, logoSize - 3, logoSize - 3, undefined, 'FAST');
    } catch {
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(marginX, logoY, logoSize, logoSize, 3, 3, 'F');
      pdf.setTextColor(...primary);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text(safePdfText(brand.name.slice(0, 2).toUpperCase()), marginX + logoSize / 2, logoY + 11.2, { align: 'center' });
    }
  } else {
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(marginX, logoY, logoSize, logoSize, 3.2, 3.2, 'F');
    pdf.setTextColor(...primary);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    pdf.text(safePdfText(brand.name.slice(0, 2).toUpperCase()), marginX + logoSize / 2, logoY + 11.2, { align: 'center' });
  }

  // Nombre de la Marca
  const textX = marginX + logoSize + 4.5;
  const maxBrandW = 104;
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16.5);
  pdf.text(safePdfText(brand.name), textX, 23.5, { maxWidth: maxBrandW });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.4);
  pdf.setTextColor(241, 245, 249);
  pdf.text(safePdfText(brand.legalName), textX, 29, { maxWidth: maxBrandW });

  if (brand.tagline) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.setTextColor(226, 232, 240);
    const tagLines = pdf.splitTextToSize(safePdfText(brand.tagline), maxBrandW);
    pdf.text(tagLines.slice(0, 2), textX, 34);
  }

  // Tarjeta Derecha de Metadatos de Cotización
  const metaW = 64;
  const metaX = pageW - marginX - metaW;
  const metaY = 9;
  const metaH = 32;
  pdf.setFillColor(15, 23, 42);
  pdf.roundedRect(metaX, metaY, metaW, metaH, 3.5, 3.5, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.5);
  pdf.setTextColor(186, 230, 253);
  pdf.text('COTIZACION COMERCIAL', metaX + 4.5, metaY + 6.2);

  // Badge de Estado
  const statusMeta = QUOTATION_STATUS_META[quotation.status] || QUOTATION_STATUS_META.enviada;
  const stText = statusMeta.label.toUpperCase();
  const stBg = hexToRgb(statusMeta.bg, [224, 242, 254]);
  const stFg = hexToRgb(statusMeta.text, [3, 105, 161]);
  pdf.setFontSize(5.8);
  const stW = pdf.getTextWidth(stText) + 5;
  pdf.setFillColor(...stBg);
  pdf.roundedRect(metaX + metaW - stW - 4, metaY + 3, stW, 4.4, 2.2, 2.2, 'F');
  pdf.setTextColor(...stFg);
  pdf.text(stText, metaX + metaW - stW / 2 - 4, metaY + 6, { align: 'center' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text(safePdfText(quotation.quoteNumber), metaX + 4.5, metaY + 13.5);

  pdf.setDrawColor(51, 65, 85);
  pdf.setLineWidth(0.3);
  pdf.line(metaX + 4.5, metaY + 16.5, metaX + metaW - 4.5, metaY + 16.5);

  const validUntilIso = addDaysIso(quotation.issueDate, quotation.validDays || 15);
  pdf.setFontSize(7);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(148, 163, 184);
  pdf.text('Emision:', metaX + 4.5, metaY + 21.8);
  pdf.text('Vigencia:', metaX + 4.5, metaY + 27);

  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(248, 250, 252);
  pdf.text(safePdfText(formatDateEs(quotation.issueDate)), metaX + metaW - 4.5, metaY + 21.8, { align: 'right' });
  pdf.text(safePdfText(formatDateEs(validUntilIso)), metaX + metaW - 4.5, metaY + 27, { align: 'right' });

  let y = 3.2 + heroH + 7;

  // --- BLOQUE CLIENTE + RESUMEN COMERCIAL ---
  const clientW = contentW * 0.57 - 2;
  const summaryW = contentW * 0.43 - 2;
  const summaryX = marginX + clientW + 4;
  const infoH = 26;

  // Tarjeta Cliente
  pdf.setFillColor(...softBg);
  pdf.setDrawColor(...border);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(marginX, y, clientW, infoH, 2.8, 2.8, 'FD');
  pdf.setFillColor(...primary);
  pdf.rect(marginX, y + 1.5, 1.8, infoH - 3, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.5);
  pdf.setTextColor(...muted);
  pdf.text('COTIZADO PARA', marginX + 5.5, y + 5.8);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12.5);
  pdf.setTextColor(...dark);
  pdf.text(safePdfText(quotation.clientName), marginX + 5.5, y + 12.2, { maxWidth: clientW - 9 });

  if (quotation.clientContact) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(...slate);
    pdf.text(safePdfText(quotation.clientContact), marginX + 5.5, y + 17.2, { maxWidth: clientW - 9 });
  }

  const clientMetaParts: string[] = [];
  if (quotation.clientNit) clientMetaParts.push(`NIT: ${quotation.clientNit}`);
  if (quotation.clientPhone) clientMetaParts.push(`Tel: ${quotation.clientPhone}`);
  if (quotation.clientEmail) clientMetaParts.push(quotation.clientEmail);
  if (clientMetaParts.length > 0) {
    pdf.setFontSize(6.8);
    pdf.setTextColor(...muted);
    pdf.text(safePdfText(clientMetaParts.join('  ·  ')), marginX + 5.5, y + 22, { maxWidth: clientW - 9 });
  }

  // Tarjeta Resumen Comercial
  pdf.setFillColor(...softBg);
  pdf.setDrawColor(...border);
  pdf.roundedRect(summaryX, y, summaryW, infoH, 2.8, 2.8, 'FD');
  pdf.setFillColor(...secondary);
  pdf.rect(summaryX, y + 1.5, 1.8, infoH - 3, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.5);
  pdf.setTextColor(...muted);
  pdf.text('RESUMEN COMERCIAL', summaryX + 5.5, y + 5.8);

  const statGap = 2.5;
  const statBoxW = (summaryW - 9 - statGap * 2) / 3;
  const statY = y + 8.5;
  const statH = 14.5;
  const stats = [
    { val: String(totals.totalUnits), lbl: 'Unidades' },
    { val: String(items.length), lbl: items.length === 1 ? 'Linea' : 'Lineas' },
    { val: `${quotation.validDays} dias`, lbl: 'Validez' },
  ];
  stats.forEach((st, idx) => {
    const sx = summaryX + 5 + idx * (statBoxW + statGap);
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...border);
    pdf.roundedRect(sx, statY, statBoxW, statH, 2, 2, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...primary);
    pdf.text(st.val, sx + statBoxW / 2, statY + 7.2, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.2);
    pdf.setTextColor(...muted);
    pdf.text(st.lbl, sx + statBoxW / 2, statY + 11.6, { align: 'center' });
  });

  y += infoH + 7;

  // --- TABLA DE PRODUCTOS ---
  const showDiscountCol = items.some((it) => it.discountPerUnit > 0);
  const colIdxW = 9;
  const colQtyW = 14;
  const colUnitW = 24;
  const colDiscW = showDiscountCol ? 22 : 0;
  const colNetW = showDiscountCol ? 24 : 0;
  const colSubW = 28;
  const colDescW = contentW - colIdxW - colQtyW - colUnitW - colDiscW - colNetW - colSubW;

  const drawTableHeader = (topY: number) => {
    pdf.setFillColor(...dark);
    pdf.roundedRect(marginX, topY, contentW, 8.5, 2, 2, 'F');
    pdf.setFillColor(...dark);
    pdf.rect(marginX, topY + 5, contentW, 3.5, 'F'); // Esquinas inferiores rectas

    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.6);

    let cx = marginX;
    pdf.text('#', cx + colIdxW / 2, topY + 5.6, { align: 'center' });
    cx += colIdxW;
    pdf.text('PRODUCTO / DESCRIPCION', cx + 2, topY + 5.6);
    cx += colDescW;
    pdf.text('CANT.', cx + colQtyW / 2, topY + 5.6, { align: 'center' });
    cx += colQtyW;
    pdf.text(showDiscountCol ? 'P. PUBLIC.' : 'PRECIO UNIT.', cx + colUnitW - 2, topY + 5.6, { align: 'right' });
    cx += colUnitW;
    if (showDiscountCol) {
      pdf.text('DESC. C/U', cx + colDiscW / 2, topY + 5.6, { align: 'center' });
      cx += colDiscW;
      pdf.text('P. FINAL', cx + colNetW - 2, topY + 5.6, { align: 'right' });
      cx += colNetW;
    }
    pdf.text('SUBTOTAL', cx + colSubW - 3, topY + 5.6, { align: 'right' });
    return topY + 8.5;
  };

  y = drawTableHeader(y);

  items.forEach((item, idx) => {
    const titleLines = pdf.splitTextToSize(safePdfText(item.title), colDescW - 5);
    const descLines = item.description
      ? pdf.splitTextToSize(safePdfText(item.description), colDescW - 5)
      : [];

    const rowH = Math.max(13, 6 + titleLines.length * 4.2 + descLines.length * 3.3);

    // Salto de página automático si no cabe la fila
    if (y + rowH > pageH - footerH - 22) {
      pdf.addPage();
      drawTricolorBar(0, 2.5);
      y = 10;
      y = drawTableHeader(y);
    }

    // Fondo alterno zebra
    pdf.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
    pdf.rect(marginX, y, contentW, rowH, 'F');
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y + rowH, marginX + contentW, y + rowH);
    pdf.line(marginX, y, marginX, y + rowH);
    pdf.line(marginX + contentW, y, marginX + contentW, y + rowH);

    let cx = marginX;
    // Índice
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(...muted);
    pdf.text(String(idx + 1), cx + colIdxW / 2, y + rowH / 2 + 1.2, { align: 'center' });
    cx += colIdxW;

    // Título + descripción
    let textY = y + 5.4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...dark);
    pdf.text(titleLines, cx + 2, textY);
    textY += titleLines.length * 4.0;
    if (descLines.length > 0) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.9);
      pdf.setTextColor(...muted);
      pdf.text(descLines, cx + 2, textY);
    }
    cx += colDescW;

    // Cantidad pill
    const qtyMidY = y + rowH / 2;
    pdf.setFillColor(...accentSoft);
    pdf.setDrawColor(...accent);
    pdf.setLineWidth(0.2);
    pdf.roundedRect(cx + 2.5, qtyMidY - 3, colQtyW - 5, 6, 3, 3, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.2);
    pdf.setTextColor(...dark);
    pdf.text(String(item.quantity), cx + colQtyW / 2, qtyMidY + 1.2, { align: 'center' });
    cx += colQtyW;

    // Precio Publicado
    if (item.resolvedUnitPrice > 0) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...(item.discountPerUnit > 0 ? muted : slate));
      const pubText = safePdfText(formatMoney(quotation.currency, item.resolvedUnitPrice));
      pdf.text(pubText, cx + colUnitW - 2, qtyMidY + 1.2, { align: 'right' });
      if (item.discountPerUnit > 0) {
        const pubW = pdf.getTextWidth(pubText);
        pdf.setDrawColor(...muted);
        pdf.setLineWidth(0.25);
        pdf.line(cx + colUnitW - 2 - pubW, qtyMidY + 0.1, cx + colUnitW - 2, qtyMidY + 0.1);
      }
    } else {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7.2);
      pdf.setTextColor(...muted);
      pdf.text('Por definir', cx + colUnitW - 2, qtyMidY + 1.2, { align: 'right' });
    }
    cx += colUnitW;

    // Descuento c/u + Precio Final Neto
    if (showDiscountCol) {
      if (item.discountPerUnit > 0) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.3);
        pdf.setTextColor(...secondary);
        const discLabel = `-${formatMoney(quotation.currency, item.discountPerUnit)}`;
        pdf.text(safePdfText(discLabel), cx + colDiscW / 2, qtyMidY + 1.2, { align: 'center' });
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.6);
        pdf.setTextColor(...muted);
        pdf.text('-', cx + colDiscW / 2, qtyMidY + 1.2, { align: 'center' });
      }
      cx += colDiscW;

      if (item.resolvedUnitPrice > 0) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.1);
        pdf.setTextColor(...primary);
        pdf.text(safePdfText(formatMoney(quotation.currency, item.netUnitPrice)), cx + colNetW - 2, qtyMidY + 1.2, { align: 'right' });
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.6);
        pdf.setTextColor(...muted);
        pdf.text('-', cx + colNetW - 2, qtyMidY + 1.2, { align: 'right' });
      }
      cx += colNetW;
    }

    // Subtotal
    if (item.resolvedUnitPrice > 0) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...dark);
      pdf.text(safePdfText(formatMoney(quotation.currency, item.lineTotal)), cx + colSubW - 3, qtyMidY + 1.2, { align: 'right' });
    } else {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...muted);
      pdf.text('-', cx + colSubW - 3, qtyMidY + 1.2, { align: 'right' });
    }

    y += rowH;
  });

  y += 7;

  // Verificar si el bloque inferior (Banco + Totales + Términos + Firmas) cabe en la página actual
  const bottomBlockEstH = 104;
  if (y + bottomBlockEstH > pageH - footerH) {
    pdf.addPage();
    drawTricolorBar(0, 2.5);
    y = 12;
  }

  // --- BLOQUE INFERIOR: DATOS BANCARIOS + TOTALES ---
  const bankW = contentW * 0.56 - 2;
  const totalsW = contentW * 0.44 - 2;
  const totalsX = marginX + bankW + 4;
  const hasDeposit = Boolean(quotation.depositPercent && quotation.depositPercent > 0 && totals.hasAnyPrice);
  const blockH = hasDeposit ? 56 : 48;

  // Tarjeta Bancaria
  pdf.setFillColor(...secondarySoft);
  pdf.setDrawColor(...secondaryBorder);
  pdf.setLineWidth(0.45);
  pdf.roundedRect(marginX, y, bankW, blockH, 3, 3, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.2);
  pdf.setTextColor(...dark);
  pdf.text('Datos para pagos y depositos', marginX + 5, y + 6.8);

  if (brand.bankAccount.bankName) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(...slate);
    pdf.text(safePdfText(brand.bankAccount.bankName), marginX + 5, y + 10.6);
  }

  let by = brand.bankAccount.bankName ? y + 13 : y + 10.5;
  // Número de cuenta destacado
  pdf.setFillColor(...primarySoft);
  pdf.setDrawColor(...primaryBorder);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(marginX + 4.5, by, bankW - 9, 11.5, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6);
  pdf.setTextColor(...muted);
  pdf.text('NUMERO DE CUENTA', marginX + 7, by + 3.8);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...primary);
  pdf.text(safePdfText(brand.bankAccount.accountNumber), marginX + 7, by + 9.2);
  by += 13.5;

  // Tipo de cuenta
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(...border);
  pdf.roundedRect(marginX + 4.5, by, bankW - 9, 9.2, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(5.8);
  pdf.setTextColor(...muted);
  pdf.text('TIPO DE CUENTA', marginX + 7, by + 3.4);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...dark);
  pdf.text(safePdfText(brand.bankAccount.accountType), marginX + 7, by + 7.4);
  by += 10.8;

  // Titular
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(...border);
  pdf.roundedRect(marginX + 4.5, by, bankW - 9, 10.2, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(5.8);
  pdf.setTextColor(...muted);
  pdf.text('A NOMBRE DE', marginX + 7, by + 3.4);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.4);
  pdf.setTextColor(...dark);
  const holderLines = pdf.splitTextToSize(safePdfText(brand.bankAccount.accountHolder), bankW - 14);
  pdf.text(holderLines.slice(0, 2), marginX + 7, by + 7.3);

  // Tarjeta Totales
  pdf.setFillColor(...softBg);
  pdf.setDrawColor(...border);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(totalsX, y, totalsW, blockH, 3, 3, 'FD');

  let ty = y + 7;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...slate);
  const subLabel = totals.hasPendingPrices
    ? `Subtotal (${totals.pricedLinesCount}/${items.length} con precio)`
    : `Subtotal (${totals.totalUnits} uds.)`;
  pdf.text(subLabel, totalsX + 5, ty);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(...dark);
  pdf.text(
    totals.hasAnyPrice ? safePdfText(formatMoney(quotation.currency, totals.subtotal)) : 'Por definir',
    totalsX + totalsW - 5,
    ty,
    { align: 'right' }
  );

  if (totals.totalDiscount > 0) {
    ty += 6.2;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...slate);
    pdf.text('Descuento por volumen', totalsX + 5, ty);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...secondary);
    pdf.text(`- ${safePdfText(formatMoney(quotation.currency, totals.totalDiscount))}`, totalsX + totalsW - 5, ty, { align: 'right' });
  }

  if (hasDeposit) {
    ty += 6.2;
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.2);
    pdf.line(totalsX + 5, ty - 3.6, totalsX + totalsW - 5, ty - 3.6);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.3);
    pdf.setTextColor(...slate);
    pdf.text(`Anticipo sugerido (${quotation.depositPercent}%)`, totalsX + 5, ty);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...primary);
    pdf.text(safePdfText(formatMoney(quotation.currency, totals.depositAmount)), totalsX + totalsW - 5, ty, { align: 'right' });

    ty += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...slate);
    pdf.text('Saldo contra entrega', totalsX + 5, ty);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...dark);
    pdf.text(safePdfText(formatMoney(quotation.currency, totals.balanceAmount)), totalsX + totalsW - 5, ty, { align: 'right' });
  }

  // Caja Gran Total
  const grandBoxH = totals.hasPendingPrices ? 17 : 18;
  const grandBoxY = y + blockH - grandBoxH - 4;
  pdf.setFillColor(...primary);
  pdf.roundedRect(totalsX + 4, grandBoxY, totalsW - 8, grandBoxH, 2.6, 2.6, 'F');
  pdf.setFillColor(...accent);
  pdf.rect(totalsX + 4, grandBoxY + grandBoxH - 1.8, totalsW - 8, 1.8, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.4);
  pdf.setTextColor(224, 242, 254);
  pdf.text(
    totals.hasPendingPrices ? 'TOTAL PARCIAL CONFIRMADO' : 'TOTAL A INVERTIR',
    totalsX + 7.5,
    grandBoxY + 5.8
  );
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.2);
  pdf.setTextColor(203, 213, 225);
  pdf.text(
    totals.hasPendingPrices ? `${totals.pendingLinesCount} linea(s) por cotizar` : 'Quetzales (GTQ)',
    totalsX + 7.5,
    grandBoxY + 10.2
  );

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    totals.hasAnyPrice ? safePdfText(formatMoney(quotation.currency, totals.grandTotal)) : 'Por confirmar',
    totalsX + totalsW - 7.5,
    grandBoxY + 11.4,
    { align: 'right' }
  );

  y += blockH + 4.5;

  // Monto en letras (solo cuando todas las líneas tienen precio confirmado)
  if (!totals.hasPendingPrices && totals.hasAnyPrice) {
    pdf.setFillColor(...primarySoft);
    pdf.setDrawColor(...primaryBorder);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(marginX, y, contentW, 7.5, 2, 2, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.8);
    pdf.setTextColor(...primary);
    pdf.text(`SON: ${safePdfText(amountToSpanishWords(totals.grandTotal))}`, marginX + 4, y + 4.9);
    y += 10.5;
  } else {
    y += 2;
  }

  // --- CONDICIONES COMERCIALES + QR ---
  const hasTerms = Boolean(quotation.deliveryTime || quotation.paymentTerms || quotation.notes || brand.bankAccount.notes);
  if (hasTerms) {
    const termsTextW = qrDataUrl ? contentW - 34 : contentW - 10;
    const termEntries: Array<{ label: string; text: string }> = [];
    if (quotation.deliveryTime) termEntries.push({ label: 'Tiempo de entrega: ', text: safePdfText(quotation.deliveryTime) });
    if (quotation.paymentTerms) termEntries.push({ label: 'Condiciones de pago: ', text: safePdfText(quotation.paymentTerms) });
    if (quotation.notes) termEntries.push({ label: 'Observaciones: ', text: safePdfText(quotation.notes) });
    if (brand.bankAccount.notes) termEntries.push({ label: 'Depositos: ', text: safePdfText(brand.bankAccount.notes) });

    let calcH = 6;
    const wrappedEntries = termEntries.map((entry) => {
      const lines = pdf.splitTextToSize(`${entry.label}${entry.text}`, termsTextW);
      calcH += lines.length * 3.6 + 1.5;
      return { entry, lines };
    });
    const termsH = Math.max(qrDataUrl ? 28 : 16, calcH);

    pdf.setFillColor(...softBg);
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(marginX, y, contentW, termsH, 2.5, 2.5, 'FD');

    let cy = y + 5.6;
    wrappedEntries.forEach(({ lines }) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.9);
      pdf.setTextColor(...slate);
      pdf.text(lines, marginX + 4.5, cy);
      cy += lines.length * 3.6 + 1.5;
    });

    if (qrDataUrl) {
      const qrSize = 20;
      const qrX = marginX + contentW - qrSize - 4;
      const qrY = y + (termsH - qrSize) / 2 - 1.5;
      pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(5.4);
      pdf.setTextColor(...muted);
      pdf.text('VER EN LINEA', qrX + qrSize / 2, qrY + qrSize + 2.8, { align: 'center' });
      pdf.link(qrX, qrY, qrSize, qrSize + 4, { url: shareUrl });
    }

    y += termsH + 8;
  }

  // --- BLOQUE DE FIRMAS ---
  const sigY = Math.min(pageH - footerH - 18, Math.max(y + 6, pageH - footerH - 22));
  const sigW = (contentW - 24) / 2;

  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.35);
  pdf.line(marginX + 4, sigY, marginX + 4 + sigW, sigY);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  pdf.setTextColor(...dark);
  pdf.text(safePdfText(brand.name), marginX + 4 + sigW / 2, sigY + 4, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.3);
  pdf.setTextColor(...muted);
  pdf.text('Emitido por · ' + safePdfText(brand.roleLabel), marginX + 4 + sigW / 2, sigY + 7.4, { align: 'center' });

  const sig2X = pageW - marginX - 4 - sigW;
  pdf.line(sig2X, sigY, sig2X + sigW, sigY);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  pdf.setTextColor(...dark);
  pdf.text(safePdfText(quotation.clientName), sig2X + sigW / 2, sigY + 4, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.3);
  pdf.setTextColor(...muted);
  pdf.text('Aceptacion · Firma y sello', sig2X + sigW / 2, sigY + 7.4, { align: 'center' });

  // --- PIE DE PÁGINA EN TODAS LAS PÁGINAS ---
  const pageCount = pdf.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    pdf.setPage(p);
    const fy = pageH - footerH;
    pdf.setFillColor(...dark);
    pdf.rect(0, fy, pageW, footerH, 'F');
    pdf.setFillColor(...accent);
    pdf.rect(0, fy, pageW, 0.8, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.8);
    pdf.setTextColor(255, 255, 255);
    const leftFooter = safePdfText(
      `${brand.legalName}${brand.email ? `  ·  ${brand.email}` : ''}${brand.whatsapp ? `  ·  WhatsApp +${brand.whatsapp}` : ''}`
    );
    pdf.text(leftFooter, marginX, fy + 6.4, { maxWidth: contentW - 55 });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.2);
    pdf.setTextColor(203, 213, 225);
    pdf.text('Cotizador Oficial · volckan.mercado (www.volckan.com/mercado)', marginX, fy + 10.6);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(...accent);
    pdf.text(`Pagina ${p} de ${pageCount}`, pageW - marginX, fy + 8.4, { align: 'right' });
  }

  const safeClient = quotation.clientName.replace(/[^a-zA-Z0-9_-]+/g, '-');
  triggerPdfDownload(pdf, `Cotizacion-${quotation.quoteNumber}-${safeClient}.pdf`);
}
