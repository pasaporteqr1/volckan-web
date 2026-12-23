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
  unitPrice: number;
  discountPercent?: number;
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
  deliveryTime?: string;
  paymentTerms?: string;
  notes?: string;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
}

export const BRAND_ROLE_LABELS: Record<BrandRole, string> = {
  fabricante: 'Marca Fabricante',
  comercializadora: 'Comercializadora',
  socio: 'Socio Comercial',
  proveedor: 'Proveedor Oficial',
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
      bankName: 'Banco Industrial / Cuenta Empresarial',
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
      bankName: 'Cuenta Comercial Volckan',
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
    items: [
      {
        id: 'item-loteria-leyendas',
        matchKeyword: 'loter',
        title: 'Lotería de las Leyendas',
        description: 'Juego cultural ilustrado de leyendas guatemaltecas · Edición Lluvia de Ideas Editorial',
        quantity: 50,
        unitPrice: 0,
        discountPercent: 0,
      },
      {
        id: 'item-universo-juracan',
        matchKeyword: 'jurac',
        title: 'Universo de Juracán',
        description: 'Edición especial ilustrada · Colección Lluvia de Ideas Editorial',
        quantity: 50,
        unitPrice: 0,
        discountPercent: 0,
      },
    ],
    deliveryTime: 'Coordinación de entrega en 3 a 5 días hábiles posteriores a la confirmación del pedido.',
    paymentTerms: '50% de anticipo al confirmar la cotización y 50% contra entrega (depósito o transferencia bancaria).',
    notes: 'Cotización comercial por volumen (100 unidades totales). Emitida por Lluvia de Ideas Editorial a través de volckan.mercado. Precios expresados en Quetzales (GTQ).',
    status: 'enviada',
    createdAt: '2026-12-23T13:24:00.000Z',
    updatedAt: '2026-12-23T13:24:00.000Z',
  },
];

export function computeQuotationLineTotal(item: QuotationItem, resolvedUnitPrice?: number): number {
  const unit = resolvedUnitPrice !== undefined ? resolvedUnitPrice : item.unitPrice;
  const gross = Math.max(0, item.quantity) * Math.max(0, unit);
  const disc = Math.min(100, Math.max(0, item.discountPercent || 0));
  return gross * (1 - disc / 100);
}
