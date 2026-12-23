import type { MercadoProduct } from './mercadoData';

export type BrandRole = 'fabricante' | 'comercializadora' | 'socio' | 'proveedor';

export interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
}

export interface BrandBankAccount {
  bankName?: string;
  accountNumber: string;
  accountType: string;
  accountHolder: string;
  notes?: string;
}

export interface BrandProfile {
  id: string;
  name: string;
  legalName: string;
  role: BrandRole;
  roleLabel: string;
  tagline?: string;
  logoUrl?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  nit?: string;
  colors: BrandColors;
  bankAccount: BrandBankAccount;
}

export interface QuotationItem {
  id: string;
  productId?: string;
  /** Palabra clave opcional para enlazar foto/precio del catálogo en vivo si unitPrice es 0 */
  matchKeyword?: string;
  title: string;
  description?: string;
  image?: string;
  quantity: number;
  /** Precio unitario publicado / base */
  unitPrice: number;
  /** Descuento porcentual opcional sobre el precio unitario (0-100) */
  discountPercent?: number;
  /** Descuento fijo opcional en Quetzales (o moneda) por cada unidad */
  discountAmountPerUnit?: number;
}

export type QuotationStatus = 'borrador' | 'enviada' | 'aprobada' | 'vencida';

export interface Quotation {
  id: string;
  quoteNumber: string;
  brandId: string;
  issuedVia: string;
  clientName: string;
  clientContact?: string;
  clientNit?: string;
  clientPhone?: string;
  clientEmail?: string;
  issueDate: string; // YYYY-MM-DD
  validDays: number;
  currency: string;
  items: QuotationItem[];
  depositPercent?: number;
  deliveryTime?: string;
  paymentTerms?: string;
  notes?: string;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedQuotationItem extends QuotationItem {
  /** Precio unitario publicado / base (manual o catálogo) */
  resolvedUnitPrice: number;
  /** Descuento monetario aplicado por cada unidad */
  discountPerUnit: number;
  /** Precio unitario neto final después de descuentos */
  netUnitPrice: number;
  resolvedImage?: string;
  grossTotal: number;
  discountAmount: number;
  lineTotal: number;
  isPriceFromCatalog: boolean;
}

export interface QuotationTotals {
  totalUnits: number;
  subtotal: number;
  totalDiscount: number;
  grandTotal: number;
  pricedLinesCount: number;
  pendingLinesCount: number;
  hasPendingPrices: boolean;
  hasAnyPrice: boolean;
  hasAnyDiscount: boolean;
  depositAmount: number;
  balanceAmount: number;
}

export const QUOTATION_CACHE_VERSION = '2026-12-23-v3';
export const BRAND_CACHE_VERSION = '2026-12-23-v3';

export const BRAND_ROLE_LABELS: Record<BrandRole, string> = {
  fabricante: 'Marca Fabricante',
  comercializadora: 'Comercializadora',
  socio: 'Socio Comercial',
  proveedor: 'Proveedor Oficial',
};

export const QUOTATION_STATUS_META: Record<
  QuotationStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  borrador: { label: 'Borrador', bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
  enviada: { label: 'Enviada', bg: '#e0f2fe', text: '#0369a1', border: '#7dd3fc' },
  aprobada: { label: 'Aprobada', bg: '#ecfdf5', text: '#047857', border: '#6ee7b7' },
  vencida: { label: 'Vencida', bg: '#fef2f2', text: '#b91c1c', border: '#fca5a5' },
};

export const DEFAULT_BRAND_PROFILES: BrandProfile[] = [
  {
    id: 'lluvia-de-ideas',
    name: 'Lluvia de Ideas Editorial',
    legalName: 'LLUVIA DE IDEAS EDITORIAL, SOCIEDAD ANÓNIMA',
    role: 'fabricante',
    roleLabel: 'Editorial · Marca Fabricante',
    tagline: 'Juegos culturales, literatura y materiales didácticos hechos en Guatemala',
    whatsapp: '50246741239',
    email: 'lluviadeideaseditorial@gmail.com',
    website: 'www.volckan.com/mercado',
    colors: {
      primary: '#6d28d9',   // Morado Editorial
      secondary: '#10b981', // Verde Esmeralda
      accent: '#06b6d4',    // Cyan Vibrante
    },
    bankAccount: {
      bankName: '',
      accountNumber: '2330080355',
      accountType: 'Monetaria · Quetzales (GTQ)',
      accountHolder: 'LLUVIA DE IDEAS EDITORIAL, SOCIEDAD ANÓNIMA',
      notes: 'Por favor enviar comprobante de depósito o transferencia por WhatsApp indicando el número de cotización.',
    },
  },
  {
    id: 'tecno-volckanica',
    name: 'Tecno Volckánica',
    legalName: 'Tecno Volckánica · volckan.mercado',
    role: 'comercializadora',
    roleLabel: 'Plataforma Comercializadora',
    tagline: 'Soluciones tecnológicas, credenciales, impresiones y comercio digital',
    whatsapp: '50246741239',
    email: 'grupovolckan@gmail.com',
    website: 'www.volckan.com/mercado',
    colors: {
      primary: '#182442',   // Azul Pizarra Volckan
      secondary: '#10b981', // Verde Confianza
      accent: '#f97316',    // Naranja Eléctrico
    },
    bankAccount: {
      bankName: '',
      accountNumber: 'Coordinar con asesoría comercial',
      accountType: 'Monetaria · Quetzales (GTQ)',
      accountHolder: 'Tecno Volckánica',
    },
  },
];

export const DEFAULT_QUOTATIONS: Quotation[] = [
  {
    id: 'caja-ludica-001',
    quoteNumber: 'COT-LDI-2026-001',
    brandId: 'lluvia-de-ideas',
    issuedVia: 'volckan.mercado · Tienda en Línea',
    clientName: 'Caja Lúdica',
    clientContact: 'Atención a Compras y Programas Culturales',
    issueDate: '2026-12-23',
    validDays: 15,
    currency: 'Q',
    depositPercent: 50,
    items: [
      {
        id: 'item-loteria-leyendas',
        matchKeyword: 'loter',
        title: 'Lotería de las Leyendas',
        description: 'Juego cultural ilustrado de leyendas guatemaltecas · Edición Lluvia de Ideas Editorial',
        quantity: 50,
        unitPrice: 65,
        discountAmountPerUnit: 15,
        discountPercent: 0,
      },
      {
        id: 'item-universo-juracan',
        matchKeyword: 'jurac',
        title: 'Universo de Juracán',
        description: 'Edición especial ilustrada · Colección Lluvia de Ideas Editorial',
        quantity: 50,
        unitPrice: 0,
        discountAmountPerUnit: 0,
        discountPercent: 0,
      },
    ],
    deliveryTime: 'Coordinación de entrega en 3 a 5 días hábiles posteriores a la confirmación del pedido.',
    paymentTerms: '50% de anticipo al confirmar la cotización y 50% contra entrega (depósito o transferencia bancaria).',
    notes: 'Cotización comercial por volumen (100 unidades totales). Incluye descuento especial de Q 15.00 por unidad sobre el precio publicado de la Lotería de las Leyendas (Q 65.00 → Q 50.00 c/u). Precios expresados en Quetzales (GTQ).',
    status: 'enviada',
    createdAt: '2026-12-23T13:24:00.000Z',
    updatedAt: '2026-12-23T13:42:00.000Z',
  },
];

export function computeDiscountPerUnit(item: QuotationItem, resolvedUnitPrice?: number): number {
  const unit = Math.max(0, resolvedUnitPrice !== undefined ? resolvedUnitPrice : item.unitPrice);
  const fixedDisc = Math.max(0, item.discountAmountPerUnit || 0);
  const pctDisc = Math.min(100, Math.max(0, item.discountPercent || 0));
  const afterFixed = Math.max(0, unit - fixedDisc);
  const pctAmount = afterFixed * (pctDisc / 100);
  return Math.min(unit, fixedDisc + pctAmount);
}

export function computeQuotationLineTotal(item: QuotationItem, resolvedUnitPrice?: number): number {
  const unit = Math.max(0, resolvedUnitPrice !== undefined ? resolvedUnitPrice : item.unitPrice);
  const discPerUnit = computeDiscountPerUnit(item, unit);
  const netUnit = Math.max(0, unit - discPerUnit);
  return Math.max(0, item.quantity) * netUnit;
}

export function resolveQuotationItemsAndTotals(
  quotation: Quotation,
  products: MercadoProduct[] = []
): { items: ResolvedQuotationItem[]; totals: QuotationTotals } {
  const items: ResolvedQuotationItem[] = quotation.items.map((item) => {
    let matchedProduct = item.productId
      ? products.find((p) => p.id === item.productId)
      : undefined;

    if (!matchedProduct && item.matchKeyword) {
      const kw = item.matchKeyword.toLowerCase();
      matchedProduct = products.find(
        (p) =>
          p.title.toLowerCase().includes(kw) ||
          (p.description && p.description.toLowerCase().includes(kw))
      );
    }

    const isPriceFromCatalog = item.unitPrice <= 0 && Boolean(matchedProduct && matchedProduct.price > 0);
    const resolvedUnitPrice = item.unitPrice > 0 ? item.unitPrice : matchedProduct?.price || 0;
    const discountPerUnit = resolvedUnitPrice > 0 ? computeDiscountPerUnit(item, resolvedUnitPrice) : 0;
    const netUnitPrice = Math.max(0, resolvedUnitPrice - discountPerUnit);
    const resolvedImage = item.image || matchedProduct?.image;
    const qty = Math.max(0, item.quantity);
    const grossTotal = qty * Math.max(0, resolvedUnitPrice);
    const lineTotal = qty * netUnitPrice;
    const discountAmount = Math.max(0, grossTotal - lineTotal);

    return {
      ...item,
      resolvedUnitPrice,
      discountPerUnit,
      netUnitPrice,
      resolvedImage,
      grossTotal,
      discountAmount,
      lineTotal,
      isPriceFromCatalog,
    };
  });

  const totalUnits = items.reduce((acc, it) => acc + Math.max(0, it.quantity), 0);
  const subtotal = items.reduce((acc, it) => acc + it.grossTotal, 0);
  const totalDiscount = items.reduce((acc, it) => acc + it.discountAmount, 0);
  const grandTotal = items.reduce((acc, it) => acc + it.lineTotal, 0);
  const pricedLinesCount = items.filter((it) => it.resolvedUnitPrice > 0).length;
  const pendingLinesCount = items.length - pricedLinesCount;
  const hasPendingPrices = pendingLinesCount > 0;
  const hasAnyPrice = pricedLinesCount > 0;
  const hasAnyDiscount = items.some((it) => it.discountPerUnit > 0);

  const pct = Math.min(100, Math.max(0, quotation.depositPercent || 0));
  const depositAmount = pct > 0 ? grandTotal * (pct / 100) : 0;
  const balanceAmount = Math.max(0, grandTotal - depositAmount);

  return {
    items,
    totals: {
      totalUnits,
      subtotal,
      totalDiscount,
      grandTotal,
      pricedLinesCount,
      pendingLinesCount,
      hasPendingPrices,
      hasAnyPrice,
      hasAnyDiscount,
      depositAmount,
      balanceAmount,
    },
  };
}

export function formatDateEs(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('es-GT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function addDaysIso(isoDate: string, days: number): string {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return isoDate;
  }
}

export function formatMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Convierte un monto en Quetzales a texto formal en español (ej. "DOS MIL QUINIENTOS QUETZALES EXACTOS")
export function amountToSpanishWords(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const integer = Math.floor(safe);
  const cents = Math.round((safe - integer) * 100);

  const units = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const teens = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const tens = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const hundreds = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  function convertUnder1000(n: number): string {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    let out = hundreds[h];
    if (rem === 0) return out;
    if (out) out += ' ';
    if (rem < 10) return out + units[rem];
    if (rem < 20) return out + teens[rem - 10];
    if (rem === 20) return out + 'VEINTE';
    if (rem < 30) {
      const u = rem % 10;
      const map: Record<number, string> = { 2: 'VEINTIDÓS', 3: 'VEINTITRÉS', 6: 'VEINTISÉIS' };
      return out + (map[u] || `VEINTI${units[u]}`);
    }
    const t = Math.floor(rem / 10);
    const u = rem % 10;
    return out + tens[t] + (u > 0 ? ` Y ${units[u]}` : '');
  }

  function convert(n: number): string {
    if (n === 0) return 'CERO';
    const millions = Math.floor(n / 1_000_000);
    const thousands = Math.floor((n % 1_000_000) / 1000);
    const rest = n % 1000;
    const parts: string[] = [];
    if (millions === 1) parts.push('UN MILLÓN');
    else if (millions > 1) parts.push(`${convertUnder1000(millions)} MILLONES`);
    if (thousands === 1) parts.push('MIL');
    else if (thousands > 1) parts.push(`${convertUnder1000(thousands)} MIL`);
    if (rest > 0) parts.push(convertUnder1000(rest));
    return parts.join(' ');
  }

  const currencyName = integer === 1 ? 'QUETZAL' : 'QUETZALES';
  if (cents === 0) {
    return `${convert(integer)} ${currencyName} EXACTOS`;
  }
  return `${convert(integer)} ${currencyName} CON ${String(cents).padStart(2, '0')}/100`;
}
