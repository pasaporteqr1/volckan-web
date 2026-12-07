import { useState, useRef, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  DEFAULT_MERCADO_PRODUCTS, 
  DEFAULT_BOOK_COLLECTIONS, 
  DEFAULT_MERCADO_DEPARTMENTS,
  PRODUCT_TYPE_META,
  OCCASION_FILTERS,
  getCategorySubcategories,
  type ProductTypeKey,
  type MercadoProduct,
  type BookCollection,
  type CollectionIncludedBook,
  type MercadoCategory,
  type MercadoSubcategory
} from '../data/mercadoData';
import { useStoreConfig, type StoreAnnouncementConfig } from '../context/StoreConfigContext';
import { uploadImageToStorage, shrinkBase64Image } from '../utils/imageUpload';
import { soundEffects } from '../utils/soundEffects';
import AdminCarnetServicesTab from '../components/carnet/AdminCarnetServicesTab';
import AdminOrdersTab from '../components/mercado/AdminOrdersTab';
import { useAuth, isAuthorizedAdmin } from '../context/AuthContext';
import AdminLoginModal from '../components/AdminLoginModal';
import StoreTopBar from '../components/StoreTopBar';
import './AdminStorePage.css';

interface LocalStoreState {
  mercadoProducts?: MercadoProduct[];
  mercadoCollections?: BookCollection[];
  mercadoCategories?: MercadoCategory[];
  mercadoConfig?: Partial<StoreAnnouncementConfig>;
}

const createEmptyDepartment = (currentLength: number): MercadoCategory => ({
  id: `dept-${Date.now()}`,
  label: '',
  icon: '📦',
  description: '',
  order: currentLength + 1
});

const POPULAR_EMOJIS = [
  '🪪', '💻', '🖨️', '📚', '🧶', '🍯', '☕', '🎁',
  '🌿', '🎨', '🍫', '🏷️', '⚙️', '🛡️', '⚡', '📱',
  '💳', '🏢', '🏫', '🎯', '🚀', '⭐', '📦', '🛠️'
];

const BADGE_PRESETS = [
  'MÁS VENDIDO',
  'HECHO A MANO',
  'PRODUCTO LOCAL',
  '100% ARTESANAL',
  'EDICIÓN EDUCATIVA',
  'NATURAL / FRESCO',
  'ENVÍO HOY',
  'OFERTA',
  'NUEVO LANZAMIENTO',
  'EDICIÓN LIMITADA'
];

const createEmptyProduct = (): MercadoProduct => ({
  id: `prod-${Date.now()}`,
  title: '',
  category: 'insumos',
  categoryLabel: 'Impresiones & Credenciales',
  price: 150.00,
  originalPrice: undefined,
  currency: 'Q',
  rating: 5.0,
  reviewsCount: 1,
  soldCount: 0,
  deliveryTime: 'Entrega en 24 a 48 hrs',
  badge: 'NUEVO LANZAMIENTO',
  icon: '📦',
  gradeOrAge: '',
  author: '',
  pages: 0,
  formatType: '',
  netContent: '',
  occasionTags: [],
  productType: 'fisico',
  coverTheme: 'amber',
  description: '',
  longDescription: '',
  features: [
    'Calidad garantizada y respaldo Volckan'
  ],
  contents: [
    '1 unidad / presentación estándar'
  ],
  featured: false,
  inStock: true
});

const createEmptyCollection = (): BookCollection => ({
  id: `col-${Date.now()}`,
  title: '',
  subtitle: 'Suite Integral de Hardware y Software',
  badge: 'SUITE EMPRESARIAL',
  description: '',
  price: 3500.00,
  originalPrice: 4200.00,
  currency: 'Q',
  gradeOrAge: 'Empresas, Colegios & Comercios',
  rating: 5.0,
  reviewsCount: 1,
  soldCount: 0,
  themeColor: '#0284c7',
  accentGradient: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 50%, #0284c7 100%)',
  features: [
    'Licencia de software SaaS con soporte anual',
    'Hardware certificado de alto rendimiento',
    'Capacitación e instalación incluida'
  ],
  onlySoldAsPack: true,
  includedBooks: [
    {
      id: `book-${Date.now()}-1`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: 'amber'
    },
    {
      id: `book-${Date.now()}-2`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: 'cyan'
    },
    {
      id: `book-${Date.now()}-3`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: 'emerald'
    },
    {
      id: `book-${Date.now()}-4`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: 'purple'
    },
    {
      id: `book-${Date.now()}-5`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: 'ruby'
    }
  ]
});

export default function AdminStorePage() {
  const navigate = useNavigate();
  const { currentUser, loading: authLoading, isAdmin, logout } = useAuth();
  const { 
    products: initialProducts, 
    collections: initialCollections, 
    categories: initialCategories, 
    storeConfig: initialStoreConfig,
    carnetSubmissions,
    orders,
    saveProducts,
    saveCollections,
    saveCategories,
    saveStoreConfig,
    subscribeToCarnetSubmissions,
    subscribeToOrders,
    updateOrderStatus
  } = useStoreConfig();

  const hasAdminAccess = Boolean(!authLoading && currentUser && isAdmin && isAuthorizedAdmin(currentUser.email));

  // Suscribir en vivo a la colección carnet_submissions y orders SOLO cuando el admin está autenticado
  useEffect(() => {
    if (!hasAdminAccess) return;
    const unsubCarnets = subscribeToCarnetSubmissions();
    const unsubOrders = subscribeToOrders();
    return () => {
      if (unsubCarnets) unsubCarnets();
      if (unsubOrders) unsubOrders();
    };
  }, [hasAdminAccess, subscribeToCarnetSubmissions, subscribeToOrders]);

  const [localConfig, setLocalConfig] = useState<LocalStoreState>({
    mercadoProducts: initialProducts,
    mercadoCollections: initialCollections,
    mercadoCategories: initialCategories,
    mercadoConfig: initialStoreConfig
  });

  // Mantener sincronizado si cambian los datos de la nube
  useEffect(() => {
    setLocalConfig({
      mercadoProducts: initialProducts,
      mercadoCollections: initialCollections,
      mercadoCategories: initialCategories,
      mercadoConfig: initialStoreConfig
    });
  }, [initialProducts, initialCollections, initialCategories, initialStoreConfig]);

  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    soundEffects.playClick();
    try {
      if (localConfig.mercadoProducts) await saveProducts(localConfig.mercadoProducts);
      if (localConfig.mercadoCollections) await saveCollections(localConfig.mercadoCollections);
      if (localConfig.mercadoCategories) await saveCategories(localConfig.mercadoCategories);
      if (localConfig.mercadoConfig) await saveStoreConfig(localConfig.mercadoConfig);
      soundEffects.playSuccessFanfare();
      showToast('✅ ¡Cambios guardados exitosamente en Firestore y almacenamiento local!');
    } catch (err) {
      console.error('Error guardando en tienda:', err);
      showToast('❌ Ocurrió un error al guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  const saveMercadoCollectionsToFirestore = async (collections: BookCollection[]) => {
    await saveCollections(collections);
  };

  const saveMercadoProductsToFirestore = async (products: MercadoProduct[]) => {
    await saveProducts(products);
  };

  const saveMercadoCategoriesToFirestore = async (categories: MercadoCategory[]) => {
    await saveCategories(categories);
  };

  // Productos activos (Inicia con productos configurados o catálogo base)
  const products: MercadoProduct[] = useMemo(() => {
    if (localConfig.mercadoProducts !== undefined && Array.isArray(localConfig.mercadoProducts) && localConfig.mercadoProducts.length > 0) {
      return localConfig.mercadoProducts as MercadoProduct[];
    }
    return DEFAULT_MERCADO_PRODUCTS;
  }, [localConfig.mercadoProducts]);

  // Colecciones y Packs activos (Inicia con colecciones configuradas o colecciones base)
  const collections: BookCollection[] = useMemo(() => {
    if (localConfig.mercadoCollections !== undefined && Array.isArray(localConfig.mercadoCollections) && localConfig.mercadoCollections.length > 0) {
      return localConfig.mercadoCollections as BookCollection[];
    }
    return DEFAULT_BOOK_COLLECTIONS;
  }, [localConfig.mercadoCollections]);

  // Departamentos y Categorías activas (Inicia con departamentos configurados o departamentos base)
  const departments: MercadoCategory[] = useMemo(() => {
    if (localConfig.mercadoCategories !== undefined && Array.isArray(localConfig.mercadoCategories) && localConfig.mercadoCategories.length > 0) {
      return [...localConfig.mercadoCategories].sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    return DEFAULT_MERCADO_DEPARTMENTS;
  }, [localConfig.mercadoCategories]);

  // Modal opcional para vincular credenciales de Google
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Panel vertical emergente (Drawer) para Categorías y Ajustes de Tienda
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [drawerActiveTab, setDrawerActiveTab] = useState<'categorias' | 'general' | 'pagos'>('categorias');

  // Subpestaña activa (Productos vs Colecciones vs Carnets vs Pedidos) con persistencia en recarga
  const [adminSubTab, setAdminSubTab] = useState<'productos' | 'colecciones' | 'carnets' | 'pedidos'>(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const subtabFromUrl = urlParams.get('subtab');
      if (subtabFromUrl === 'productos' || subtabFromUrl === 'colecciones' || subtabFromUrl === 'carnets' || subtabFromUrl === 'servicios-online' || subtabFromUrl === 'pedidos') {
        return (subtabFromUrl === 'servicios-online' ? 'carnets' : subtabFromUrl) as any;
      }
      const saved = localStorage.getItem('admin_tienda_subtab');
      if (saved === 'productos' || saved === 'colecciones' || saved === 'carnets' || saved === 'servicios-online' || saved === 'pedidos') {
        return (saved === 'servicios-online' ? 'carnets' : saved) as any;
      }
    } catch {
      // Fallback
    }
    return 'productos';
  });

  // Si la URL traía ?subtab=departamentos o ?subtab=configuracion, abrir el drawer vertical directamente
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const subtab = urlParams.get('subtab');
      if (subtab === 'departamentos') {
        setDrawerActiveTab('categorias');
        setIsSettingsDrawerOpen(true);
      } else if (subtab === 'configuracion' || subtab === 'ajustes') {
        setDrawerActiveTab('general');
        setIsSettingsDrawerOpen(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('admin_tienda_subtab', adminSubTab);
      const url = new URL(window.location.href);
      if (url.searchParams.get('subtab') !== adminSubTab) {
        url.searchParams.set('subtab', adminSubTab);
        window.history.replaceState({}, '', url.toString());
      }
    } catch (e) {
      console.warn('[AdminTabTienda] Error saving adminSubTab:', e);
    }
  }, [adminSubTab]);

  // Estados de Departamento / Categoría
  const [editingDepartment, setEditingDepartment] = useState<MercadoCategory | null>(null);
  const [isDepartmentModalOpen, setIsDepartmentModalOpen] = useState<boolean>(false);
  const [originalDepartmentId, setOriginalDepartmentId] = useState<string | null>(null);
  const [departmentToDelete, setDepartmentToDelete] = useState<MercadoCategory | null>(null);
  const [reassignCategoryTo, setReassignCategoryTo] = useState<string>('');

  // Estados de Colección
  const [editingCollection, setEditingCollection] = useState<BookCollection | null>(null);
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState<boolean>(false);
  const [uploadingBookCoverIdx, setUploadingBookCoverIdx] = useState<number | null>(null);
  const [syncCollectionAsProduct, setSyncCollectionAsProduct] = useState<boolean>(true);

  const colCoverInputRef = useRef<HTMLInputElement>(null);

  // Configuración del Mercado
  const mercadoConfig = localConfig.mercadoConfig || {
    announcement: "Ecosistema Tecnológico Volckan · Software, Carnetización e Impresión Empresarial",
    whatsappPhone: "50246741239",
    bannerTitle: "Volckan Store & Ecosistema de Soluciones",
    bannerSubtitle: "Licencias de software, módulos POS, carnetización inteligente y hardware empresarial",
    showPromoStrip: true
  };

  // Estados de interfaz de productos y barra lateral editable
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [expandedSidebarCats, setExpandedSidebarCats] = useState<Record<string, boolean>>({});
  const [addingSubcatForDeptId, setAddingSubcatForDeptId] = useState<string | null>(null);
  const [newSubcatLabel, setNewSubcatLabel] = useState<string>('');
  const [newSubcatIcon, setNewSubcatIcon] = useState<string>('🏷️');
  const [newSubcatRoute, setNewSubcatRoute] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [editingProduct, setEditingProduct] = useState<MercadoProduct | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [uploadingForId, setUploadingForId] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalFileInputRef = useRef<HTMLInputElement>(null);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState<string | null>(null);

  // Auto-recuperación de borrador local si la lista de colecciones está vacía
  useEffect(() => {
    if (collections.length === 0) {
      try {
        const draft = localStorage.getItem('mercado_collections_draft');
        if (draft) {
          const parsed = JSON.parse(draft);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setLocalConfig(prev => {
              if (!prev) return prev;
              return {
                ...prev,
                mercadoCollections: parsed
              };
            });
            setRestoredDraftNotice(`Se restauró tu colección "${parsed[0]?.title || 'Pack de libros'}" con sus imágenes y datos.`);
          }
        }
      } catch (e) {
        console.warn('[AdminTabTienda] Error al recuperar borrador:', e);
      }
    }
  }, []);

  // Actualizar colecciones en localConfig y persistir inmediatamente en Firestore y localStorage
  const commitCollections = async (nextCollections: BookCollection[]) => {
    try {
      localStorage.setItem('mercado_collections_draft', JSON.stringify(nextCollections));
    } catch (e) {
      console.warn('[AdminTabTienda] Warning guardando borrador:', e);
    }
    setLocalConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        mercadoCollections: nextCollections
      };
    });
    try {
      await saveMercadoCollectionsToFirestore(nextCollections);
      showToast('✓ Colección guardada y sincronizada en Firestore');
    } catch (e) {
      console.warn('[AdminTabTienda] Error guardando colecciones en Firestore:', e);
    }
  };

  // Actualizar lista de productos en localConfig y persistir inmediatamente en Firestore y localStorage
  const commitProducts = async (nextProducts: MercadoProduct[]) => {
    try {
      localStorage.setItem('mercado_products_draft', JSON.stringify(nextProducts));
    } catch (e) {
      console.warn('[AdminTabTienda] Warning guardando borrador de productos:', e);
    }
    setLocalConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        mercadoProducts: nextProducts
      };
    });
    try {
      await saveMercadoProductsToFirestore(nextProducts);
      showToast('✓ Producto guardado y sincronizado en Firestore');
    } catch (e) {
      console.warn('[AdminTabTienda] Error guardando productos en Firestore:', e);
    }
  };

  // Actualizar departamentos en localConfig y persistir en Firestore y localStorage
  const commitDepartments = async (nextDepartments: MercadoCategory[]) => {
    const ordered = nextDepartments.map((dept, index) => ({
      ...dept,
      order: index + 1
    }));

    try {
      localStorage.setItem('mercado_categories_draft', JSON.stringify(ordered));
    } catch (e) {
      console.warn('[AdminTabTienda] Warning guardando borrador categorías:', e);
    }

    setLocalConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        mercadoCategories: ordered
      };
    });

    try {
      await saveMercadoCategoriesToFirestore(ordered);
      showToast('✓ Departamentos guardados y sincronizados');
    } catch (e) {
      console.warn('[AdminTabTienda] Error guardando categorías en Firestore:', e);
      showToast('⚠️ Guardado local. Se subirá con la sincronización general.');
    }
  };

  const handleOpenNewDepartment = () => {
    soundEffects.playClick();
    setEditingDepartment(createEmptyDepartment(departments.length));
    setOriginalDepartmentId(null);
    setIsDepartmentModalOpen(true);
  };

  const handleOpenEditDepartment = (dept: MercadoCategory) => {
    soundEffects.playClick();
    setEditingDepartment({ ...dept });
    setOriginalDepartmentId(dept.id);
    setIsDepartmentModalOpen(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDepartment) return;

    const cleanLabel = editingDepartment.label.trim();
    if (!cleanLabel) {
      showToast('⚠️ Por favor ingresa un nombre para el departamento.');
      return;
    }

    let cleanId = editingDepartment.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (!cleanId) {
      cleanId = cleanLabel.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
    }

    // Verificar ID duplicado
    const isDuplicate = departments.some(d => d.id === cleanId && d.id !== originalDepartmentId);
    if (isDuplicate) {
      showToast(`⚠️ Ya existe un departamento con el identificador "${cleanId}". Usa otro ID.`);
      return;
    }

    const finalDept: MercadoCategory = {
      ...editingDepartment,
      id: cleanId,
      label: cleanLabel,
      icon: editingDepartment.icon?.trim() || '📦'
    };

    let nextDepts: MercadoCategory[];
    if (originalDepartmentId) {
      nextDepts = departments.map(d => d.id === originalDepartmentId ? finalDept : d);
      
      // Si el ID cambió, actualizar todos los productos que usaban el ID anterior
      if (originalDepartmentId !== cleanId) {
        const updatedProducts = products.map(p => {
          if (p.category === originalDepartmentId) {
            return {
              ...p,
              category: cleanId,
              categoryLabel: cleanLabel
            };
          }
          return p;
        });
        await commitProducts(updatedProducts);
      }
    } else {
      nextDepts = [...departments, finalDept];
    }

    await commitDepartments(nextDepts);
    setIsDepartmentModalOpen(false);
    setEditingDepartment(null);
    setOriginalDepartmentId(null);
    soundEffects.playSuccessFanfare();
    showToast(originalDepartmentId ? '✓ Departamento modificado exitosamente' : '✨ Nuevo departamento creado exitosamente');
  };

  const handleMoveDepartment = async (deptId: string, direction: -1 | 1) => {
    soundEffects.playClick();
    const idx = departments.findIndex(d => d.id === deptId);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= departments.length) return;

    const reordered = [...departments];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    await commitDepartments(reordered);
  };

  const handlePromptDeleteDepartment = (dept: MercadoCategory) => {
    soundEffects.playClick();
    setDepartmentToDelete(dept);
    const otherCat = departments.find(d => d.id !== dept.id);
    setReassignCategoryTo(otherCat ? otherCat.id : '');
  };

  const handleConfirmDeleteDepartment = async (reassign: boolean) => {
    if (!departmentToDelete) return;
    soundEffects.playClick();
    const deptId = departmentToDelete.id;

    // Si hay reasignación de productos
    if (reassign && reassignCategoryTo) {
      const targetDept = departments.find(d => d.id === reassignCategoryTo);
      const updatedProducts = products.map(p => {
        if (p.category === deptId) {
          return {
            ...p,
            category: reassignCategoryTo,
            categoryLabel: targetDept ? targetDept.label : 'General'
          };
        }
        return p;
      });
      await commitProducts(updatedProducts);
    }

    const nextDepts = departments.filter(d => d.id !== deptId);
    await commitDepartments(nextDepts);

    setDepartmentToDelete(null);
    setReassignCategoryTo('');
    soundEffects.playSuccessFanfare();
    showToast('✓ Departamento eliminado del catálogo');
  };

  const handleRestoreDefaultDepartments = async () => {
    if (window.confirm('¿Restaurar los departamentos originales de Volckan Store? No se eliminarán tus productos existentes.')) {
      soundEffects.playClick();
      await commitDepartments(DEFAULT_MERCADO_DEPARTMENTS);
      soundEffects.playSuccessFanfare();
      showToast('♻️ Departamentos base restaurados exitosamente');
    }
  };

  // Agregar subcategoría directamente desde la barra lateral del Modo Editor
  const handleAddSubcategory = async (deptId: string) => {
    const label = newSubcatLabel.trim();
    if (!label) {
      showToast('⚠️ Escribe un nombre para la subcategoría');
      return;
    }
    soundEffects.playClick();
    const slug = label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `sub-${Date.now()}`;

    const newSub: MercadoSubcategory = {
      id: `${slug}-${Date.now().toString().slice(-4)}`,
      label,
      icon: newSubcatIcon.trim() || '🏷️',
      ...(newSubcatRoute.trim() ? { route: newSubcatRoute.trim() } : {})
    };

    const nextDepts = departments.map(d => {
      if (d.id !== deptId) return d;
      const existingSubs = getCategorySubcategories(d);
      return { ...d, subcategories: [...existingSubs, newSub] };
    });

    await commitDepartments(nextDepts);
    setExpandedSidebarCats(prev => ({ ...prev, [deptId]: true }));
    setNewSubcatLabel('');
    setNewSubcatIcon('🏷️');
    setNewSubcatRoute('');
    setAddingSubcatForDeptId(null);
    soundEffects.playSuccessFanfare();
    showToast(`✓ Subcategoría "${label}" agregada`);
  };

  // Quitar subcategoría directamente desde la barra lateral del Modo Editor
  const handleRemoveSubcategory = async (deptId: string, subId: string, subLabel: string) => {
    soundEffects.playClick();
    const nextDepts = departments.map(d => {
      if (d.id !== deptId) return d;
      const existingSubs = getCategorySubcategories(d);
      return { ...d, subcategories: existingSubs.filter(s => s.id !== subId) };
    });
    await commitDepartments(nextDepts);
    if (selectedSubcategory === subId) {
      setSelectedSubcategory('');
    }
    showToast(`✓ Subcategoría "${subLabel}" eliminada`);
  };

  // Actualizar mercadoConfig
  const updateMercadoConfig = (field: string, value: unknown) => {
    setLocalConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        mercadoConfig: {
          ...(prev.mercadoConfig || {}),
          [field]: value
        }
      };
    });
  };

  // Filtrado de productos
  const filteredProducts = useMemo(() => {
    let list = products;
    if (selectedCategory !== 'todos') {
      list = list.filter(p => p.category === selectedCategory);
      if (selectedSubcategory) {
        list = list.filter(p => p.subcategory === selectedSubcategory);
      }
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(p => 
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.gradeOrAge.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q))
      );
    }
    return list;
  }, [products, selectedCategory, selectedSubcategory, searchTerm]);

  // Abrir modal de nuevo producto
  const handleOpenNew = () => {
    soundEffects.playClick();
    setEditingProduct(createEmptyProduct());
    setIsModalOpen(true);
  };

  // Abrir modal de edición
  const handleOpenEdit = (product: MercadoProduct) => {
    soundEffects.playClick();
    setEditingProduct({ 
      ...product,
      features: [...(product.features || [])],
      contents: [...(product.contents || [])]
    });
    setIsModalOpen(true);
  };

  // Guardar producto desde modal
  const handleSaveProduct = async () => {
    if (!editingProduct) return;
    if (!editingProduct.title.trim()) {
      showToast('⚠️ Por favor, ingresa al menos un título para el producto.');
      return;
    }

    soundEffects.playClick();
    const sanitizedProduct: MercadoProduct = {
      ...editingProduct,
      title: editingProduct.title.trim(),
      features: (editingProduct.features || []).map(f => f.trim()).filter(f => f.length > 0),
      contents: (editingProduct.contents || []).map(c => c.trim()).filter(c => c.length > 0),
    };

    const exists = products.some(p => p.id === sanitizedProduct.id);
    const next = exists 
      ? products.map(p => p.id === sanitizedProduct.id ? sanitizedProduct : p)
      : [sanitizedProduct, ...products];

    await commitProducts(next);
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  // Duplicar producto
  const handleDuplicateProduct = (product: MercadoProduct) => {
    soundEffects.playClick();
    const copy: MercadoProduct = {
      ...product,
      id: `prod-${Date.now()}`,
      title: `${product.title} (Copia)`,
      features: [...(product.features || [])],
      contents: [...(product.contents || [])]
    };
    commitProducts([copy, ...products]);
  };

  // Eliminar producto
  const handleDeleteProduct = (productId: string, title: string) => {
    if (window.confirm(`¿Estás seguro de eliminar "${title}" del catálogo?`)) {
      soundEffects.playClick();
      commitProducts(products.filter(p => p.id !== productId));
    }
  };

  // Vaciar todo el catálogo para iniciar limpio
  const handleClearAllProducts = () => {
    if (window.confirm('¿Deseas vaciar todos los productos del catálogo? Se dejará la tienda en 0 productos para que puedas subir los productos oficiales reales. (Podrás restaurar el catálogo base de ejemplo en cualquier momento).')) {
      soundEffects.playClick();
      commitProducts([]);
    }
  };

  // Reordenar producto de forma segura buscando el id en el catálogo maestro
  const handleMoveProduct = (productId: string, direction: -1 | 1) => {
    soundEffects.playClick();
    const index = products.findIndex(p => p.id === productId);
    if (index === -1) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= products.length) return;
    const next = [...products];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    commitProducts(next);
  };

  // Restaurar catálogo base
  const handleRestoreDefault = () => {
    if (window.confirm('¿Deseas restaurar la colección oficial inicial de 18 productos del Mercado? Se reemplazarán los cambios actuales no guardados.')) {
      soundEffects.playClick();
      commitProducts(DEFAULT_MERCADO_PRODUCTS);
    }
  };

  // Subida de imagen para producto en tarjeta
  const handleCardImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, productId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingForId(productId);
    setUploadStatus('Comprimiendo y subiendo imagen...');
    try {
      const url = await uploadImageToStorage(file, 'mercado-assets');
      commitProducts(products.map(p => p.id === productId ? { ...p, image: url } : p));
      setUploadStatus('¡Imagen actualizada!');
      setTimeout(() => setUploadStatus(null), 2500);
    } catch (err) {
      console.error('Error subiendo imagen:', err);
      showToast('❌ Error al subir la imagen. Inténtalo de nuevo.');
    } finally {
      setUploadingForId(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Subida de imagen dentro del modal
  const handleModalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    setUploadStatus('Comprimiendo y subiendo imagen de portada...');
    try {
      const url = await uploadImageToStorage(file, 'mercado-assets');
      setEditingProduct(prev => prev ? { ...prev, image: url } : prev);
      setUploadStatus('¡Portada cargada con éxito!');
      setTimeout(() => setUploadStatus(null), 2500);
    } catch (err) {
      console.error('Error subiendo imagen modal:', err);
      showToast('❌ Error al subir la imagen.');
    } finally {
      if (modalFileInputRef.current) modalFileInputRef.current.value = '';
    }
  };

  // Abrir modal nueva colección (Preconfigurado con 5 libros y solo venta en pack)
  const handleOpenNewCollection = () => {
    soundEffects.playClick();
    setEditingCollection(createEmptyCollection());
    setSyncCollectionAsProduct(true);
    setIsCollectionModalOpen(true);
  };

  // Abrir modal editar colección
  const handleOpenEditCollection = (col: BookCollection) => {
    soundEffects.playClick();
    setEditingCollection({
      ...col,
      features: [...(col.features || [])],
      includedBooks: (col.includedBooks || []).map(b => ({ ...b }))
    });
    setSyncCollectionAsProduct(true);
    setIsCollectionModalOpen(true);
  };

  // Eliminar colección
  const handleDeleteCollection = (colId: string) => {
    if (window.confirm('¿Seguro que deseas eliminar esta colección? Se quitará de la vista de colecciones.')) {
      soundEffects.playClick();
      commitCollections(collections.filter(c => c.id !== colId));
      commitProducts(products.filter(p => p.id !== `bundle-${colId}`));
    }
  };

  // Vaciar colecciones
  const handleClearAllCollections = () => {
    if (window.confirm('¿Deseas vaciar todas las colecciones? Podrás crearlas de nuevo cuando lo requieras.')) {
      soundEffects.playClick();
      commitCollections([]);
      commitProducts(products.filter(p => !p.id.startsWith('bundle-col-')));
    }
  };

  // Agregar ranura de libro a la colección en edición
  const handleAddBookToCollection = () => {
    if (!editingCollection) return;
    soundEffects.playClick();
    const nextIdx = (editingCollection.includedBooks?.length || 0) + 1;
    const newBook: CollectionIncludedBook = {
      id: `book-${Date.now()}-${nextIdx}`,
      title: '',
      author: 'Tecno Volckánica',
      pages: 48,
      description: '',
      coverTheme: nextIdx % 2 === 0 ? 'cyan' : 'amber'
    };
    setEditingCollection({
      ...editingCollection,
      includedBooks: [...(editingCollection.includedBooks || []), newBook]
    });
  };

  // Quitar ranura de libro de la colección
  const handleRemoveBookFromCollection = (idx: number) => {
    if (!editingCollection) return;
    soundEffects.playClick();
    const nextBooks = [...(editingCollection.includedBooks || [])];
    nextBooks.splice(idx, 1);
    setEditingCollection({
      ...editingCollection,
      includedBooks: nextBooks
    });
  };

  // Actualizar campo de un libro de la colección
  const handleUpdateIncludedBook = (idx: number, field: keyof CollectionIncludedBook, value: any) => {
    if (!editingCollection) return;
    const nextBooks = [...(editingCollection.includedBooks || [])];
    nextBooks[idx] = {
      ...nextBooks[idx],
      [field]: value
    };
    setEditingCollection({
      ...editingCollection,
      includedBooks: nextBooks
    });
  };

  // Subir portada del pack completo
  const handleColCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingCollection) return;

    setUploadStatus('Comprimiendo y subiendo portada de la colección...');
    try {
      const url = await uploadImageToStorage(file, 'mercado-assets');
      setEditingCollection(prev => prev ? ({ ...prev, image: url }) : null);
      setUploadStatus('¡Portada de colección cargada!');
      setTimeout(() => setUploadStatus(null), 2500);
    } catch (err) {
      console.error('Error subiendo imagen de colección:', err);
      showToast('❌ Error al subir la imagen de la colección.');
    } finally {
      if (colCoverInputRef.current) colCoverInputRef.current.value = '';
    }
  };

  // Subir portada de un libro individual dentro del pack
  const handleBookCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>, idx: number) => {
    const file = e.target.files?.[0];
    if (!file || !editingCollection) return;

    setUploadingBookCoverIdx(idx);
    setUploadStatus(`Subiendo portada del Libro #${idx + 1}...`);
    try {
      const url = await uploadImageToStorage(file, 'mercado-assets');
      handleUpdateIncludedBook(idx, 'image', url);
      setUploadStatus('¡Portada de libro actualizada!');
      setTimeout(() => setUploadStatus(null), 2500);
    } catch (err) {
      console.error('Error subiendo portada de libro:', err);
      showToast('❌ Error al subir la portada del producto.');
    } finally {
      setUploadingBookCoverIdx(null);
    }
  };

  // Guardar colección desde modal
  const handleSaveCollection = async () => {
    if (!editingCollection) return;
    if (!editingCollection.title.trim()) {
      showToast('⚠️ Por favor escribe un título para la colección.');
      return;
    }

    const cleanFeatures = (editingCollection.features || [])
      .map(f => f.trim())
      .filter(f => f.length > 0);

    // Comprimir portadas de libros si son Base64 para que sean ultra livianas (< 20KB cada una)
    const cleanIncludedBooks: CollectionIncludedBook[] = await Promise.all(
      (editingCollection.includedBooks || [])
        .filter(b => b.title.trim().length > 0)
        .map(async (b, idx) => {
          let bookImg = b.image?.trim() || undefined;
          if (bookImg && bookImg.startsWith('data:')) {
            bookImg = await shrinkBase64Image(bookImg, 380, 520, 0.65);
          }
          return {
            ...b,
            id: b.id || `book-${editingCollection.id}-${idx + 1}`,
            title: b.title.trim(),
            author: b.author?.trim() || 'Tecno Volckánica',
            description: b.description?.trim() || '',
            image: bookImg,
            isbn: b.isbn?.trim() || undefined
          };
        })
    );

    let packCover = editingCollection.image?.trim() || undefined;
    if (packCover && packCover.startsWith('data:')) {
      packCover = await shrinkBase64Image(packCover, 480, 640, 0.68);
    }

    const nextCol: BookCollection = {
      ...editingCollection,
      title: editingCollection.title.trim(),
      subtitle: editingCollection.subtitle?.trim() || '',
      badge: editingCollection.badge?.trim() || 'PACK COLECCIÓN COMPLETA',
      description: editingCollection.description?.trim() || '',
      price: Number(editingCollection.price) || 0,
      originalPrice: Number(editingCollection.originalPrice) || Number(editingCollection.price) || 0,
      currency: editingCollection.currency || 'Q',
      gradeOrAge: editingCollection.gradeOrAge || 'Primaria & Ciclo Básico',
      features: cleanFeatures,
      image: packCover,
      includedBooks: cleanIncludedBooks,
      onlySoldAsPack: editingCollection.onlySoldAsPack !== false
    };

    const exists = collections.some(c => c.id === nextCol.id);
    const nextCollections = exists
      ? collections.map(c => c.id === nextCol.id ? nextCol : c)
      : [nextCol, ...collections];

    await commitCollections(nextCollections);

    // Sincronizar en el catálogo general si está marcado
    if (syncCollectionAsProduct) {
      const bundleProductId = `bundle-${nextCol.id}`;
      const cleanProducts = products.filter(p => p.id !== bundleProductId);
      const bundleProduct: MercadoProduct = {
        id: bundleProductId,
        title: `Colección: ${nextCol.title} (${cleanIncludedBooks.length} Libros)`,
        category: 'cuentos',
        categoryLabel: 'Colección de Libros',
        price: nextCol.price,
        originalPrice: nextCol.originalPrice > nextCol.price ? nextCol.originalPrice : undefined,
        currency: nextCol.currency || 'Q',
        rating: nextCol.rating || 5.0,
        reviewsCount: nextCol.reviewsCount || 1,
        soldCount: nextCol.soldCount || 0,
        deliveryTime: 'Entrega 24-48 hrs en caja conmemorativa',
        description: nextCol.description,
        longDescription: `${nextCol.subtitle}. Incluye los ${cleanIncludedBooks.length} títulos de la saga: ${cleanIncludedBooks.map(b => b.title).join(', ')}.`,
        badge: nextCol.badge || 'PACK COLECCIÓN',
        icon: '📦',
        image: nextCol.image || cleanIncludedBooks[0]?.image,
        gradeOrAge: nextCol.gradeOrAge,
        features: nextCol.features,
        contents: cleanIncludedBooks.map(b => `1x ${b.title}`),
        featured: true,
        inStock: true,
        collectionId: nextCol.id,
        collectionName: nextCol.title
      };
      await commitProducts([bundleProduct, ...cleanProducts]);
    }

    soundEffects.playSuccessFanfare();
    setIsCollectionModalOpen(false);
    setEditingCollection(null);
  };

  // Categorías con conteos dinámicos
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: products.length };
    departments.forEach(cat => {
      counts[cat.id] = products.filter(p => p.category === cat.id).length;
    });
    return counts;
  }, [products, departments]);

  if (authLoading) {
    return (
      <div className="admin-mercado-wrapper" style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#cbd5e1' }}>
          <div style={{ fontSize: '2.2rem', marginBottom: '12px' }}>⏳</div>
          <h3 style={{ margin: 0, color: '#ffffff' }}>Verificando credenciales de administrador...</h3>
        </div>
      </div>
    );
  }

  if (!hasAdminAccess) {
    return (
      <div className="admin-mercado-wrapper" style={{ minHeight: '85vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{
          maxWidth: '460px',
          width: '100%',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '20px',
          padding: '32px 28px',
          textAlign: 'center',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)'
        }}>
          <div style={{ fontSize: '2.6rem', marginBottom: '10px' }}>🔐</div>
          <h2 style={{ margin: '0 0 8px', color: '#ffffff', fontSize: '1.35rem' }}>
            Acceso Restringido · Panel Administrativo
          </h2>
          <p style={{ margin: '0 0 22px', color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Inicia sesión con una cuenta autorizada de <strong>Tecno Volckánica</strong> para administrar productos, pedidos, carnets y configuraciones.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setIsAuthModalOpen(true);
              }}
              style={{
                padding: '12px 18px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: 'pointer'
              }}
            >
              🔑 Iniciar Sesión con Google / Correo
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                navigate('/');
              }}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: 'transparent',
                color: '#cbd5e1',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              ← Volver a la Tienda
            </button>
          </div>
        </div>

        <AdminLoginModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={() => setIsAuthModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff', color: '#0f172a' }}>
      <StoreTopBar slogan="Modo Editor en Vivo · Volckan Store" />
      <div className="admin-mercado-wrapper animate-fade-in" style={{ maxWidth: '1440px', margin: '0 auto', padding: '20px clamp(16px, 2.5vw, 36px) 60px' }}>
      {restoredDraftNotice && (
        <div style={{
          background: '#ecfdf5',
          border: '1px solid #a7f3d0',
          borderRadius: '12px',
          padding: '12px 18px',
          color: '#065f46',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '16px',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.4rem' }}>🛡️</span>
            <div>
              <strong style={{ display: 'block', color: '#047857', fontSize: '0.92rem' }}>Información Conservada Exitosamente</strong>
              <span style={{ fontSize: '0.84rem', color: '#065f46' }}>{restoredDraftNotice} Haz clic en <strong>"💾 Guardar Cambios"</strong> para asegurarla en la nube.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRestoredDraftNotice(null)}
            style={{ background: 'transparent', border: 'none', color: '#047857', cursor: 'pointer', fontSize: '1.1rem', padding: '4px' }}
            title="Descartar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. Header y Acciones Principales */}
      <div className="admin-mercado-header">
        <div className="admin-mercado-title-group">
          <div className="admin-mercado-icon-wrap">
            <span>🛍️</span>
          </div>
          <div className="admin-mercado-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>Volckan Store · Modo Editor</h3>
              <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', fontWeight: 700, background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c', padding: '2px 8px', borderRadius: '6px' }}>
                ✏️ VISTA EDITABLE
              </span>
            </div>
            <p>
              Edita en vivo productos, categorías, suites, pedidos y el servicio de carnets con la misma vista de tu tienda.
            </p>
          </div>
        </div>

        <div className="admin-mercado-top-actions">
          <button
            type="button"
            className="btn-mercado-store-return"
            onClick={() => {
              soundEffects.playClick();
              navigate('/');
            }}
            title="Regresar a la tienda en línea"
            style={{
              padding: '0.55rem 0.95rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.86rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            👁️ Ver como Cliente
          </button>

          {currentUser ? (
            <button
              type="button"
              className="btn-mercado-logout"
              onClick={async () => {
                soundEffects.playClick();
                await logout();
              }}
              title={`Cerrar sesión de administrador (${currentUser?.email || ''})`}
              style={{
                padding: '0.55rem 0.95rem',
                borderRadius: '10px',
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#b91c1c',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.86rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              🚪 Salir ({currentUser?.email?.split('@')[0]})
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#047857',
                fontSize: '0.82rem',
                fontWeight: 700
              }}>
                👑 Modo Administrador Activo
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  setIsAuthModalOpen(true);
                }}
                title="Vincular sesión con Google o Firebase"
                style={{
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #bae6fd',
                  background: '#f0f9ff',
                  color: '#0369a1',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                🔐 Conectar Google
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn-mercado-settings-drawer"
            onClick={() => {
              soundEffects.playClick();
              setIsSettingsDrawerOpen(true);
            }}
            title="Abrir panel vertical de categorías y configuraciones"
          >
            <span>⚙️ Ajustes & Categorías</span>
            <span className="drawer-pill-badge">{departments.length}</span>
          </button>

          <button 
            type="button" 
            className="btn-mercado-save"
            onClick={handleSaveAll}
            disabled={saving}
            title="Guardar todos los cambios en Firestore y Caché"
          >
            {saving ? '⏳ Guardando en Nube...' : '💾 Guardar Cambios'}
          </button>

          {adminSubTab === 'carnets' ? (
            <button
              type="button"
              className="btn-mercado-primary"
              onClick={() => window.open(window.location.origin + window.location.pathname.replace(/\/(admin|panel)\/?$/, '') + '#/carnet', '_blank')}
              title="Abrir formulario público de carnets en una nueva pestaña"
            >
              👁️ Abrir Formulario en Vivo ↗
            </button>
          ) : adminSubTab === 'colecciones' ? (
            <>
              {collections.length > 0 && (
                <button 
                  type="button" 
                  className="btn-mercado-clear"
                  onClick={handleClearAllCollections}
                  title="Vaciar todas las suites"
                >
                  🗑️ Vaciar Suites
                </button>
              )}
              <button 
                type="button" 
                className="btn-mercado-primary"
                onClick={handleOpenNewCollection}
                title="Crear una nueva suite o paquete comercial"
              >
                ＋ Nueva Suite / Paquete
              </button>
            </>
          ) : (
            <>
              {products.length > 0 && (
                <button 
                  type="button" 
                  className="btn-mercado-clear"
                  onClick={handleClearAllProducts}
                  title="Vaciar todo el catálogo para empezar en 0"
                >
                  🗑️ Vaciar Catálogo
                </button>
              )}
              <button 
                type="button" 
                className="btn-mercado-secondary"
                onClick={handleRestoreDefault}
                title="Restaurar catálogo inicial"
              >
                ♻️ Restaurar Catálogo Base
              </button>
              <button 
                type="button" 
                className="btn-mercado-primary"
                onClick={handleOpenNew}
                title="Crear un nuevo producto"
              >
                ＋ Nuevo Producto
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. Sub-Pestañas Principales del Panel */}
      <div className="admin-tienda-subtabs-nav">
        <button
          type="button"
          className={`admin-tienda-subtab-btn ${adminSubTab === 'productos' ? 'active' : ''}`}
          onClick={() => {
            soundEffects.playClick();
            setAdminSubTab('productos');
          }}
        >
          <span className="subtab-icon">📚</span>
          <span>Productos Individuales</span>
          <span className="subtab-count-badge">{products.length}</span>
        </button>
        <button
          type="button"
          className={`admin-tienda-subtab-btn ${adminSubTab === 'colecciones' ? 'active' : ''}`}
          onClick={() => {
            soundEffects.playClick();
            setAdminSubTab('colecciones');
          }}
        >
          <span className="subtab-icon">📦</span>
          <span>Suites & Paquetes</span>
          <span className="subtab-count-badge">{collections.length}</span>
        </button>
        <button
          type="button"
          className={`admin-tienda-subtab-btn ${adminSubTab === 'carnets' ? 'active' : ''}`}
          onClick={() => {
            soundEffects.playClick();
            setAdminSubTab('carnets');
          }}
        >
          <span className="subtab-icon">🪪</span>
          <span>Configuración de Carnets</span>
          <span className="subtab-count-badge" style={{ background: '#f97316' }}>{carnetSubmissions.length}</span>
        </button>
        <button
          type="button"
          className={`admin-tienda-subtab-btn ${adminSubTab === 'pedidos' ? 'active' : ''}`}
          onClick={() => {
            soundEffects.playClick();
            setAdminSubTab('pedidos');
          }}
        >
          <span className="subtab-icon">📑</span>
          <span>Pedidos & Cotizaciones</span>
          <span className="subtab-count-badge" style={{ background: '#10b981' }}>{orders.length}</span>
        </button>
      </div>

      {adminSubTab === 'pedidos' ? (
        <AdminOrdersTab 
          orders={orders} 
          onUpdateStatus={updateOrderStatus} 
        />
      ) : adminSubTab === 'carnets' ? (
        <AdminCarnetServicesTab />
      ) : adminSubTab === 'colecciones' ? (
        <div className="admin-collections-section animate-fade-in">
          {/* Banner explicativo de Colecciones */}
          <div style={{ background: 'rgba(2, 132, 199, 0.12)', border: '1px solid rgba(2, 132, 199, 0.35)', borderRadius: '14px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', color: '#e0f2fe', marginTop: '16px' }}>
            <span style={{ fontSize: '2rem' }}>📦</span>
            <div style={{ fontSize: '0.88rem', lineHeight: '1.45' }}>
              <strong style={{ display: 'block', color: '#38bdf8', fontSize: '0.98rem', marginBottom: '3px' }}>
                Gestor de Suites Tecnológicas y Paquetes de Soluciones
              </strong>
              Aquí puedes crear paquetes de libros completos. Si los 5 libros no se venden por separado, la opción 
              <strong style={{ color: '#fbbf24' }}> "Venta exclusiva en pack"</strong> está activada para que los visitantes puedan revisar la ficha técnica y portada de cada uno de los 5 libros en la estantería 3D, pero únicamente puedan adquirir la colección completa por un solo precio de compra.
            </div>
          </div>

          {collections.length === 0 ? (
            <div className="admin-empty-catalog-hero animate-fade-in" style={{ marginTop: '20px' }}>
              <div className="admin-empty-icon-wrap">
                <span>📦</span>
              </div>
              <h3>Sin Colecciones Registradas (0 colecciones)</h3>
              <p>
                Crea tu primer pack con los 5 libros de la saga. Podrás ingresar los títulos de cada libro, sus portadas, páginas y sinopsis, además del precio de paquete de la colección completa.
              </p>
              <div className="admin-empty-hero-actions">
                <button 
                  type="button" 
                  className="btn-mercado-primary"
                  onClick={handleOpenNewCollection}
                >
                  ＋ Crear Mi Primera Colección de 5 Libros
                </button>
              </div>
            </div>
          ) : (
            <div className="admin-collections-grid">
              {collections.map(col => {
                const totalSavings = col.originalPrice > col.price ? col.originalPrice - col.price : 0;
                return (
                  <div key={col.id} className="admin-collection-card">
                    <div className="col-card-top-row">
                      <span className="col-card-badge">{col.badge}</span>
                      {col.onlySoldAsPack && (
                        <span className="col-card-pack-tag">🔒 Venta Exclusiva en Pack</span>
                      )}
                    </div>

                    <div>
                      <h4 className="col-card-title">{col.title}</h4>
                      <span className="col-card-subtitle">{col.subtitle}</span>
                    </div>

                    <p className="col-card-desc">{col.description}</p>

                    {/* Fila visual de libros componentes */}
                    {col.includedBooks && col.includedBooks.length > 0 && (
                      <div>
                        <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 650, display: 'block', marginBottom: '6px' }}>
                          📚 {col.includedBooks.length} Libros incluidos en la saga:
                        </span>
                        <div className="col-shelf-preview-strip">
                          {col.includedBooks.map((b, idx) => (
                            <div key={b.id || idx} className="col-shelf-book-thumb" title={b.title || `Libro ${idx + 1}`}>
                              {b.image ? (
                                <img src={b.image} alt={b.title} />
                              ) : (
                                <span>📖 #{idx + 1}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="col-card-footer">
                      <div className="col-card-price-row">
                        <span className="col-card-price">{col.currency} {col.price.toFixed(2)}</span>
                        {col.originalPrice > col.price && (
                          <span className="col-card-orig-price">{col.currency} {col.originalPrice.toFixed(2)}</span>
                        )}
                        {totalSavings > 0 && (
                          <span style={{ fontSize: '0.74rem', color: '#10b981', fontWeight: 800 }}>
                            (Ahorro {col.currency} {totalSavings.toFixed(2)})
                          </span>
                        )}
                      </div>

                      <div className="col-card-actions">
                        <button
                          type="button"
                          className="btn-card-icon"
                          onClick={() => handleOpenEditCollection(col)}
                          title="Editar colección"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="btn-card-icon danger"
                          onClick={() => handleDeleteCollection(col.id)}
                          title="Eliminar colección"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="admin-editor-store-layout">
          {/* BARRA LATERAL EDITABLE (Imita la barra lateral de la tienda) */}
          <aside className="admin-editor-sidebar" aria-label="Menú editable de departamentos y subcategorías">
            <div className="admin-editor-sidebar-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>
                <span>📂</span>
                <span>Departamentos</span>
              </div>
              <button
                type="button"
                className="admin-sidebar-add-cat-btn"
                onClick={handleOpenNewDepartment}
                title="Agregar nueva categoría"
              >
                ＋ Categoría
              </button>
            </div>

            <div className="admin-editor-sidebar-list">
              {/* Todo el Catálogo */}
              <button
                type="button"
                className={`admin-sidebar-cat-btn ${selectedCategory === 'todos' ? 'active' : ''}`}
                onClick={() => {
                  soundEffects.playClick();
                  setSelectedCategory('todos');
                  setSelectedSubcategory('');
                }}
              >
                <div className="admin-sidebar-cat-left">
                  <span>⚡</span>
                  <span>Todo el Catálogo</span>
                </div>
                <span className="admin-sidebar-cat-count">{categoryCounts['todos'] || 0}</span>
              </button>

              {departments.map(dept => {
                const isSelected = selectedCategory === dept.id;
                const count = categoryCounts[dept.id] || 0;
                const subcats = getCategorySubcategories(dept);
                const isExpanded = Boolean(expandedSidebarCats[dept.id]) || addingSubcatForDeptId === dept.id;

                return (
                  <div key={dept.id} className="admin-sidebar-cat-group">
                    <div className={`admin-sidebar-cat-row ${isSelected && !selectedSubcategory ? 'active' : ''}`}>
                      <button
                        type="button"
                        className="admin-sidebar-cat-main-btn"
                        onClick={() => {
                          soundEffects.playClick();
                          setSelectedCategory(dept.id);
                          setSelectedSubcategory('');
                          setExpandedSidebarCats(prev => ({ ...prev, [dept.id]: !prev[dept.id] }));
                        }}
                        title="Filtrar y desplegar subcategorías"
                      >
                        <span className="admin-sidebar-cat-emoji">{dept.icon}</span>
                        <span className="admin-sidebar-cat-label">{dept.label}</span>
                        <span className="admin-sidebar-cat-count">{count}</span>
                        <span
                          className="admin-sidebar-chevron"
                          style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
                        >
                          ▾
                        </span>
                      </button>

                      <div className="admin-sidebar-row-actions">
                        <button
                          type="button"
                          className="admin-sidebar-mini-btn add"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEffects.playClick();
                            setExpandedSidebarCats(prev => ({ ...prev, [dept.id]: true }));
                            setAddingSubcatForDeptId(prev => prev === dept.id ? null : dept.id);
                            setNewSubcatLabel('');
                            setNewSubcatIcon('🏷️');
                            setNewSubcatRoute('');
                          }}
                          title={`Agregar subcategoría dentro de ${dept.label}`}
                        >
                          ＋
                        </button>
                        <button
                          type="button"
                          className="admin-sidebar-mini-btn edit"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditDepartment(dept);
                          }}
                          title={`Editar ${dept.label}`}
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="admin-sidebar-mini-btn delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePromptDeleteDepartment(dept);
                          }}
                          title={`Eliminar ${dept.label}`}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="admin-sidebar-subcats-wrap">
                        {subcats.length === 0 && addingSubcatForDeptId !== dept.id && (
                          <div style={{ fontSize: '0.74rem', color: '#94a3b8', padding: '4px 6px' }}>
                            Sin subcategorías. Usa ＋ para agregar.
                          </div>
                        )}

                        {subcats.map(sub => {
                          const isSubSelected = isSelected && selectedSubcategory === sub.id;
                          return (
                            <div
                              key={sub.id}
                              className={`admin-sidebar-subcat-item ${isSubSelected ? 'active' : ''}`}
                            >
                              <button
                                type="button"
                                className="admin-sidebar-subcat-btn"
                                onClick={() => {
                                  soundEffects.playClick();
                                  if (sub.route) {
                                    navigate(sub.route);
                                  } else {
                                    setSelectedCategory(dept.id);
                                    setSelectedSubcategory(prev => prev === sub.id ? '' : sub.id);
                                  }
                                }}
                                title={sub.route ? `Abrir servicio (${sub.route})` : `Filtrar subcategoría ${sub.label}`}
                              >
                                <span>{sub.icon || '•'}</span>
                                <span className="admin-sidebar-subcat-label">{sub.label}</span>
                                {sub.route && <span style={{ fontSize: '0.68rem', color: '#0284c7' }}>↗</span>}
                              </button>
                              <button
                                type="button"
                                className="admin-sidebar-subcat-del"
                                onClick={() => handleRemoveSubcategory(dept.id, sub.id, sub.label)}
                                title={`Quitar subcategoría ${sub.label}`}
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}

                        {addingSubcatForDeptId === dept.id && (
                          <div className="admin-sidebar-subcat-form">
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <input
                                type="text"
                                value={newSubcatIcon}
                                onChange={(e) => setNewSubcatIcon(e.target.value)}
                                placeholder="🏷️"
                                style={{ width: '42px', textAlign: 'center', padding: '5px', fontSize: '0.85rem', borderRadius: '6px' }}
                                title="Emoji"
                              />
                              <input
                                type="text"
                                value={newSubcatLabel}
                                onChange={(e) => setNewSubcatLabel(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddSubcategory(dept.id);
                                  }
                                }}
                                placeholder="Nombre subcategoría..."
                                style={{ flex: 1, minWidth: 0, padding: '5px 8px', fontSize: '0.8rem', borderRadius: '6px' }}
                                autoFocus
                              />
                            </div>
                            <select
                              value={newSubcatRoute}
                              onChange={(e) => setNewSubcatRoute(e.target.value)}
                              style={{ width: '100%', padding: '5px 6px', fontSize: '0.75rem', borderRadius: '6px' }}
                            >
                              <option value="">Tipo: Filtro de productos</option>
                              <option value="/carnet">Servicio: Diseñador de Carnets (/carnet)</option>
                              <option value="/tarjetas">Servicio: Tarjetas de Presentación (/tarjetas)</option>
                            </select>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                onClick={() => setAddingSubcatForDeptId(null)}
                                style={{ padding: '4px 8px', fontSize: '0.74rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', cursor: 'pointer' }}
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddSubcategory(dept.id)}
                                style={{ padding: '4px 10px', fontSize: '0.74rem', borderRadius: '6px', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Agregar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* COLUMNA DERECHA: Buscador y Grilla Editable de Productos */}
          <div className="admin-editor-catalog-col">
            <div className="admin-mercado-filter-strip" style={{ marginBottom: '16px' }}>
              <div className="admin-mercado-search-bar">
                <span style={{ fontSize: '1.1rem' }}>🔍</span>
                <input
                  type="text"
                  placeholder="Buscar software, hardware, carnets, tarjetas o servicios en el inventario..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button 
                    type="button" 
                    onClick={() => setSearchTerm('')}
                    style={{ background: '#e2e8f0', border: 'none', color: '#0f172a', borderRadius: '50%', width: '22px', height: '22px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '0.75rem' }}
                    title="Borrar búsqueda"
                  >
                    ✕
                  </button>
                )}
              </div>
              {selectedSubcategory && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '0.8rem', color: '#475569' }}>
                  <span>Subcategoría activa: <strong>{selectedSubcategory}</strong></span>
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory('')}
                    style={{ border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', borderRadius: '6px', padding: '2px 8px', fontSize: '0.74rem', cursor: 'pointer' }}
                  >
                    Quitar filtro ✕
                  </button>
                </div>
              )}
            </div>

      {/* Estado de carga de subida */}
      {uploadStatus && (
        <div style={{ background: 'rgba(255, 80, 0, 0.15)', border: '1px solid #ff5000', color: '#ff9a60', padding: '8px 16px', borderRadius: '8px', fontSize: '0.86rem', fontWeight: 800 }}>
          ⚡ {uploadStatus}
        </div>
      )}

      {/* 4. Grilla de Productos */}
      <div className="admin-mercado-products-grid">
        {filteredProducts.map((product) => {
          const discountPercent = product.originalPrice 
            ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
            : 0;

          return (
            <div key={product.id} className="admin-product-card">
              {/* Parte Superior: Portada y Datos Clave */}
              <div className="admin-product-card-top">
                <div className="admin-product-thumb-box">
                  {product.image ? (
                    <img src={product.image} alt={product.title} className="admin-product-thumb-img" />
                  ) : (
                    <span>{product.icon}</span>
                  )}
                  {uploadingForId === product.id && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#ff9a60' }}>
                      ⏳
                    </div>
                  )}
                </div>

                <div className="admin-product-info">
                  <div className="admin-product-badge-row">
                    {product.badge && (
                      <span className="admin-badge-tag">{product.badge}</span>
                    )}
                    <span className="admin-category-tag">{product.categoryLabel}</span>
                  </div>

                  <h4 className="admin-product-title" title={product.title}>
                    {product.title}
                  </h4>

                  <span className="admin-product-grade">
                    🎯 {product.gradeOrAge}
                  </span>
                </div>
              </div>

              {/* Fila de Precios y Social Proof */}
              <div className="admin-product-stats-row">
                <div className="admin-product-price-box">
                  <span className="admin-price-current">Q {product.price.toFixed(2)}</span>
                  {product.originalPrice && product.originalPrice > product.price && (
                    <>
                      <span className="admin-price-old">Q {product.originalPrice.toFixed(2)}</span>
                      <span className="admin-discount-pill">-{discountPercent}%</span>
                    </>
                  )}
                </div>

                <div className="admin-product-social">
                  ⭐ {product.rating.toFixed(1)} ({product.reviewsCount})
                  {product.soldCount ? ` · +${product.soldCount}` : ''}
                </div>
              </div>

              {/* Botonera de Acciones de la Tarjeta */}
              <div className="admin-product-card-actions">
                {(() => {
                  const actualIdx = products.findIndex(p => p.id === product.id);
                  const canMoveUp = actualIdx > 0;
                  const canMoveDown = actualIdx !== -1 && actualIdx < products.length - 1;
                  return (
                    <div className="admin-card-reorder-group">
                      <button 
                        type="button" 
                        className="btn-card-icon" 
                        onClick={() => handleMoveProduct(product.id, -1)} 
                        disabled={!canMoveUp}
                        title="Mover hacia arriba en el catálogo"
                      >
                        ⬆️
                      </button>
                      <button 
                        type="button" 
                        className="btn-card-icon" 
                        onClick={() => handleMoveProduct(product.id, 1)} 
                        disabled={!canMoveDown}
                        title="Mover hacia abajo en el catálogo"
                      >
                        ⬇️
                      </button>
                    </div>
                  );
                })()}

                <div className="admin-card-buttons-main">
                  <label className="btn-card-icon" title="Subir foto de portada" style={{ cursor: 'pointer' }}>
                    📷
                    <input 
                      type="file" 
                      accept="image/*" 
                      style={{ display: 'none' }}
                      onChange={(e) => handleCardImageUpload(e, product.id)}
                    />
                  </label>

                  <button 
                    type="button" 
                    className="btn-card-duplicate"
                    onClick={() => handleDuplicateProduct(product)}
                    title="Duplicar este producto"
                  >
                    📋 Duplicar
                  </button>

                  <button 
                    type="button" 
                    className="btn-card-edit"
                    onClick={() => handleOpenEdit(product)}
                    title="Editar producto"
                  >
                    ✏️ Editar
                  </button>

                  <button 
                    type="button" 
                    className="btn-card-delete"
                    onClick={() => handleDeleteProduct(product.id, product.title)}
                    title="Eliminar producto"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {products.length === 0 ? (
        <div className="admin-empty-catalog-hero animate-fade-in">
          <div className="admin-empty-icon-wrap">
            <span>✨</span>
          </div>
          <h3>Catálogo en Modo Limpio (0 productos)</h3>
          <p>
            El catálogo está listo para subir los productos oficiales de Volckan Store. 
            Haz clic en <strong>＋ Nuevo Producto</strong> para registrar tu primer artículo con fotos, descripciones y precios reales,
            o haz clic en <strong>♻️ Restaurar Catálogo Base</strong> si deseas recuperar los 18 productos de ejemplo.
          </p>
          <div className="admin-empty-hero-actions">
            <button 
              type="button" 
              className="btn-mercado-primary"
              onClick={handleOpenNew}
            >
              ＋ Crear Primer Producto Real
            </button>
            <button 
              type="button" 
              className="btn-mercado-secondary"
              onClick={handleRestoreDefault}
            >
              ♻️ Cargar 18 Productos de Ejemplo
            </button>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '16px', color: '#cbd5e1' }}>
          <span style={{ fontSize: '3rem', display: 'block', marginBottom: '12px' }}>🔍</span>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: '#ffffff' }}>No se encontraron productos con el filtro aplicado.</p>
          <button 
            className="btn-mercado-primary" 
            style={{ marginTop: '12px' }}
            onClick={() => { setSelectedCategory('todos'); setSelectedSubcategory(''); setSearchTerm(''); }}
          >
            Limpiar Filtros
          </button>
        </div>
      ) : null}
          </div>
        </div>
      )}

      {/* ==============================================================
          MODAL DE EDICIÓN COMPLETA DEL PRODUCTO
          ============================================================== */}
      {isModalOpen && editingProduct && (
        <div className="admin-modal-overlay animate-fade-in" onClick={() => setIsModalOpen(false)}>
          <div className="admin-mercado-modal animate-scale-up" onClick={(e) => e.stopPropagation()}>
            {/* Header del Modal */}
            <div className="admin-modal-header">
              <h3>
                <span>🛍️</span>
                {editingProduct.id.startsWith('prod-') && !products.some(p => p.id === editingProduct.id) 
                  ? 'Añadir Nuevo Producto al Mercado' 
                  : `Editar: ${editingProduct.title || 'Producto'}`}
              </h3>
              <button 
                type="button" 
                className="admin-modal-close" 
                onClick={() => setIsModalOpen(false)}
                title="Cerrar modal"
              >
                ✕
              </button>
            </div>

            {/* Cuerpo del Modal con Secciones Organizadas */}
            <div className="admin-modal-body-scroll">
              {/* SECCIÓN 1: Identificación y Categoría */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>📌</span> 1. Información General del Producto
                </h4>

                <div className="mercado-input-group">
                  <label>Título Comercial del Producto *</label>
                  <input
                    type="text"
                    value={editingProduct.title}
                    onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                    placeholder="Ej: Lector Láser 2D de Códigos QR e Insumos POS"
                    required
                  />
                </div>

                <div className="form-grid-4">
                  <div className="mercado-input-group">
                    <label>Categoría / Departamento</label>
                    <select
                      value={editingProduct.category}
                      onChange={(e) => {
                        const catId = e.target.value;
                        const catObj = departments.find(c => c.id === catId);
                        setEditingProduct({
                          ...editingProduct,
                          category: catId,
                          categoryLabel: catObj ? catObj.label : 'General',
                          subcategory: undefined
                        });
                      }}
                    >
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.icon} {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const selectedDept = departments.find(d => d.id === editingProduct.category);
                    const subcats = getCategorySubcategories(selectedDept).filter(s => !s.route);
                    if (subcats.length === 0) return null;
                    return (
                      <div className="mercado-input-group">
                        <label>Subcategoría (Opcional)</label>
                        <select
                          value={editingProduct.subcategory || ''}
                          onChange={(e) => setEditingProduct({ ...editingProduct, subcategory: e.target.value || undefined })}
                        >
                          <option value="">Ninguna (General)</option>
                          {subcats.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.icon || '🏷️'} {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}

                  <div className="mercado-input-group">
                    <label>Tipo de Producto</label>
                    <select
                      value={editingProduct.productType || 'fisico'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, productType: e.target.value as ProductTypeKey })}
                    >
                      {(Object.keys(PRODUCT_TYPE_META) as ProductTypeKey[]).map((typeKey) => (
                        <option key={typeKey} value={typeKey}>
                          {PRODUCT_TYPE_META[typeKey].optionLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const typeMeta = PRODUCT_TYPE_META[(editingProduct.productType || 'fisico') as ProductTypeKey] || PRODUCT_TYPE_META.fisico;
                    return (
                      <>
                        <div className="mercado-input-group">
                          <label>{typeMeta.targetLabel}</label>
                          <input
                            type="text"
                            value={editingProduct.gradeOrAge}
                            onChange={(e) => setEditingProduct({ ...editingProduct, gradeOrAge: e.target.value })}
                            placeholder={typeMeta.targetPlaceholder}
                          />
                        </div>

                        <div className="mercado-input-group">
                          <label>{typeMeta.creatorFieldLabel}</label>
                          <input
                            type="text"
                            value={editingProduct.author || ''}
                            onChange={(e) => setEditingProduct({ ...editingProduct, author: e.target.value })}
                            placeholder={typeMeta.creatorPlaceholder}
                          />
                        </div>

                        <div className="mercado-input-group">
                          <label>{typeMeta.contentLabel}</label>
                          <input
                            type="text"
                            value={editingProduct.netContent || ''}
                            onChange={(e) => setEditingProduct({ ...editingProduct, netContent: e.target.value })}
                            placeholder={typeMeta.contentPlaceholder}
                          />
                        </div>
                      </>
                    );
                  })()}

                  <div className="mercado-input-group">
                    <label>Insignia / Badge Comercial</label>
                    <input
                      type="text"
                      value={editingProduct.badge || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, badge: e.target.value })}
                      placeholder="Ej: HECHO A MANO, MÁS VENDIDO, OFERTA..."
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginTop: '8px' }}>
                  <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 700, width: '100%' }}>Insignias rápidas recomendadas:</span>
                  {BADGE_PRESETS.map(badge => (
                    <button
                      key={badge}
                      type="button"
                      className="badge-preset-btn"
                      onClick={() => setEditingProduct({ ...editingProduct, badge })}
                    >
                      {badge}
                    </button>
                  ))}
                </div>

                {/* Etiquetas de Ocasión para filtros rápidos del mercado */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 700, width: '100%' }}>
                    Etiquetas de ocasión / filtro rápido en tienda (opcional):
                  </span>
                  {OCCASION_FILTERS.map(occ => {
                    const currentTags = editingProduct.occasionTags || [];
                    const isSelected = currentTags.includes(occ.id);
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => {
                          const nextTags = isSelected
                            ? currentTags.filter(t => t !== occ.id)
                            : [...currentTags, occ.id];
                          setEditingProduct({ ...editingProduct, occasionTags: nextTags });
                        }}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '999px',
                          border: isSelected ? '1.5px solid #f97316' : '1px solid #cbd5e1',
                          background: isSelected ? '#fff7ed' : '#ffffff',
                          color: isSelected ? '#c2410c' : '#334155',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {occ.icon} {occ.label} {isSelected ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECCIÓN 2: Precios, Descuentos y Entrega */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>💰</span> 2. Precios, Descuentos y Tiempos de Entrega
                </h4>

                <div className="form-grid-3">
                  <div className="mercado-input-group">
                    <label>Precio de Venta (Q) *</label>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      value={editingProduct.price}
                      onChange={(e) => setEditingProduct({ ...editingProduct, price: parseFloat(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Precio Regular Tachado (Q)</label>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      value={editingProduct.originalPrice || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, originalPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                      placeholder="Opcional para mostrar rebaja"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Tiempo de Entrega / Activación</label>
                    <input
                      type="text"
                      value={editingProduct.deliveryTime || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, deliveryTime: e.target.value })}
                      placeholder="Ej: Entrega 24-48 hrs o Activación Inmediata"
                    />
                  </div>
                </div>

                {/* Cálculo Dinámico de Descuento en Vivo */}
                {editingProduct.originalPrice && editingProduct.originalPrice > editingProduct.price && (
                  <div style={{
                    background: '#ecfdf5',
                    border: '1.5px solid #a7f3d0',
                    color: '#047857',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    marginTop: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span>🎉</span>
                    <span>
                      Descuento calculado para el cliente: Ahorro de <strong>Q {(editingProduct.originalPrice - editingProduct.price).toFixed(2)}</strong> ({Math.round(((editingProduct.originalPrice - editingProduct.price) / editingProduct.originalPrice) * 100)}% de rebaja)
                    </span>
                  </div>
                )}

                <div className="form-grid-3" style={{ marginTop: '14px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#1e293b', fontSize: '0.88rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editingProduct.inStock ?? true}
                      onChange={(e) => setEditingProduct({ ...editingProduct, inStock: e.target.checked })}
                    />
                    <span>🟢 En Stock / Disponible</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#1e293b', fontSize: '0.88rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editingProduct.featured ?? false}
                      onChange={(e) => setEditingProduct({ ...editingProduct, featured: e.target.checked })}
                    />
                    <span>⭐ Destacar en Portada</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#1e293b', fontSize: '0.88rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editingProduct.onlySoldAsPack ?? false}
                      onChange={(e) => setEditingProduct({ ...editingProduct, onlySoldAsPack: e.target.checked })}
                    />
                    <span>🔒 Exclusivo de Suite</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#1e293b', fontSize: '0.88rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editingProduct.isActive ?? true}
                      onChange={(e) => setEditingProduct({ ...editingProduct, isActive: e.target.checked })}
                    />
                    <span>👁️ Visible en Tienda Pública</span>
                  </label>
                </div>
              </div>

              {/* SECCIÓN 3: Aspecto Visual e Imagen de Portada */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>🎨</span> 3. Icono Emoji y Foto de Portada
                </h4>

                <div className="form-grid-2">
                  <div className="mercado-input-group">
                    <label>Icono Emoji Representativo</label>
                    <input
                      type="text"
                      value={editingProduct.icon}
                      onChange={(e) => setEditingProduct({ ...editingProduct, icon: e.target.value })}
                      style={{ fontSize: '1.4rem' }}
                    />
                    <div className="emoji-quick-picker">
                      {POPULAR_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          className="emoji-quick-btn"
                          onClick={() => setEditingProduct({ ...editingProduct, icon: emoji })}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mercado-input-group">
                    <label>URL de Foto de Portada (o subir archivo)</label>
                    <input
                      type="text"
                      value={editingProduct.image || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, image: e.target.value })}
                      placeholder="https://... o sube una imagen abajo"
                    />

                    <label className="image-upload-dropzone">
                      {editingProduct.image ? (
                        <img src={editingProduct.image} alt="Portada" className="dropzone-preview" />
                      ) : (
                        <span style={{ fontSize: '2rem' }}>📷</span>
                      )}
                      <div>
                        <strong style={{ display: 'block', color: '#ffffff', fontSize: '0.84rem' }}>
                          Subir foto desde la computadora
                        </strong>
                        <span style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                          Se comprime automáticamente a formato WebP liviano
                        </span>
                      </div>
                      <input 
                        ref={modalFileInputRef}
                        type="file" 
                        accept="image/*" 
                        style={{ display: 'none' }}
                        onChange={handleModalImageUpload}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 4: Social Proof y Reseñas */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>⭐</span> 4. Calificaciones y Métricas Sociales
                </h4>

                <div className="form-grid-3">
                  <div className="mercado-input-group">
                    <label>Puntuación de Estrellas (1.0 a 5.0)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1.0"
                      max="5.0"
                      value={editingProduct.rating}
                      onChange={(e) => setEditingProduct({ ...editingProduct, rating: parseFloat(e.target.value) || 5.0 })}
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Número de Reseñas / Calificaciones</label>
                    <input
                      type="number"
                      min="1"
                      value={editingProduct.reviewsCount}
                      onChange={(e) => setEditingProduct({ ...editingProduct, reviewsCount: parseInt(e.target.value, 10) || 1 })}
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Unidades Vendidas Estimadas</label>
                    <input
                      type="number"
                      min="0"
                      value={editingProduct.soldCount || 0}
                      onChange={(e) => setEditingProduct({ ...editingProduct, soldCount: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 5: Descripciones y Ficha Pedagógica */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>📝</span> 5. Descripciones y Especificaciones
                </h4>

                <div className="mercado-input-group">
                  <label>Descripción Breve (Resumen para la Tarjeta de Catálogo y Carrito)</label>
                  <textarea
                    rows={2}
                    value={editingProduct.description}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    placeholder="Resumen directo de 1-2 líneas que destaca la solución técnica..."
                  />
                </div>

                <div className="mercado-input-group">
                  <label>Descripción Detallada (Ficha Técnica en Modal de Detalles)</label>
                  <textarea
                    rows={4}
                    value={editingProduct.longDescription}
                    onChange={(e) => setEditingProduct({ ...editingProduct, longDescription: e.target.value })}
                    placeholder="Explicación completa de características, compatibilidad y beneficios del producto..."
                  />
                </div>

                {/* Lista Dinámica de Características */}
                <div className="mercado-input-group">
                  <label>Características Clave de la Solución</label>
                  <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '4px 0 12px 0' }}>
                    Ventajas tecnológicas, protocolos, estándares y especificaciones clave.
                  </p>
                  <div className="collection-features-editor">
                    {(editingProduct.features || []).map((feat, fIdx) => {
                      const colorStyles = [
                        { bg: '#f0f9ff', color: '#0369a1', border: '#bae6fd' },
                        { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
                        { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
                        { bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
                        { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
                        { bg: '#f0fdfa', color: '#0f766e', border: '#99f6e4' }
                      ];
                      const activeColor = colorStyles[fIdx % colorStyles.length];

                      return (
                        <div key={fIdx} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                          <span 
                            style={{ 
                              width: '28px', 
                              height: '28px', 
                              borderRadius: '8px', 
                              background: activeColor.bg, 
                              border: `1px solid ${activeColor.border}`, 
                              color: activeColor.color, 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center', 
                              fontWeight: 800, 
                              fontSize: '0.8rem',
                              flexShrink: 0
                            }}
                          >
                            {fIdx + 1}
                          </span>
                          <input
                            type="text"
                            value={feat}
                            onChange={(e) => {
                              const nextFeats = [...editingProduct.features];
                              nextFeats[fIdx] = e.target.value;
                              setEditingProduct({ ...editingProduct, features: nextFeats });
                            }}
                            placeholder="Ej: Compatibilidad con Facturación Electrónica FEL de SAT..."
                            style={{ flex: 1, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.86rem' }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextFeats = editingProduct.features.filter((_, i) => i !== fIdx);
                              setEditingProduct({ ...editingProduct, features: nextFeats });
                            }}
                            title="Quitar característica"
                            style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '8px', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      className="btn-add-item"
                      onClick={() => {
                        setEditingProduct({
                          ...editingProduct,
                          features: [...(editingProduct.features || []), '']
                        });
                      }}
                    >
                      ＋ Agregar Otra Característica
                    </button>
                  </div>
                </div>

                {/* Lista Dinámica de Contenidos del Paquete */}
                <div className="mercado-input-group">
                  <label>Contenido del Paquete / ¿Qué incluye?</label>
                  <div className="dynamic-items-list">
                    {(editingProduct.contents || []).map((item, cIdx) => (
                      <div key={cIdx} className="dynamic-item-row">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => {
                            const nextContents = [...(editingProduct.contents || [])];
                            nextContents[cIdx] = e.target.value;
                            setEditingProduct({ ...editingProduct, contents: nextContents });
                          }}
                          placeholder="Ej: 1 Lector láser USB con pedestal y cable reforzado..."
                        />
                        <button
                          type="button"
                          className="btn-remove-item"
                          onClick={() => {
                            const nextContents = (editingProduct.contents || []).filter((_, i) => i !== cIdx);
                            setEditingProduct({ ...editingProduct, contents: nextContents });
                          }}
                          title="Quitar item"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn-add-item"
                      onClick={() => {
                        setEditingProduct({
                          ...editingProduct,
                          contents: [...(editingProduct.contents || []), '']
                        });
                      }}
                    >
                      ＋ Agregar Item Incluido
                    </button>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 6: Ficha Técnica, Garantía y Compatibilidad */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>⚙️</span> 6. Ficha Técnica, Garantía y Soporte
                </h4>

                <div className="form-grid-3">
                  <div className="mercado-input-group">
                    <label>Garantía y Soporte Técnico</label>
                    <input
                      type="text"
                      value={editingProduct.warranty || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, warranty: e.target.value })}
                      placeholder="Ej: 1 Año de garantía y soporte remoto"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Requisitos / Compatibilidad</label>
                    <input
                      type="text"
                      value={editingProduct.formatType || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, formatType: e.target.value })}
                      placeholder="Ej: Windows 10/11, Android, iOS, Cloud"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Código SKU / Referencia</label>
                    <input
                      type="text"
                      value={editingProduct.sku || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      placeholder="Ej: VOLCKAN-POS-01"
                    />
                  </div>
                </div>

                <div className="form-grid-2" style={{ marginTop: '14px' }}>
                  <div className="mercado-input-group">
                    <label>Suite o Paquete Asociado (Opcional)</label>
                    <select
                      value={editingProduct.collectionId || ''}
                      onChange={(e) => {
                        const colId = e.target.value;
                        const col = collections.find(c => c.id === colId);
                        setEditingProduct({
                          ...editingProduct,
                          collectionId: colId || undefined,
                          collectionName: col ? col.title : undefined
                        });
                      }}
                    >
                      <option value="">Sin Suite (Producto Individual)</option>
                      {collections.map(col => (
                        <option key={col.id} value={col.id}>
                          📦 {col.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mercado-input-group">
                    <label>Proveedor / Desarrollador Oficial</label>
                    <input
                      type="text"
                      value={editingProduct.author || 'Tecno Volckánica'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, author: e.target.value })}
                      placeholder="Ej: Tecno Volckánica"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer de Acciones del Modal */}
            <div className="admin-modal-footer">
              <button 
                type="button" 
                className="btn-mercado-secondary"
                onClick={() => setIsModalOpen(false)}
              >
                Cancelar
              </button>
              <button 
                type="button" 
                className="btn-mercado-primary"
                onClick={handleSaveProduct}
              >
                💾 Guardar Producto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          MODAL DE CONFIGURACIÓN DE COLECCIÓN / PACK (5 LIBROS)
          ============================================================== */}
      {isCollectionModalOpen && editingCollection && (
        <div className="admin-modal-overlay animate-fade-in" onClick={() => setIsCollectionModalOpen(false)}>
          <div 
            className="admin-mercado-modal animate-scale-up" 
            style={{ maxWidth: '880px' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del Modal */}
            <div className="admin-modal-header">
              <h3>
                <span>📦</span>
                {editingCollection.id.startsWith('col-') && !collections.some(c => c.id === editingCollection.id)
                  ? 'Nueva Colección / Pack de Libros'
                  : `Editar: ${editingCollection.title || 'Colección'}`}
              </h3>
              <button 
                type="button" 
                className="admin-modal-close" 
                onClick={() => setIsCollectionModalOpen(false)}
                title="Cerrar modal"
              >
                ✕
              </button>
            </div>

            {/* Cuerpo del formulario de colección */}
            <div className="admin-modal-body-scroll">
              {/* SECCIÓN 1: Datos Generales de la Colección */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>📖</span> 1. Información General del Pack
                </h4>

                <div className="form-grid-2">
                  <div className="mercado-input-group">
                    <label>Título de la Colección *</label>
                    <input
                      type="text"
                      value={editingCollection.title}
                      onChange={(e) => setEditingCollection({ ...editingCollection, title: e.target.value })}
                      placeholder="Ej: Saga Mítica Popol Vuh: Dioses & Creación"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Subtítulo o Resumen del Set</label>
                    <input
                      type="text"
                      value={editingCollection.subtitle || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, subtitle: e.target.value })}
                      placeholder="Ej: Colección de 5 Obras Maestras Ilustradas"
                    />
                  </div>
                </div>

                <div className="form-grid-3" style={{ marginTop: '12px' }}>
                  <div className="mercado-input-group">
                    <label>Insignia Destacada (Badge)</label>
                    <input
                      type="text"
                      value={editingCollection.badge || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, badge: e.target.value })}
                      placeholder="Ej: PACK COLECCIÓN COMPLETA"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Grado Escolar o Rango de Edad</label>
                    <input
                      type="text"
                      value={editingCollection.gradeOrAge || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, gradeOrAge: e.target.value })}
                      placeholder="Ej: Primaria & Ciclo Básico (8 a 15 años)"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Moneda</label>
                    <input
                      type="text"
                      value={editingCollection.currency || 'Q'}
                      onChange={(e) => setEditingCollection({ ...editingCollection, currency: e.target.value })}
                      placeholder="Q"
                    />
                  </div>
                </div>

                <div className="mercado-input-group" style={{ marginTop: '12px' }}>
                  <label>Descripción General de la Saga</label>
                  <textarea
                    rows={3}
                    value={editingCollection.description || ''}
                    onChange={(e) => setEditingCollection({ ...editingCollection, description: e.target.value })}
                    placeholder="Describe el valor comercial, operativo o tecnológico de la suite o paquete..."
                  />
                </div>
              </div>

              {/* SECCIÓN 2: Precios y Regla de Venta Exclusiva */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>💰</span> 2. Precio del Pack y Modalidad de Venta
                </h4>

                <div className="form-grid-2">
                  <div className="mercado-input-group">
                    <label>Precio del Pack Completo ({editingCollection.currency}) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editingCollection.price}
                      onChange={(e) => setEditingCollection({ ...editingCollection, price: parseFloat(e.target.value) || 0 })}
                      placeholder="Ej: 440.00"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Precio Regular / Anterior (Tachado)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editingCollection.originalPrice || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, originalPrice: parseFloat(e.target.value) || 0 })}
                      placeholder="Ej: 550.00 (opcional)"
                    />
                    {editingCollection.originalPrice > editingCollection.price && (
                      <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 700, marginTop: '4px', display: 'block' }}>
                        ✓ Ahorro de {editingCollection.currency} {(editingCollection.originalPrice - editingCollection.price).toFixed(2)} para el cliente
                      </span>
                    )}
                  </div>
                </div>

                {/* CONFIGURACIÓN CLAVE: MODALIDAD DE VENTA DE LA COLECCIÓN */}
                <div className="collection-sale-mode-selector" style={{ marginTop: '14px', marginBottom: '14px' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: '8px' }}>
                    Modalidad de Venta para los Libros de esta Colección *
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                    <div 
                      onClick={() => setEditingCollection({ ...editingCollection, onlySoldAsPack: true })}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        border: editingCollection.onlySoldAsPack !== false ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: editingCollection.onlySoldAsPack !== false ? '#f0f9ff' : '#ffffff',
                        transition: 'all 0.15s ease'
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '1.2rem' }}>🔒</span>
                        <strong style={{ fontSize: '0.86rem', color: editingCollection.onlySoldAsPack !== false ? '#0369a1' : '#0f172a' }}>
                          Venta Exclusiva en Colección (Pack)
                        </strong>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.76rem', color: '#475569', lineHeight: 1.4 }}>
                        Los libros <strong>NO se venden por separado</strong>. En la tienda los clientes podrán ver las portadas 3D y sinopsis de cada título, pero desaparece la opción de agregarlos al carrito individualmente; solo pueden llevar la colección completa.
                      </p>
                    </div>

                    <div 
                      onClick={() => setEditingCollection({ ...editingCollection, onlySoldAsPack: false })}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        border: editingCollection.onlySoldAsPack === false ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: editingCollection.onlySoldAsPack === false ? '#f0f9ff' : '#ffffff',
                        transition: 'all 0.15s ease'
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '1.2rem' }}>🔓</span>
                        <strong style={{ fontSize: '0.86rem', color: editingCollection.onlySoldAsPack === false ? '#0369a1' : '#0f172a' }}>
                          Venta Mixta (Pack o Por Separado)
                        </strong>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.76rem', color: '#475569', lineHeight: 1.4 }}>
                        Los clientes pueden comprar el pack completo con descuento o adquirir cualquiera de los libros de forma individual por separado en el carrito.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="mercado-input-group">
                    <label>URL Portada Principal del Pack / Caja (Opcional)</label>
                    <input
                      type="text"
                      value={editingCollection.image || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, image: e.target.value })}
                      placeholder="https://... o sube la imagen abajo"
                    />
                    <label className="image-upload-dropzone" style={{ marginTop: '8px', padding: '12px' }}>
                      {editingCollection.image ? (
                        <img src={editingCollection.image} alt="Caja Pack" className="dropzone-preview" style={{ width: '48px', height: '48px' }} />
                      ) : (
                        <span style={{ fontSize: '1.5rem' }}>📷</span>
                      )}
                      <div>
                        <strong style={{ fontSize: '0.8rem', color: '#fff' }}>Subir imagen de la caja / pack</strong>
                        <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>Formato PNG o WebP</span>
                      </div>
                      <input
                        ref={colCoverInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleColCoverUpload}
                      />
                    </label>
                  </div>

                  <div className="mercado-input-group">
                    <label>Sincronización en Catálogo</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginTop: '12px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                      <input
                        type="checkbox"
                        checked={syncCollectionAsProduct}
                        onChange={(e) => setSyncCollectionAsProduct(e.target.checked)}
                      />
                      <span>Mostrar también como producto destacado en la tienda principal</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 3: Gestor de los Libros que Componen la Colección */}
              <div className="modal-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <h4 className="modal-section-title" style={{ margin: 0 }}>
                    <span>📚</span> 3. Libros Incluidos en la Colección ({editingCollection.includedBooks?.length || 0} Títulos)
                  </h4>
                  <button
                    type="button"
                    className="btn-mercado-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                    onClick={handleAddBookToCollection}
                  >
                    ＋ Agregar Otro Libro al Pack
                  </button>
                </div>

                <div className="included-books-editor">
                  {editingCollection.includedBooks?.map((book, idx) => (
                    <div key={book.id || idx} className="included-book-card">
                      <div className="included-book-header">
                        <span className="included-book-num">
                          📖 Tomo #{idx + 1}
                        </span>
                        {editingCollection.includedBooks!.length > 1 && (
                          <button
                            type="button"
                            className="btn-remove-book"
                            onClick={() => handleRemoveBookFromCollection(idx)}
                            title="Quitar este libro de la colección"
                          >
                            ✕ Quitar Libro
                          </button>
                        )}
                      </div>

                      <div className="included-book-fields-row">
                        <div className="included-book-cover-picker">
                          <div className="included-book-thumb-box">
                            {book.image ? (
                              <img src={book.image} alt={book.title || `Libro ${idx + 1}`} />
                            ) : (
                              <span>📖</span>
                            )}
                          </div>
                          <label className="btn-upload-book-cover">
                            {uploadingBookCoverIdx === idx ? 'Subiendo...' : '📷 Portada'}
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => handleBookCoverUpload(e, idx)}
                            />
                          </label>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div className="form-grid-2">
                            <div className="mercado-input-group">
                              <label>Título del Libro *</label>
                              <input
                                type="text"
                                value={book.title}
                                onChange={(e) => handleUpdateIncludedBook(idx, 'title', e.target.value)}
                                placeholder={`Ej: Libro ${idx + 1} de la Saga`}
                              />
                            </div>

                            <div className="mercado-input-group">
                              <label>Autor / Adaptador</label>
                              <input
                                type="text"
                                value={book.author || ''}
                                onChange={(e) => handleUpdateIncludedBook(idx, 'author', e.target.value)}
                                placeholder="Tecno Volckánica"
                              />
                            </div>
                          </div>

                          <div className="form-grid-3">
                            <div className="mercado-input-group">
                              <label>Páginas</label>
                              <input
                                type="number"
                                min="1"
                                value={book.pages || ''}
                                onChange={(e) => handleUpdateIncludedBook(idx, 'pages', e.target.value ? parseInt(e.target.value, 10) : undefined)}
                                placeholder="Ej: 48"
                              />
                            </div>

                            <div className="mercado-input-group">
                              <label>Tema de Portada 3D</label>
                              <select
                                value={book.coverTheme || 'amber'}
                                onChange={(e) => handleUpdateIncludedBook(idx, 'coverTheme', e.target.value)}
                              >
                                <option value="amber">🟠 Ámbar</option>
                                <option value="cyan">🔵 Cian</option>
                                <option value="emerald">🟢 Esmeralda</option>
                                <option value="purple">🟣 Púrpura</option>
                                <option value="ruby">🔴 Rubí</option>
                              </select>
                            </div>

                            <div className="mercado-input-group">
                              <label>URL Portada (Opcional)</label>
                              <input
                                type="text"
                                value={book.image || ''}
                                onChange={(e) => handleUpdateIncludedBook(idx, 'image', e.target.value)}
                                placeholder="https://..."
                              />
                            </div>
                          </div>

                          <div className="mercado-input-group">
                            <label>Sinopsis / Argumento Breve</label>
                            <textarea
                              rows={2}
                              value={book.description || ''}
                              onChange={(e) => handleUpdateIncludedBook(idx, 'description', e.target.value)}
                              placeholder="Breve resumen del libro para la ficha técnica..."
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECCIÓN 4: Características y Beneficios del Pack */}
              <div className="modal-section-box">
                <h4 className="modal-section-title">
                  <span>✨</span> 4. Beneficios y Características de la Colección
                </h4>
                <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '4px 0 12px 0' }}>
                  Elementos descriptivos que destacan la colección (ej: 5 libros en pasta dura, glosario, caja conmemorativa). Cada uno se mostrará con un chip de color distintivo en la tienda.
                </p>

                <div className="collection-features-editor">
                  {(editingCollection.features || []).map((feat, fIdx) => {
                    const colorStyles = [
                      { bg: '#f0f9ff', color: '#0369a1', border: '#bae6fd' },
                      { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
                      { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
                      { bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
                      { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
                      { bg: '#f0fdfa', color: '#0f766e', border: '#99f6e4' }
                    ];
                    const activeColor = colorStyles[fIdx % colorStyles.length];

                    return (
                      <div key={fIdx} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <span 
                          style={{ 
                            width: '28px', 
                            height: '28px', 
                            borderRadius: '8px', 
                            background: activeColor.bg, 
                            border: `1px solid ${activeColor.border}`, 
                            color: activeColor.color, 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            fontWeight: 800, 
                            fontSize: '0.8rem',
                            flexShrink: 0
                          }}
                        >
                          {fIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={feat}
                          onChange={(e) => {
                            const nextFeats = [...(editingCollection.features || [])];
                            nextFeats[fIdx] = e.target.value;
                            setEditingCollection({ ...editingCollection, features: nextFeats });
                          }}
                          placeholder="Ej: 5 Libros en pasta dura a todo color..."
                          style={{ flex: 1, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.86rem' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextFeats = (editingCollection.features || []).filter((_, i) => i !== fIdx);
                            setEditingCollection({ ...editingCollection, features: nextFeats });
                          }}
                          title="Eliminar característica"
                          style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '8px', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}

                  <div style={{ marginTop: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCollection({
                          ...editingCollection,
                          features: [...(editingCollection.features || []), '']
                        });
                      }}
                      style={{ background: '#f8fafc', border: '1px dashed #94a3b8', color: '#0f172a', fontWeight: 700, padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', width: '100%', fontSize: '0.86rem' }}
                    >
                      ＋ Agregar Otra Característica
                    </button>
                  </div>

                  {/* Sugerencias Rápidas / Presets con 1 Clic */}
                  <div style={{ marginTop: '14px', background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 750, color: '#475569', display: 'block', marginBottom: '8px' }}>
                      💡 Sugerencias descriptivas (haz clic para agregar al instante):
                    </span>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[
                        '5 Libros en pasta dura a todo color',
                        'Caja conmemorativa de colección',
                        'Glosario pedagógico y mapa cosmológico desplegable',
                        'Guías pedagógicas transversales de literatura y cosmovisión',
                        'Edición especial de lujo con encuadernación cosida'
                      ].map((sug, sIdx) => {
                        const isAdded = (editingCollection.features || []).includes(sug);
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => {
                              if (!isAdded) {
                                setEditingCollection({
                                  ...editingCollection,
                                  features: [...(editingCollection.features || []).filter(f => f.trim().length > 0), sug]
                                });
                              }
                            }}
                            disabled={isAdded}
                            style={{
                              background: isAdded ? '#f1f5f9' : '#ffffff',
                              border: isAdded ? '1px solid #e2e8f0' : '1px solid #cbd5e1',
                              color: isAdded ? '#94a3b8' : '#0369a1',
                              padding: '5px 10px',
                              borderRadius: '20px',
                              fontSize: '0.76rem',
                              fontWeight: 650,
                              cursor: isAdded ? 'default' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            {isAdded ? '✓ Incluido' : `＋ ${sug}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer de Acciones del Modal */}
            <div className="admin-modal-footer">
              <button 
                type="button" 
                className="btn-mercado-secondary"
                onClick={() => setIsCollectionModalOpen(false)}
              >
                Cancelar
              </button>
              <button 
                type="button" 
                className="btn-mercado-primary"
                onClick={handleSaveCollection}
              >
                💾 Guardar Colección
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL DE CREAR / EDITAR DEPARTAMENTO */}
      {isDepartmentModalOpen && editingDepartment && (
        <div className="admin-modal-overlay animate-fade-in" onClick={() => setIsDepartmentModalOpen(false)}>
          <div 
            className="admin-mercado-modal animate-scale-up" 
            onClick={(e) => e.stopPropagation()} 
            style={{ maxWidth: '600px' }}
          >
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className="modal-title-icon">{editingDepartment.icon || '🗂️'}</span>
                <div>
                  <h3 className="admin-modal-title">
                    {originalDepartmentId ? 'Editar Departamento' : 'Nuevo Departamento / Categoría'}
                  </h3>
                  <span className="admin-modal-subtitle">
                    Configura el nombre, emoji identificador y descripción del departamento
                  </span>
                </div>
              </div>
              <button 
                type="button" 
                className="admin-modal-close"
                onClick={() => setIsDepartmentModalOpen(false)}
                title="Cerrar modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDepartment}>
              <div className="admin-modal-body-scroll" style={{ maxHeight: '70vh' }}>
                <div className="modal-section-box">
                  <h4 className="modal-section-title">
                    <span>🎨</span> Icono / Emoji Representativo
                  </h4>

                  <div className="admin-emoji-picker-container">
                    <div className="form-grid-2">
                      <div className="mercado-input-group">
                        <label>Emoji seleccionado</label>
                        <input
                          type="text"
                          value={editingDepartment.icon}
                          onChange={(e) => setEditingDepartment({ ...editingDepartment, icon: e.target.value })}
                          placeholder="Ej: 📚"
                          style={{ fontSize: '1.4rem', textAlign: 'center', fontWeight: 'bold' }}
                          maxLength={4}
                          required
                        />
                      </div>
                      <div className="mercado-input-group">
                        <label>Vista previa visual</label>
                        <div style={{ height: '44px', display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', padding: '0 12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                          <span style={{ fontSize: '1.6rem' }}>{editingDepartment.icon || '📦'}</span>
                          <span style={{ color: '#ffffff', fontWeight: 750, fontSize: '0.95rem' }}>
                            {editingDepartment.label || 'Nombre del Departamento'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <label style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '6px' }}>
                      O elige uno de los iconos sugeridos:
                    </label>
                    <div className="admin-emoji-preset-grid">
                      {['📚', '📖', '🎲', '♟️', '🎭', '🎴', '🚀', '🔬', '🎨', '🤖', '🧩', '🎵', '📐', '💻', '🎒', '🌿', '🧪', '🧬', '⚡', '🪐', '👑', '🦖', '🏺', '📝', '🧸', '🔍', '⭐', '🥇'].map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          className={`admin-emoji-preset-btn ${editingDepartment.icon === emoji ? 'active' : ''}`}
                          onClick={() => setEditingDepartment({ ...editingDepartment, icon: emoji })}
                          title={`Elegir ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="modal-section-box">
                  <h4 className="modal-section-title">
                    <span>🏷️</span> Información y Nomenclatura
                  </h4>

                  <div className="mercado-input-group">
                    <label>Nombre del Departamento / Categoría *</label>
                    <input
                      type="text"
                      value={editingDepartment.label}
                      onChange={(e) => {
                        const newLabel = e.target.value;
                        const update: Partial<MercadoCategory> = { label: newLabel };
                        if (!originalDepartmentId) {
                          update.id = newLabel
                            .toLowerCase()
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/[^a-z0-9]/g, "-")
                            .replace(/-+/g, "-");
                        }
                        setEditingDepartment({ ...editingDepartment, ...update });
                      }}
                      placeholder="Ej: Robótica Educativa & Programación"
                      required
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>
                      Identificador Técnico (Slug) *
                      <small style={{ color: '#94a3b8', marginLeft: '6px', fontWeight: 400 }}>
                        (Se usa para filtrados URL y relaciones de productos)
                      </small>
                    </label>
                    <input
                      type="text"
                      value={editingDepartment.id}
                      onChange={(e) => setEditingDepartment({ ...editingDepartment, id: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-') })}
                      placeholder="Ej: robotica-educativa"
                      required
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>Descripción Pedagógica (Opcional)</label>
                    <textarea
                      rows={2}
                      value={editingDepartment.description || ''}
                      onChange={(e) => setEditingDepartment({ ...editingDepartment, description: e.target.value })}
                      placeholder="Breve explicación de los materiales que integran este departamento..."
                    />
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button 
                  type="button" 
                  className="btn-mercado-secondary"
                  onClick={() => setIsDepartmentModalOpen(false)}
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="btn-mercado-primary"
                >
                  💾 Guardar Departamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL DE CONFIRMACIÓN / REASIGNACIÓN AL ELIMINAR DEPARTAMENTO */}
      {departmentToDelete && (
        <div className="admin-modal-overlay animate-fade-in" onClick={() => setDepartmentToDelete(null)}>
          <div 
            className="admin-mercado-modal animate-scale-up" 
            onClick={(e) => e.stopPropagation()} 
            style={{ maxWidth: '540px' }}
          >
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className="modal-title-icon">🗑️</span>
                <div>
                  <h3 className="admin-modal-title">Eliminar Departamento</h3>
                  <span className="admin-modal-subtitle">
                    {departmentToDelete.icon} {departmentToDelete.label}
                  </span>
                </div>
              </div>
              <button 
                type="button" 
                className="admin-modal-close"
                onClick={() => setDepartmentToDelete(null)}
                title="Cerrar modal"
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {(() => {
                const assignedCount = products.filter(p => p.category === departmentToDelete.id).length;
                const otherDepartments = departments.filter(d => d.id !== departmentToDelete.id);

                if (assignedCount > 0) {
                  return (
                    <div className="admin-delete-reassign-box">
                      <strong>⚠️ Este departamento tiene {assignedCount} producto(s) asociado(s)</strong>
                      <p>
                        Para evitar que los productos queden sin departamento en tu tienda, selecciona a qué categoría deseas reasignarlos:
                      </p>

                      {otherDepartments.length > 0 && (
                        <div className="mercado-input-group" style={{ marginTop: '4px' }}>
                          <label style={{ color: '#ffffff', fontWeight: 700 }}>Reasignar productos a:</label>
                          <select
                            value={reassignCategoryTo}
                            onChange={(e) => setReassignCategoryTo(e.target.value)}
                            style={{ background: '#0f172a', color: '#ffffff' }}
                          >
                            {otherDepartments.map(d => (
                              <option key={d.id} value={d.id}>
                                {d.icon} {d.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
                        {otherDepartments.length > 0 && (
                          <button
                            type="button"
                            className="btn-mercado-primary"
                            onClick={() => handleConfirmDeleteDepartment(true)}
                            style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', border: 'none' }}
                          >
                            ✓ Reasignar {assignedCount} productos y Eliminar
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-mercado-clear"
                          onClick={() => handleConfirmDeleteDepartment(false)}
                        >
                          Eliminar de todos modos (sin reasignar)
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div>
                    <p style={{ color: '#e2e8f0', fontSize: '0.95rem', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                      ¿Confirmas que deseas eliminar el departamento <strong>"{departmentToDelete.label}"</strong>? Esta categoría ya no aparecerá en el menú vertical ni en los filtros del Mercado.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                      <button
                        type="button"
                        className="btn-mercado-secondary"
                        onClick={() => setDepartmentToDelete(null)}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn-mercado-clear"
                        onClick={() => handleConfirmDeleteDepartment(false)}
                      >
                        🗑️ Sí, Eliminar Departamento
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Notificación Toast de Sincronización Inmediata */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
          color: '#ffffff',
          padding: '12px 22px',
          borderRadius: '10px',
          boxShadow: '0 8px 24px rgba(5, 150, 105, 0.45)',
          fontWeight: 750,
          fontSize: '0.92rem',
          zIndex: 999999,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>☁️</span>
          <span>{toastMessage}</span>
        </div>
      )}
      {/* ==============================================================
          PANEL VERTICAL EMERGENTE (Ajustes de Tienda y Categorías)
          ============================================================== */}
      {isSettingsDrawerOpen && (
        <div 
          className="admin-settings-drawer-overlay animate-fade-in"
          onClick={() => setIsSettingsDrawerOpen(false)}
        >
          <div 
            className="admin-settings-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Panel de Ajustes y Categorías"
          >
            {/* Header del Panel Lateral */}
            <div className="admin-drawer-header">
              <div className="admin-drawer-title-group">
                <div className="admin-drawer-icon-wrap">
                  <span>⚙️</span>
                </div>
                <div>
                  <h3 className="admin-drawer-title">Configuración & Categorías</h3>
                  <p className="admin-drawer-subtitle">Departamentos, avisos generales y pasarela de pago</p>
                </div>
              </div>
              <button 
                type="button" 
                className="admin-drawer-close-btn"
                onClick={() => setIsSettingsDrawerOpen(false)}
                title="Cerrar panel lateral"
              >
                ✕
              </button>
            </div>

            {/* Pestañas internas del Drawer */}
            <div className="admin-drawer-tabs">
              <button
                type="button"
                className={`admin-drawer-tab-btn ${drawerActiveTab === 'categorias' ? 'active' : ''}`}
                onClick={() => {
                  soundEffects.playClick();
                  setDrawerActiveTab('categorias');
                }}
              >
                <span>🗂️ Categorías</span>
                <span className="drawer-tab-count">{departments.length}</span>
              </button>
              <button
                type="button"
                className={`admin-drawer-tab-btn ${drawerActiveTab === 'general' ? 'active' : ''}`}
                onClick={() => {
                  soundEffects.playClick();
                  setDrawerActiveTab('general');
                }}
              >
                <span>📢 Anuncios & WhatsApp</span>
              </button>
              <button
                type="button"
                className={`admin-drawer-tab-btn ${drawerActiveTab === 'pagos' ? 'active' : ''}`}
                onClick={() => {
                  soundEffects.playClick();
                  setDrawerActiveTab('pagos');
                }}
              >
                <span>💳 Pagos Recurrente</span>
              </button>
            </div>

            {/* Contenido scrollable del Drawer */}
            <div className="admin-drawer-body">
              {drawerActiveTab === 'categorias' && (
                <div className="drawer-config-section">
                  <div className="drawer-categories-toolbar">
                    <div>
                      <h4 className="drawer-config-title">
                        <span>🗂️</span> Departamentos del Catálogo
                      </h4>
                      <p className="drawer-config-desc">
                        Organiza o crea nuevas categorías de productos para el catálogo y menú.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-mercado-secondary"
                        onClick={handleRestoreDefaultDepartments}
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        title="Restaurar departamentos base"
                      >
                        ♻️ Base
                      </button>
                      <button
                        type="button"
                        className="btn-mercado-primary"
                        onClick={handleOpenNewDepartment}
                        style={{ padding: '6px 14px', fontSize: '0.82rem' }}
                      >
                        ＋ Nueva
                      </button>
                    </div>
                  </div>

                  {departments.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 10px', color: '#94a3b8' }}>
                      <span style={{ fontSize: '2rem', display: 'block', marginBottom: '8px' }}>🗂️</span>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>Sin categorías configuradas.</p>
                      <button
                        type="button"
                        className="btn-mercado-primary"
                        onClick={handleOpenNewDepartment}
                        style={{ marginTop: '12px' }}
                      >
                        Crear Primer Departamento
                      </button>
                    </div>
                  ) : (
                    <div className="drawer-categories-list">
                      {departments.map((dept, idx) => {
                        const count = products.filter(p => p.category === dept.id).length;
                        const canMoveUp = idx > 0;
                        const canMoveDown = idx < departments.length - 1;

                        return (
                          <div key={dept.id} className="drawer-dept-card">
                            <div className="drawer-dept-info">
                              <div className="drawer-dept-icon">
                                <span>{dept.icon}</span>
                              </div>
                              <div className="drawer-dept-texts">
                                <div className="drawer-dept-title-row">
                                  <h5 className="drawer-dept-title">{dept.label}</h5>
                                  <span style={{
                                    fontSize: '0.7rem',
                                    color: '#38bdf8',
                                    background: 'rgba(56, 189, 248, 0.15)',
                                    padding: '1px 5px',
                                    borderRadius: '4px',
                                    fontWeight: 700
                                  }}>
                                    #{idx + 1}
                                  </span>
                                </div>
                                <div className="drawer-dept-meta">
                                  <span>ID: {dept.id}</span>
                                  <span>•</span>
                                  <span style={{ color: count > 0 ? '#34d399' : '#94a3b8', fontWeight: 600 }}>
                                    {count} {count === 1 ? 'producto' : 'productos'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="drawer-dept-actions">
                              <button
                                type="button"
                                className="btn-card-icon"
                                onClick={() => handleMoveDepartment(dept.id, -1)}
                                disabled={!canMoveUp}
                                title="Subir orden"
                                style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                              >
                                ⬆️
                              </button>
                              <button
                                type="button"
                                className="btn-card-icon"
                                onClick={() => handleMoveDepartment(dept.id, 1)}
                                disabled={!canMoveDown}
                                title="Bajar orden"
                                style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                              >
                                ⬇️
                              </button>
                              <button
                                type="button"
                                className="btn-card-icon"
                                onClick={() => handleOpenEditDepartment(dept)}
                                title="Editar categoría"
                                style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                className="btn-card-icon danger"
                                onClick={() => handlePromptDeleteDepartment(dept)}
                                title="Eliminar categoría"
                                style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {drawerActiveTab === 'general' && (
                <div className="drawer-config-section">
                  <div>
                    <h4 className="drawer-config-title">
                      <span>📢</span> Anuncio Superior y Contacto
                    </h4>
                    <p className="drawer-config-desc">
                      Personaliza el cintillo promocional y el canal de asesoría y pedidos.
                    </p>
                  </div>

                  <div className="mercado-input-group">
                    <label>Cintillo de Anuncio Superior (Promociones / Avisos)</label>
                    <textarea
                      rows={3}
                      value={mercadoConfig.announcement || ''}
                      onChange={(e) => updateMercadoConfig('announcement', e.target.value)}
                      placeholder="Ej: Envíos a todo el país en 24-48 hrs · Descuentos por volumen para colegios y docentes"
                    />
                  </div>

                  <div className="mercado-input-group">
                    <label>WhatsApp Oficial de Pedidos (Código de país sin +)</label>
                    <input
                      type="text"
                      value={mercadoConfig.whatsappPhone || ''}
                      onChange={(e) => updateMercadoConfig('whatsappPhone', e.target.value)}
                      placeholder="Ej: 50246741239"
                    />
                    <small style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '4px' }}>
                      A este número se dirigirán los botones de "Comprar Ya en WhatsApp" del catálogo.
                    </small>
                  </div>
                </div>
              )}

              {drawerActiveTab === 'pagos' && (
                <div className="drawer-config-section">
                  <div>
                    <h4 className="drawer-config-title">
                      <span>💳</span> Pasarela de Pago (Recurrente)
                    </h4>
                    <p className="drawer-config-desc">
                      Configura las llaves API para cobro con tarjeta de crédito/débito y transferencias.
                    </p>
                  </div>

                  <div className="mercado-input-group">
                    <label>Clave Secreta (X-SECRET-KEY)</label>
                    <input
                      type="password"
                      value={mercadoConfig.recurrenteSecretKey || ''}
                      onChange={(e) => updateMercadoConfig('recurrenteSecretKey', e.target.value)}
                      placeholder="Dejar en blanco para usar la clave Live predeterminada"
                    />
                    <small style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '4px' }}>
                      Utilizada para crear los checkouts con tarjeta y ACH. Si está vacía, se utiliza automáticamente la llave Live activa.
                    </small>
                  </div>

                  <div className="mercado-input-group">
                    <label>Clave Pública / Test (Opcional)</label>
                    <input
                      type="text"
                      value={mercadoConfig.recurrentePublicKey || ''}
                      onChange={(e) => updateMercadoConfig('recurrentePublicKey', e.target.value)}
                      placeholder="Ej: sk_test_..."
                    />
                  </div>

                  <div style={{
                    background: 'rgba(2, 132, 199, 0.1)',
                    border: '1px solid rgba(2, 132, 199, 0.3)',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    fontSize: '0.8rem',
                    color: '#93c5fd',
                    lineHeight: '1.4'
                  }}>
                    💡 Recurrente permite procesar pagos mediante tarjetas Visa/Mastercard y transferencias ACH en Guatemala.
                  </div>
                </div>
              )}
            </div>

            {/* Footer con Guardado */}
            <div className="admin-drawer-footer">
              <button
                type="button"
                className="btn-drawer-close"
                onClick={() => setIsSettingsDrawerOpen(false)}
              >
                Cerrar
              </button>
              <button
                type="button"
                className="btn-drawer-save"
                onClick={async () => {
                  await handleSaveAll();
                  setIsSettingsDrawerOpen(false);
                }}
                disabled={saving}
              >
                {saving ? '⏳ Guardando...' : '💾 Guardar y Aplicar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Opcional de Autenticación con Google */}
      <AdminLoginModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        onSuccess={() => setIsAuthModalOpen(false)} 
      />
      </div>
    </div>
  );
}
