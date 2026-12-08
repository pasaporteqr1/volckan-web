export interface BookCollectionItem {
  id: string;
  title: string;
  pages?: number;
  synopsis?: string;
  image?: string;
  individualPrice?: number;
}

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
  isBookCollection?: boolean;
  bookCollectionItems?: BookCollectionItem[];
  allowIndividualVolumes?: boolean;
  pdfUrl?: string;
  pdfName?: string;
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
  hidden?: boolean;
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
  shortLabel: string;
  emoji: string;
  optionLabel: string;
  creatorRole: string;
  creatorFieldLabel: string;
  creatorPlaceholder: string;
  targetLabel: string;
  targetPlaceholder: string;
  contentLabel: string;
  contentPlaceholder: string;
  titlePlaceholder: string;
  descPlaceholder: string;
  longDescPlaceholder: string;
  featuresTitle: string;
  featuresHint: string;
  featurePlaceholder: string;
  contentsPlaceholder: string;
  warrantyLabel: string;
  warrantyPlaceholder: string;
  formatLabel: string;
  formatPlaceholder: string;
  formatFallback: string;
  recommendedBadges: string[];
}> = {
  fisico: {
    shortLabel: 'Hardware / Tech',
    emoji: '🖥️',
    optionLabel: '🖥️ Hardware / Tecnología / Equipo',
    creatorRole: 'Marca / Proveedor Oficial',
    creatorFieldLabel: 'Marca / Fabricante',
    creatorPlaceholder: 'Ej: Tecno Volckánica, Epson, Zebra...',
    targetLabel: 'Sector / Dirigido a',
    targetPlaceholder: 'Ej: Comercios, Empresas, Oficinas...',
    contentLabel: 'Especificación / Modelo',
    contentPlaceholder: 'Ej: Conexión USB + Bluetooth',
    titlePlaceholder: 'Ej: Lector Láser 2D de Códigos QR con Pedestal',
    descPlaceholder: 'Resumen breve de 1-2 líneas destacando para qué sirve este equipo...',
    longDescPlaceholder: 'Detalles completos de rendimiento, conectividad, garantía y beneficios...',
    featuresTitle: 'Características Técnicas',
    featuresHint: 'Ventajas del equipo, conectividad, velocidad o certificaciones.',
    featurePlaceholder: 'Ej: Lectura rápida de códigos QR y barras en pantalla o papel...',
    contentsPlaceholder: 'Ej: 1 Lector USB, cable reforzado y manual de uso',
    warrantyLabel: 'Garantía y Soporte',
    warrantyPlaceholder: 'Ej: 1 año de garantía y soporte remoto',
    formatLabel: 'Compatibilidad',
    formatPlaceholder: 'Ej: Windows, Android, iOS, POS',
    formatFallback: 'Equipo Físico con Garantía',
    recommendedBadges: ['MÁS VENDIDO', 'GARANTÍA 1 AÑO', 'ENVÍO HOY', 'OFERTA']
  },
  digital: {
    shortLabel: 'Software',
    emoji: '💻',
    optionLabel: '💻 Software SaaS / Licencia Digital',
    creatorRole: 'Desarrollador Oficial',
    creatorFieldLabel: 'Desarrollador / Plataforma',
    creatorPlaceholder: 'Ej: Tecno Volckánica',
    targetLabel: 'Ideal para',
    targetPlaceholder: 'Ej: PyMEs, Colegios, Clínicas...',
    contentLabel: 'Tipo de Licencia / Plan',
    contentPlaceholder: 'Ej: Licencia anual · 5 usuarios',
    titlePlaceholder: 'Ej: Sistema de Punto de Venta e Inventario en la Nube',
    descPlaceholder: 'Resumen directo de cómo ahorra tiempo o automatiza el negocio...',
    longDescPlaceholder: 'Explicación completa de módulos, reportes, respaldos y puesta en marcha...',
    featuresTitle: 'Módulos y Beneficios Clave',
    featuresHint: 'Funciones principales del sistema, integraciones y soporte.',
    featurePlaceholder: 'Ej: Compatible con Facturación Electrónica FEL de SAT...',
    contentsPlaceholder: 'Ej: Activación de cuenta, capacitación inicial y soporte técnico',
    warrantyLabel: 'Soporte Técnico',
    warrantyPlaceholder: 'Ej: Soporte continuo y actualizaciones incluidas',
    formatLabel: 'Plataforma / Acceso',
    formatPlaceholder: 'Ej: Web, Móvil Android/iOS, Nube',
    formatFallback: 'Activación Digital en la Nube',
    recommendedBadges: ['MÁS VENDIDO', 'ACTIVACIÓN 24H', 'SUITE POPULAR', 'OFERTA']
  },
  impresion: {
    shortLabel: 'Impresión',
    emoji: '🖨️',
    optionLabel: '🖨️ Impresión / Carnets / Tarjetas',
    creatorRole: 'Estudio de Impresión',
    creatorFieldLabel: 'Estudio / Taller',
    creatorPlaceholder: 'Ej: Volckan Print Studio',
    targetLabel: 'Uso recomendado',
    targetPlaceholder: 'Ej: Empresas, Eventos, Colegios...',
    contentLabel: 'Cantidad / Acabado',
    contentPlaceholder: 'Ej: 100 tarjetas mate · PVC Calibre 30',
    titlePlaceholder: 'Ej: Paquete de 50 Carnets PVC Calibre 30 con Portacarnet',
    descPlaceholder: 'Resumen claro del acabado, durabilidad y entrega...',
    longDescPlaceholder: 'Detalles de material, resolución de impresión, acabados y entrega...',
    featuresTitle: 'Calidad y Acabados',
    featuresHint: 'Tipo de material, resistencia, corte o personalización incluida.',
    featurePlaceholder: 'Ej: Impresión a todo color frente y reverso resistente al agua...',
    contentsPlaceholder: 'Ej: 50 carnets PVC, cordón impreso y diseño personalizado',
    warrantyLabel: 'Revisión de Arte',
    warrantyPlaceholder: 'Ej: Revisión previa de diseño incluida',
    formatLabel: 'Formato / Medida',
    formatPlaceholder: 'Ej: CR80 (8.5 × 5.4 cm) / 9 × 5 cm',
    formatFallback: 'Impresión Profesional de Alta Resolución',
    recommendedBadges: ['CALIDAD BANCARIA', 'PERSONALIZADO', 'ENVÍO HOY', 'OFERTA']
  },
  servicio: {
    shortLabel: 'Servicio',
    emoji: '⚙️',
    optionLabel: '⚙️ Servicio / Automatización / Consultoría',
    creatorRole: 'Equipo Especializado',
    creatorFieldLabel: 'Responsable / Especialidad',
    creatorPlaceholder: 'Ej: Tecno Volckánica',
    targetLabel: 'Dirigido a',
    targetPlaceholder: 'Ej: Empresas, Emprendedores, Instituciones...',
    contentLabel: 'Alcance / Modalidad',
    contentPlaceholder: 'Ej: Implementación remota o presencial',
    titlePlaceholder: 'Ej: Automatización de Pedidos por WhatsApp con Catálogo',
    descPlaceholder: 'Resumen práctico del problema que resuelve y el resultado esperado...',
    longDescPlaceholder: 'Detalle de entregables, acompañamiento, tiempos y metodología...',
    featuresTitle: 'Entregables Clave',
    featuresHint: 'Qué recibe el cliente y qué mejoras logra con este servicio.',
    featurePlaceholder: 'Ej: Configuración completa y capacitación al equipo...',
    contentsPlaceholder: 'Ej: Diagnóstico inicial, implementación y 15 días de soporte',
    warrantyLabel: 'Acompañamiento',
    warrantyPlaceholder: 'Ej: 30 días de ajustes y soporte incluido',
    formatLabel: 'Modalidad',
    formatPlaceholder: 'Ej: Presencial / Remoto / Híbrido',
    formatFallback: 'Servicio Profesional Personalizado',
    recommendedBadges: ['A MEDIDA', 'MÁS VENDIDO', 'NUEVO LANZAMIENTO', 'OFERTA']
  },
  educativo: {
    shortLabel: 'Educativo',
    emoji: '📚',
    optionLabel: '📚 Producto Educativo / Libro / Kit Didáctico',
    creatorRole: 'Autor / Editorial',
    creatorFieldLabel: 'Autor / Editorial',
    creatorPlaceholder: 'Ej: Nombre del autor o editorial...',
    targetLabel: 'Edad o Grado Sugerido',
    targetPlaceholder: 'Ej: Primaria (6-10 años), Docentes, Padres...',
    contentLabel: 'Formato / Contenido',
    contentPlaceholder: 'Ej: 48 páginas a color · Tapa blanda / Kit didáctico',
    titlePlaceholder: 'Ej: Kit Didáctico de Lectura Creativa y Actividades',
    descPlaceholder: 'Resumen de lo que aprende o disfruta el estudiante con este material...',
    longDescPlaceholder: 'Descripción completa de temáticas, objetivos didácticos y actividades...',
    featuresTitle: 'Aprendizajes y Ventajas',
    featuresHint: 'Habilidades que desarrolla, calidad de impresión o guías incluidas.',
    featurePlaceholder: 'Ej: Ilustraciones a todo color y ejercicios prácticos para aula o casa...',
    contentsPlaceholder: 'Ej: 1 libro ilustrado, tarjetas de actividades y guía para padres',
    warrantyLabel: 'Uso Educativo',
    warrantyPlaceholder: 'Ej: Ideal para aula, biblioteca o estudio en casa',
    formatLabel: 'Presentación',
    formatPlaceholder: 'Ej: Impreso a color / Tapa blanda / Digital',
    formatFallback: 'Material Educativo Certificado',
    recommendedBadges: ['EDICIÓN EDUCATIVA', 'MÁS VENDIDO', 'PARA COLEGIOS', 'OFERTA']
  },
  artesania: {
    shortLabel: 'Artesanía',
    emoji: '🧶',
    optionLabel: '🧶 Artesanía / Hecho a Mano / Regalo',
    creatorRole: 'Artesano / Taller de Origen',
    creatorFieldLabel: 'Artesano / Taller / Comunidad',
    creatorPlaceholder: 'Ej: Taller Artesanal de Quetzaltenango...',
    targetLabel: 'Ocasión / Uso',
    targetPlaceholder: 'Ej: Regalo cultural, Decoración, Uso personal...',
    contentLabel: 'Material y Medidas',
    contentPlaceholder: 'Ej: Algodón tejido a mano · 30 × 40 cm',
    titlePlaceholder: 'Ej: Camino de Mesa Tejido a Mano en Telar de Cintura',
    descPlaceholder: 'Cuenta brevemente la técnica, el encanto y el detalle hecho a mano...',
    longDescPlaceholder: 'Historia de la pieza, proceso artesanal, materiales y cómo lucirla o regalarla...',
    featuresTitle: 'Detalles Artesanales',
    featuresHint: 'Técnica de elaboración, materiales naturales, acabados o pieza única.',
    featurePlaceholder: 'Ej: Tejido 100% a mano con hilos de algodón de alta durabilidad...',
    contentsPlaceholder: 'Ej: 1 pieza artesanal envuelta en empaque de regalo',
    warrantyLabel: 'Cuidados de la Pieza',
    warrantyPlaceholder: 'Ej: Lavar a mano con agua fría, no usar cloro',
    formatLabel: 'Disponibilidad',
    formatPlaceholder: 'Ej: Pieza única / Bajo pedido (3 días)',
    formatFallback: 'Pieza Artesanal Hecha a Mano',
    recommendedBadges: ['HECHO A MANO', '100% ARTESANAL', 'PRODUCTO LOCAL', 'EDICIÓN LIMITADA']
  },
  alimento: {
    shortLabel: 'Alimento',
    emoji: '🍯',
    optionLabel: '🍯 Alimento / Café / Miel / Gastronomía',
    creatorRole: 'Productor Local',
    creatorFieldLabel: 'Productor / Finca / Marca',
    creatorPlaceholder: 'Ej: Finca local, Apicultores de Occidente...',
    targetLabel: 'Notas de Sabor / Conservación',
    targetPlaceholder: 'Ej: 100% natural, conservar en lugar fresco...',
    contentLabel: 'Contenido Neto / Porción',
    contentPlaceholder: 'Ej: Frasco 350 g · Bolsa 400 g',
    titlePlaceholder: 'Ej: Miel Pura Multifloral de Altura (Frasco 500 g)',
    descPlaceholder: 'Describe el sabor, frescura, origen y cómo disfrutar este producto...',
    longDescPlaceholder: 'Ingredientes, origen, proceso de elaboración, maridaje y recomendaciones...',
    featuresTitle: 'Calidad y Origen',
    featuresHint: 'Ingredientes naturales, sin preservantes, cosecha local o empaque sellado.',
    featurePlaceholder: 'Ej: 100% pura sin azúcares añadidos ni preservantes...',
    contentsPlaceholder: 'Ej: 1 frasco de vidrio sellado de 500 g',
    warrantyLabel: 'Conservación y Frescura',
    warrantyPlaceholder: 'Ej: Conservar en lugar fresco y seco · Consumir antes de 12 meses',
    formatLabel: 'Presentación / Empaque',
    formatPlaceholder: 'Ej: Frasco de vidrio / Bolsa hermética / Caja de regalo',
    formatFallback: 'Producto Alimenticio Seleccionado',
    recommendedBadges: ['NATURAL / FRESCO', 'PRODUCTO LOCAL', '100% ARTESANAL', 'ENVÍO HOY']
  }
};

export const inferProductTypeFromCategory = (cat?: { id?: string; label?: string } | null): ProductTypeKey | null => {
  if (!cat) return null;
  const norm = `${cat.id || ''} ${cat.label || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (norm.includes('alimento') || norm.includes('sabor') || norm.includes('cafe') || norm.includes('miel') || norm.includes('gastronom')) return 'alimento';
  if (norm.includes('artesan') || norm.includes('mano') || norm.includes('regalo')) return 'artesania';
  if (norm.includes('educat') || norm.includes('cultura') || norm.includes('libro') || norm.includes('escolar')) return 'educativo';
  if (norm.includes('impresion') || norm.includes('credencial') || norm.includes('insumo') || norm.includes('carnet') || norm.includes('tarjeta')) return 'impresion';
  if (norm.includes('software') || norm.includes('saas') || norm.includes('digital')) return 'digital';
  if (norm.includes('servicio') || norm.includes('automatiz')) return 'servicio';
  if (norm.includes('hardware') || norm.includes('equipamiento')) return 'fisico';
  return null;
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

