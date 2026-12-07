export interface MercadoProduct {
  id: string;
  title: string;
  category: string;
  categoryLabel: string;
  subcategory?: string;
  price: number;
  originalPrice?: number;
  currency: string;
  rating: number;
  reviewsCount: number;
  soldCount?: number;
  deliveryTime?: string;
  description: string;
  longDescription: string;
  badge?: string;
  icon: string;
  image?: string;
  gradeOrAge: string;
  features: string[];
  contents?: string[];
  featured?: boolean;
  inStock?: boolean;
  isActive?: boolean;
  productType?: 'fisico' | 'digital' | 'servicio' | 'impresion' | 'educativo' | 'artesania' | 'alimento';
  sku?: string;
  warranty?: string;
  netContent?: string;
  occasionTags?: string[];
  collectionId?: string;
  collectionName?: string;
  author?: string;
  pages?: number;
  formatType?: string;
  isbn?: string;
  coverTheme?: 'amber' | 'cyan' | 'emerald' | 'purple' | 'ruby';
  onlySoldAsPack?: boolean;
}

export interface CollectionIncludedBook {
  id: string;
  title: string;
  subtitle?: string;
  author?: string;
  pages?: number;
  gradeOrAge?: string;
  description?: string;
  image?: string;
  coverTheme?: 'amber' | 'cyan' | 'emerald' | 'purple' | 'ruby';
  isbn?: string;
}

export interface BookCollection {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  price: number;
  originalPrice: number;
  currency: string;
  gradeOrAge: string;
  rating: number;
  reviewsCount: number;
  soldCount: number;
  bookIds?: string[];
  includedBooks?: CollectionIncludedBook[];
  image?: string;
  themeColor?: string;
  accentGradient?: string;
  features: string[];
  onlySoldAsPack?: boolean;
}

export interface MercadoSubcategory {
  id: string;
  label: string;
  icon?: string;
  route?: string;
}

export interface MercadoCategory {
  id: string;
  label: string;
  icon: string;
  description?: string;
  order?: number;
  subcategories?: MercadoSubcategory[];
}

export const DEFAULT_IMPRESIONES_SUBCATEGORIES: MercadoSubcategory[] = [
  { id: 'servicio-carnets', label: 'Servicio de Carnets', icon: '🆔', route: '/carnet' },
  { id: 'tarjetas-presentacion', label: 'Tarjetas de Presentación', icon: '🪪', route: '/tarjetas' }
];

export const isImpresionesCategory = (cat?: { id?: string; label?: string } | null): boolean => {
  if (!cat) return false;
  if (cat.id === 'insumos') return true;
  const norm = (cat.label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return norm.includes('impresion') || norm.includes('credencial');
};

export const getCategorySubcategories = (cat?: MercadoCategory | null): MercadoSubcategory[] => {
  if (!cat) return [];
  if (Array.isArray(cat.subcategories)) return cat.subcategories;
  if (isImpresionesCategory(cat)) return DEFAULT_IMPRESIONES_SUBCATEGORIES;
  return [];
};

export type ProductTypeKey = NonNullable<MercadoProduct['productType']>;

export const PRODUCT_TYPE_META: Record<ProductTypeKey, {
  optionLabel: string;
  creatorRole: string;
  creatorFieldLabel: string;
  creatorPlaceholder: string;
  targetLabel: string;
  targetPlaceholder: string;
  contentLabel: string;
  contentPlaceholder: string;
  formatFallback: string;
}> = {
  fisico: {
    optionLabel: '🖥️ Hardware / Tecnología / Equipo',
    creatorRole: 'Marca / Proveedor Oficial',
    creatorFieldLabel: 'Marca / Fabricante',
    creatorPlaceholder: 'Ej: Tecno Volckánica, Epson, Zebra...',
    targetLabel: 'Sector / Dirigido a',
    targetPlaceholder: 'Ej: Comercios, Empresas, Oficinas...',
    contentLabel: 'Especificación / Modelo',
    contentPlaceholder: 'Ej: Conexión USB + Bluetooth',
    formatFallback: 'Equipo Físico con Garantía'
  },
  digital: {
    optionLabel: '💻 Software SaaS / Licencia Digital',
    creatorRole: 'Desarrollador Oficial',
    creatorFieldLabel: 'Desarrollador / Plataforma',
    creatorPlaceholder: 'Ej: Tecno Volckánica',
    targetLabel: 'Ideal para',
    targetPlaceholder: 'Ej: PyMEs, Colegios, Clínicas...',
    contentLabel: 'Tipo de Licencia / Plan',
    contentPlaceholder: 'Ej: Licencia anual · 5 usuarios',
    formatFallback: 'Activación Digital en la Nube'
  },
  impresion: {
    optionLabel: '🖨️ Impresión / Carnets / Tarjetas',
    creatorRole: 'Estudio de Impresión',
    creatorFieldLabel: 'Taller / Estudio',
    creatorPlaceholder: 'Ej: Volckan Print Studio',
    targetLabel: 'Uso recomendado',
    targetPlaceholder: 'Ej: Empresas, Eventos, Colegios...',
    contentLabel: 'Presentación / Cantidad',
    contentPlaceholder: 'Ej: Pliego de 24 tarjetas · PVC Calibre 30',
    formatFallback: 'Impresión Profesional de Alta Resolución'
  },
  servicio: {
    optionLabel: '⚙️ Servicio / Automatización / Consultoría',
    creatorRole: 'Equipo Especializado',
    creatorFieldLabel: 'Responsable / Área',
    creatorPlaceholder: 'Ej: Tecno Volckánica',
    targetLabel: 'Dirigido a',
    targetPlaceholder: 'Ej: Empresas, Emprendedores, Instituciones...',
    contentLabel: 'Alcance / Modalidad',
    contentPlaceholder: 'Ej: Implementación remota o presencial',
    formatFallback: 'Servicio Profesional Personalizado'
  },
  educativo: {
    optionLabel: '📚 Producto Educativo / Libro / Kit Didáctico',
    creatorRole: 'Autor / Editorial',
    creatorFieldLabel: 'Autor / Editorial',
    creatorPlaceholder: 'Ej: Nombre del autor o editorial...',
    targetLabel: 'Edad o Grado Sugerido',
    targetPlaceholder: 'Ej: Primaria (6-10 años), Docentes, Padres...',
    contentLabel: 'Formato / Contenido',
    contentPlaceholder: 'Ej: 48 páginas a color · Tapa blanda / Kit didáctico',
    formatFallback: 'Material Educativo Certificado'
  },
  artesania: {
    optionLabel: '🧶 Artesanía / Hecho a Mano / Regalo',
    creatorRole: 'Artesano / Taller de Origen',
    creatorFieldLabel: 'Artesano / Taller / Comunidad',
    creatorPlaceholder: 'Ej: Taller Artesanal de Quetzaltenango...',
    targetLabel: 'Ocasión / Uso',
    targetPlaceholder: 'Ej: Regalo cultural, Decoración, Uso personal...',
    contentLabel: 'Material y Medidas',
    contentPlaceholder: 'Ej: Algodón tejido a mano · 30 × 40 cm',
    formatFallback: 'Pieza Artesanal Hecha a Mano'
  },
  alimento: {
    optionLabel: '🍯 Alimento / Café / Miel / Gastronomía',
    creatorRole: 'Productor Local',
    creatorFieldLabel: 'Productor / Finca / Marca',
    creatorPlaceholder: 'Ej: Finca local, Apicultores de Occidente...',
    targetLabel: 'Conservación / Notas',
    targetPlaceholder: 'Ej: 100% natural, conservar en lugar fresco...',
    contentLabel: 'Contenido Neto / Porción',
    contentPlaceholder: 'Ej: Frasco 350 g · Bolsa 400 g',
    formatFallback: 'Producto Alimenticio Seleccionado'
  }
};

export const OCCASION_FILTERS = [
  { id: 'regalo', label: 'Para Regalar', icon: '🎁' },
  { id: 'colegio', label: 'Para Colegios', icon: '🏫' },
  { id: 'negocio', label: 'Para mi Negocio', icon: '🏪' },
  { id: 'inmediata', label: 'Entrega Inmediata', icon: '🚀' }
] as const;

export const DEFAULT_MERCADO_DEPARTMENTS: MercadoCategory[] = [
  { id: 'software', label: 'Software & Tecnología', icon: '💻', description: 'Plataformas en la nube, licencias y soluciones digitales', order: 1 },
  { id: 'hardware', label: 'Hardware & Equipamiento', icon: '🖥️', description: 'Lectores QR, impresoras térmicas y terminales de punto de venta', order: 2 },
  {
    id: 'insumos',
    label: 'Impresiones & Credenciales',
    icon: '🖨️',
    description: 'Servicio de carnets PVC/digitales, tarjetas de presentación, volantes y credenciales',
    order: 3,
    subcategories: DEFAULT_IMPRESIONES_SUBCATEGORIES
  },
  { id: 'educativo', label: 'Educación & Cultura', icon: '📚', description: 'Libros, materiales didácticos, juegos educativos y kits escolares', order: 4 },
  { id: 'artesanias', label: 'Artesanías & Hecho a Mano', icon: '🧶', description: 'Piezas únicas, textiles, cerámica y regalos hechos por artesanos locales', order: 5 },
  { id: 'alimentos', label: 'Alimentos & Sabores', icon: '🍯', description: 'Café, miel, productos artesanales, snacks y canastas locales', order: 6 },
  { id: 'servicios', label: 'Servicios & Automatizaciones', icon: '⚙️', description: 'Automatización con IA, consultoría técnica y ciberseguridad', order: 7 }
];

export const MERCADO_CATEGORIES = [
  { id: 'todos', label: 'Todo el Ecosistema', icon: '⚡' },
  { id: 'software', label: 'Software & SaaS', icon: '💻' },
  { id: 'hardware', label: 'Hardware & POS', icon: '🖥️' },
  { id: 'insumos', label: 'Impresiones & Credenciales', icon: '🖨️' },
  { id: 'servicios', label: 'Servicios e IA', icon: '⚙️' }
] as const;

// Catálogo inicial limpio: los productos y suites reales se administran desde /panel (Firestore)
export const DEFAULT_BOOK_COLLECTIONS: BookCollection[] = [];

export const DEFAULT_MERCADO_PRODUCTS: MercadoProduct[] = [];

export const getCollectionBooks = (
  collectionOrId: BookCollection | string | undefined,
  products: MercadoProduct[] = DEFAULT_MERCADO_PRODUCTS,
  allCollections: BookCollection[] = DEFAULT_BOOK_COLLECTIONS
): MercadoProduct[] => {
  if (!collectionOrId) return [];

  const collection = typeof collectionOrId === 'string'
    ? allCollections.find(c => c.id === collectionOrId)
    : collectionOrId;

  if (!collection) return [];

  if (collection.includedBooks && collection.includedBooks.length > 0) {
    return collection.includedBooks.map((b, idx) => ({
      id: b.id || `inc-prod-${collection.id}-${idx}`,
      title: b.title,
      category: 'software',
      categoryLabel: 'Producto de Colección',
      price: collection.onlySoldAsPack ? 0 : (collection.price / collection.includedBooks!.length),
      originalPrice: collection.onlySoldAsPack ? undefined : (collection.originalPrice / collection.includedBooks!.length),
      currency: collection.currency || 'Q',
      rating: collection.rating || 5.0,
      reviewsCount: collection.reviewsCount || 1,
      deliveryTime: 'Incluido en la colección',
      description: b.description || '',
      longDescription: b.description || '',
      badge: collection.onlySoldAsPack ? 'EXCLUSIVO DEL PACK' : 'PARTE DE SUITE',
      icon: '📦',
      image: b.image || collection.image,
      gradeOrAge: b.gradeOrAge || collection.gradeOrAge,
      features: collection.features || [],
      collectionId: collection.id,
      collectionName: collection.title,
      author: b.author || 'Tecno Volckánica',
      pages: b.pages,
      formatType: 'Licencia / Dispositivo Oficial',
      coverTheme: b.coverTheme || (idx % 2 === 0 ? 'cyan' : 'purple'),
      isbn: b.isbn,
      inStock: true,
      onlySoldAsPack: collection.onlySoldAsPack
    }));
  }

  if (collection.bookIds && collection.bookIds.length > 0) {
    return collection.bookIds
      .map(id => products.find(p => p.id === id))
      .filter((p): p is MercadoProduct => Boolean(p));
  }

  return [];
};

