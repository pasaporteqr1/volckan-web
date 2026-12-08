import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import StoreTopBar from '../components/StoreTopBar';
import { useStoreConfig } from '../context/StoreConfigContext';
import { useAuth, isAuthorizedAdmin } from '../context/AuthContext';
import { 
  DEFAULT_MERCADO_PRODUCTS,
  DEFAULT_BOOK_COLLECTIONS,
  DEFAULT_MERCADO_DEPARTMENTS,
  PRODUCT_TYPE_META,
  OCCASION_FILTERS,
  getCollectionBooks,
  isImpresionesCategory,
  getCategorySubcategories,
  type ProductTypeKey,
  type MercadoProduct,
  type BookCollection,
  type BookCollectionItem,
  type MercadoCategory
} from '../data/mercadoData';
import KindleBookCover from '../components/mercado/KindleBookCover';
import KindleBookCard from '../components/mercado/KindleBookCard';
import KindleCollectionsView from '../components/mercado/KindleCollectionsView';
import ProductShareModal from '../components/mercado/ProductShareModal';
import BookCollectionModal from '../components/mercado/BookCollectionModal';
import { soundEffects } from '../utils/soundEffects';
import { CONTACT } from '../constants';
import './StorePage.css';

export interface CartItem {
  product: MercadoProduct;
  quantity: number;
}

const CART_STORAGE_KEY = 'mercado_cart_v1';

export default function StorePage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const canEditProducts = useMemo(() => {
    try {
      return Boolean(isAuthorizedAdmin(currentUser?.email) || localStorage.getItem('volckan_admin_mode') === '1');
    } catch {
      return Boolean(isAuthorizedAdmin(currentUser?.email));
    }
  }, [currentUser]);

  const handleEditProductFromSheet = (prod: MercadoProduct) => {
    soundEffects.playClick();
    setSelectedProduct(null);
    navigate(`/admin?edit=${encodeURIComponent(prod.id)}`);
  };

  const { 
    products: rawProducts, 
    collections: allCollections, 
    categories: storeCategories, 
    storeConfig: mercadoConfig,
    loading: storeLoading
  } = useStoreConfig();

  // Solo mostrar productos activos (ocultar borradores o deshabilitados desde el panel)
  const allProducts = useMemo(
    () => rawProducts.filter(p => p.isActive !== false),
    [rawProducts]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating' | 'sold'>('featured');
  
  // Parámetros de ruta y consulta para enlaces únicos directos
  const [searchParams] = useSearchParams();
  const { productId: routeProductId } = useParams<{ productId?: string }>();

  // Detalle de Producto Modal
  const [selectedProduct, setSelectedProduct] = useState<MercadoProduct | null>(null);
  const [detailQuantity, setDetailQuantity] = useState<number>(1);

  // Estado del Modal de Compartir
  const [shareItem, setShareItem] = useState<{ product?: MercadoProduct; collection?: BookCollection } | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  // Carrito de compras
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [confirmClearCart, setConfirmClearCart] = useState<boolean>(false);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  
  // Estado del Menú Vertical Desplegable (Desktop y Móvil)
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mercado_sidebar_open') !== 'false';
    } catch {
      return true;
    }
  });
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const toggleSidebar = () => {
    soundEffects.playClick();
    setIsSidebarOpen(prev => {
      const next = !prev;
      try {
        localStorage.setItem('mercado_sidebar_open', String(next));
      } catch {}
      return next;
    });
  };

  // Guardar carrito
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignorar errores en modo incógnito
    }
  }, [cartItems]);

  // Manejador tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedProduct(null);
        setIsCartDrawerOpen(false);
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Efecto para abrir automáticamente producto o colección desde el enlace único directo
  useEffect(() => {
    const pId = routeProductId || searchParams.get('p') || searchParams.get('producto');
    const cId = searchParams.get('c') || searchParams.get('coleccion');

    if (pId && allProducts.length > 0) {
      const foundProd = allProducts.find(p => p.id === pId);
      if (foundProd) {
        setSelectedProduct(foundProd);
        setDetailQuantity(1);
        document.title = `${foundProd.title} | volckan.mercado`;
        return;
      }
      if (allCollections.length > 0) {
        const foundCol = allCollections.find(c => c.id === pId || `bundle-${c.id}` === pId);
        if (foundCol) {
          setSelectedCategory('colecciones');
          setTimeout(() => {
            const el = document.getElementById(`collection-${foundCol.id}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 200);
          document.title = `${foundCol.title} | volckan.mercado`;
          return;
        }
      }
    }

    if (cId && allCollections.length > 0) {
      const foundCol = allCollections.find(c => c.id === cId);
      if (foundCol) {
        setSelectedCategory('colecciones');
        setTimeout(() => {
          const el = document.getElementById(`collection-${foundCol.id}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
        document.title = `${foundCol.title} | volckan.mercado`;
      }
    }
  }, [routeProductId, searchParams, allProducts, allCollections]);

  // Sincronizar URL del navegador cuando se abre o cierra la vista previa del producto (manteniendo el hash)
  useEffect(() => {
    if (selectedProduct) {
      document.title = `${selectedProduct.title} | volckan.mercado`;
      const hash = window.location.hash || '#/';
      const [path, queryString] = hash.split('?');
      const params = new URLSearchParams(queryString || '');
      if (params.get('p') !== selectedProduct.id) {
        params.set('p', selectedProduct.id);
        const newHash = `${path}?${params.toString()}`;
        if (window.location.hash !== newHash) {
          window.history.replaceState(null, '', newHash);
        }
      }
    } else {
      document.title = 'volckan.mercado | Mercado Multiproducto';
      const hash = window.location.hash || '#/';
      if (hash.includes('p=')) {
        const [path, queryString] = hash.split('?');
        const params = new URLSearchParams(queryString || '');
        params.delete('p');
        const remaining = params.toString();
        const newHash = remaining ? `${path}?${remaining}` : path;
        window.history.replaceState(null, '', newHash);
      }
    }
  }, [selectedProduct]);

  const handleOpenShareProduct = (prod: MercadoProduct) => {
    soundEffects.playClick();
    setShareItem({ product: prod });
    setIsShareModalOpen(true);
  };

  const handleOpenShareCollection = (col: BookCollection) => {
    soundEffects.playClick();
    setShareItem({ collection: col });
    setIsShareModalOpen(true);
  };

  // Total de items en carrito
  const totalCartCount = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.quantity, 0);
  }, [cartItems]);

  // Total precio en Quetzales
  const totalCartPrice = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  }, [cartItems]);

  // Ahorro total estimado
  const totalSavings = useMemo(() => {
    return cartItems.reduce((acc, item) => {
      const orig = item.product.originalPrice || item.product.price;
      return acc + (orig - item.product.price) * item.quantity;
    }, 0);
  }, [cartItems]);

  // Verificar si un producto pertenece a una colección que solo se vende en paquete completo
  const isOnlySoldAsPack = (product: MercadoProduct): boolean => {
    if (product.onlySoldAsPack) return true;
    if (product.collectionId) {
      const col = allCollections.find(c => c.id === product.collectionId);
      return Boolean(col?.onlySoldAsPack);
    }
    return false;
  };

  // Agregar al carrito
  const handleAddToCart = (product: MercadoProduct, qty = 1) => {
    soundEffects.playClick();

    // Si el libro pertenece a una colección exclusiva de pack completo, agregar el pack completo
    if (isOnlySoldAsPack(product) && product.collectionId) {
      const col = allCollections.find(c => c.id === product.collectionId);
      if (col) {
        const books = getCollectionBooks(col, allProducts, allCollections);
        handleAddCollectionToCart(col, books);
        return;
      }
    }

    setCartItems(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + qty }
            : item
        );
      }
      return [...prev, { product, quantity: qty }];
    });

    setAddedNotice(`¡${product.title} añadido al carrito!`);
    setTimeout(() => {
      setAddedNotice(null);
    }, 2400);
  };

  // Agregar un tomo individual de una colección educativa al carrito
  const handleAddSingleVolumeToCart = (parentProduct: MercadoProduct, volume: BookCollectionItem, volumeIndex: number) => {
    const volCount = Math.max(1, parentProduct.bookCollectionItems?.length || 1);
    const unitPrice = volume.individualPrice && volume.individualPrice > 0
      ? volume.individualPrice
      : Math.round((parentProduct.price / volCount) * 100) / 100;

    const singleVolumeProduct: MercadoProduct = {
      ...parentProduct,
      id: `${parentProduct.id}-tomo-${volumeIndex + 1}`,
      title: `${parentProduct.title} · Tomo ${volumeIndex + 1}: ${volume.title}`,
      price: unitPrice,
      originalPrice: undefined,
      image: volume.image || parentProduct.image,
      badge: `TOMO ${volumeIndex + 1}`,
      isBookCollection: false,
      onlySoldAsPack: false
    };

    handleAddToCart(singleVolumeProduct, 1);
  };

  // Leer parámetros URL para enlace directo desde el Home
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get('cat');
      const sub = params.get('sub');
      if (cat) setSelectedCategory(cat);
      if (sub === 'colecciones') setSelectedCategory('colecciones');
    } catch {
      // Ignorar errores de URL
    }
  }, []);

  // Agregar colección completa al carrito con fanfarria de éxito y precio de paquete con descuento
  const handleAddCollectionToCart = (collection: BookCollection, books: MercadoProduct[]) => {
    soundEffects.playSuccessFanfare();
    const bundleProduct: MercadoProduct = {
      id: `bundle-${collection.id}`,
      title: `Suite: ${collection.title} (${books.length} Módulos/Dispositivos)`,
      category: 'software',
      categoryLabel: 'Suite Tecnológica Empresarial',
      price: collection.price,
      originalPrice: collection.originalPrice,
      currency: collection.currency || 'Q',
      rating: collection.rating,
      reviewsCount: collection.reviewsCount,
      soldCount: collection.soldCount,
      deliveryTime: 'Implementación y entrega en 24 a 48 hrs',
      description: collection.description,
      longDescription: `${collection.subtitle}. Incluye los módulos: ${books.map(b => b.title).join(', ')}.`,
      badge: collection.badge || 'SUITE INTEGRAL',
      icon: '📦',
      image: collection.image || books[0]?.image,
      gradeOrAge: collection.gradeOrAge,
      features: collection.features,
      contents: collection.features || books.map(b => `1x ${b.title}`),
      featured: true,
      inStock: true
    };

    setCartItems(prev => {
      const existing = prev.find(item => item.product.id === bundleProduct.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === bundleProduct.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product: bundleProduct, quantity: 1 }];
    });

    setAddedNotice(`¡Colección "${collection.title}" añadida con precio especial de Q ${collection.price.toFixed(2)} (Ahorras Q ${(collection.originalPrice - collection.price).toFixed(2)})!`);
    setTimeout(() => {
      setAddedNotice(null);
    }, 3500);
  };

  // Modificar cantidad en carrito
  const handleUpdateQuantity = (productId: string, delta: number) => {
    soundEffects.playClick();
    setCartItems(prev => {
      return prev
        .map(item => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null);
    });
  };

  // Eliminar del carrito
  const handleRemoveFromCart = (productId: string) => {
    soundEffects.playClick();
    setCartItems(prev => prev.filter(item => item.product.id !== productId));
  };

  // Limpiar carrito (sin window.confirm nativo)
  const handleClearCart = () => {
    if (!confirmClearCart) {
      soundEffects.playClick();
      setConfirmClearCart(true);
      return;
    }
    soundEffects.playClick();
    setCartItems([]);
    setConfirmClearCart(false);
  };

  // Generar enlace WhatsApp para pedido
  const getWhatsAppOrderUrl = () => {
    const lines = [
      '¡Hola Tecno Volckánica! 👋',
      'Quiero solicitar una cotización / pedido en volckan.mercado:',
      '',
      ...cartItems.map(item => `• ${item.quantity}x ${item.product.title} (Q ${(item.product.price * item.quantity).toFixed(2)})`),
      '',
      `📦 Total Estimado: Q ${totalCartPrice.toFixed(2)}`,
      totalSavings > 0 ? `🎉 Ahorro aplicado: Q ${totalSavings.toFixed(2)}` : '',
      '',
      '¿Podrían confirmarme la disponibilidad, opciones de facturación y tiempos de entrega? ¡Muchas gracias!'
    ].filter(Boolean);

    const message = encodeURIComponent(lines.join('\n'));
    const phone = mercadoConfig.whatsappPhone || CONTACT.whatsappPhone || '50246741239';
    return `https://wa.me/${phone}?text=${message}`;
  };

  // Enlace WhatsApp para un producto individual
  const getSingleProductWhatsAppUrl = (product: MercadoProduct, qty = 1) => {
    const lines = [
      '¡Hola Tecno Volckánica! 👋',
      `Me interesa adquirir / cotizar la siguiente solución de Volckan:`,
      `• ${qty}x ${product.title} (Q ${(product.price * qty).toFixed(2)})`,
      `Categoría: ${product.categoryLabel}`,
      '',
      '¿Podrían brindarme asesoría técnica y detalles de implementación? ¡Gracias!'
    ];
    const message = encodeURIComponent(lines.join('\n'));
    const phone = mercadoConfig.whatsappPhone || CONTACT.whatsappPhone || '50246741239';
    return `https://wa.me/${phone}?text=${message}`;
  };

  const getModalCollectionWhatsAppUrl = (col: BookCollection, books: MercadoProduct[]) => {
    const lines = [
      '¡Hola Tecno Volckánica! 👋',
      `Me interesa adquirir el siguiente paquete / suite tecnológica:`,
      `📦 *${col.title}* (${col.subtitle})`,
      `• Precio Especial: ${col.currency} ${col.price.toFixed(2)} (Ahorro de ${col.currency} ${(col.originalPrice - col.price).toFixed(2)})`,
      `• Módulos incluidos (${books.length}):`,
      ...books.map((b, i) => `   ${i + 1}. ${b.title}`),
      '',
      '¿Podrían darme más información para coordinar la activación? ¡Muchas gracias!'
    ];
    const message = encodeURIComponent(lines.join('\n'));
    const phone = mercadoConfig.whatsappPhone || CONTACT.whatsappPhone || '50246741239';
    return `https://wa.me/${phone}?text=${message}`;
  };

  const [filterBadge, setFilterBadge] = useState<'all' | 'offers' | 'bestsellers'>('all');
  const [selectedOccasion, setSelectedOccasion] = useState<string>('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});

  const toggleCatExpanded = (catId: string) => {
    setExpandedCats(prev => ({ ...prev, [catId]: !prev[catId] }));
  };

  // Departamentos y Categorías activas (excluyendo categorías ocultas desde el Admin)
  const hiddenCategoryIds = useMemo(() => {
    const rawCategories: MercadoCategory[] = (storeCategories && Array.isArray(storeCategories) && storeCategories.length > 0)
      ? storeCategories
      : DEFAULT_MERCADO_DEPARTMENTS;
    return new Set(rawCategories.filter(c => c.hidden).map(c => c.id));
  }, [storeCategories]);

  const categories = useMemo(() => {
    const rawCategories: MercadoCategory[] = (storeCategories && Array.isArray(storeCategories) && storeCategories.length > 0)
      ? [...storeCategories].sort((a, b) => (a.order || 0) - (b.order || 0))
      : DEFAULT_MERCADO_DEPARTMENTS;

    const filtered = rawCategories.filter(c => c.id !== 'tarjetas' && !c.hidden);

    return [
      { id: 'todos', label: 'Todo el Catálogo', icon: '⚡' },
      ...filtered
    ];
  }, [storeCategories]);

  // Productos visibles públicamente (excluye productos de categorías ocultas)
  const visibleProducts = useMemo(() => {
    if (hiddenCategoryIds.size === 0) return allProducts;
    return allProducts.filter(p => !hiddenCategoryIds.has(p.category));
  }, [allProducts, hiddenCategoryIds]);

  // Conteo de productos por categoría
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: visibleProducts.length };
    categories.forEach(cat => {
      if (isImpresionesCategory(cat)) {
        counts[cat.id] = visibleProducts.filter(p => p.category === cat.id || p.category === 'insumos' || p.category === 'tarjetas').length;
      } else if (cat.id !== 'todos') {
        counts[cat.id] = visibleProducts.filter(p => p.category === cat.id).length;
      }
    });
    return counts;
  }, [visibleProducts, categories]);

  const currentCatObj = useMemo(() => {
    return categories.find(c => c.id === selectedCategory);
  }, [categories, selectedCategory]);

  const isCollectionsActive = selectedCategory === 'colecciones';

  const activeCategoryDisplayLabel = isCollectionsActive
    ? 'Suites & Paquetes Empresariales'
    : (currentCatObj?.label || 'Todo el Catálogo');

  const activeCategoryDisplayIcon = isCollectionsActive
    ? '📦'
    : (currentCatObj?.icon || '✨');

  const activeCategoryItemCount = isCollectionsActive
    ? allCollections.length
    : (categoryCounts[selectedCategory] || visibleProducts.length);

  // Filtrado y ordenamiento de productos
  const filteredProducts = useMemo(() => {
    let list = visibleProducts;

    // Filtro por categoría y subcategoría
    if (selectedCategory !== 'todos') {
      if (isImpresionesCategory(currentCatObj)) {
        list = list.filter(p => p.category === selectedCategory || p.category === 'insumos' || p.category === 'tarjetas');
      } else {
        list = list.filter(p => p.category === selectedCategory);
      }
      if (selectedSubcategory) {
        list = list.filter(p => p.subcategory === selectedSubcategory);
      }
    }

    // Filtro por insignias / ofertas rápidas
    if (filterBadge === 'offers') {
      list = list.filter(p => p.originalPrice && p.originalPrice > p.price);
    } else if (filterBadge === 'bestsellers') {
      list = list.filter(p => p.badge?.includes('MÁS VENDIDO') || (p.soldCount && p.soldCount > 100));
    }

    // Filtro por ocasión / necesidad
    if (selectedOccasion) {
      list = list.filter(p => {
        if (p.occasionTags && p.occasionTags.includes(selectedOccasion)) return true;
        const text = `${p.title} ${p.description} ${p.gradeOrAge} ${p.deliveryTime || ''} ${p.categoryLabel}`.toLowerCase();
        if (selectedOccasion === 'regalo') return p.productType === 'artesania' || p.productType === 'alimento' || text.includes('regalo') || text.includes('artesanal');
        if (selectedOccasion === 'colegio') return p.productType === 'educativo' || text.includes('colegio') || text.includes('escolar') || text.includes('educativ');
        if (selectedOccasion === 'negocio') return p.productType === 'fisico' || p.productType === 'digital' || p.productType === 'impresion' || p.productType === 'servicio' || text.includes('empresa') || text.includes('negocio');
        if (selectedOccasion === 'inmediata') return text.includes('inmediat') || text.includes('24') || text.includes('hoy');
        return false;
      });
    }

    // Filtro por búsqueda
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q)) ||
        p.features.some(f => f.toLowerCase().includes(q))
      );
    }

    // Ordenamiento
    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'sold') return (b.soldCount || 0) - (a.soldCount || 0);
      // 'featured'
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [allProducts, selectedCategory, selectedSubcategory, selectedOccasion, currentCatObj, filterBadge, searchQuery, sortBy]);

  return (
    <div className="mercado-amazon-container animate-fade-in">
      {/* TopBar Limpio de la Tienda */}
      <StoreTopBar 
        slogan="Mercado Multiproducto · Tecnología, Impresión, Educación, Artesanía y Alimentos" 
      />

      {/* Cinta Informativa Superior Limpia y Minimalista */}
      {mercadoConfig.showPromoStrip !== false && (
        <div className="mercado-clean-announcement-bar">
          <div className="announcement-content">
            <span className="announcement-badge">⚡ Volckan</span>
            <span className="announcement-text">{mercadoConfig.announcement || 'Ecosistema Tecnológico Volckan · Implementación, Licencias y Soporte Técnico Especializado'}</span>
            <a 
              href={`https://wa.me/${mercadoConfig.whatsappPhone || '50246741239'}?text=${encodeURIComponent('Hola Tecno Volckánica, deseo información de sus aplicaciones y soluciones.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="announcement-link"
            >
              <span>Ventas & Asesoría: <strong>{mercadoConfig.whatsappPhone || '+502 4674-1239'}</strong></span>
            </a>
          </div>
        </div>
      )}

      {/* Barra de Búsqueda y Header Principal */}
      <header className="mercado-amazon-header">
        <div className="mercado-header-container">
          <div className="mercado-brand-section">
            <h1 className="mercado-store-logo">
              <span className="logo-cart-icon">🛒</span>
              <span className="logo-text">volckan<small>.mercado</small></span>
            </h1>
            <span className="mercado-tagline">Mercado Multiproducto · Todo en un solo lugar</span>
          </div>

          {/* Barra de Búsqueda Minimalista y Despejada */}
          <div className="mercado-amazon-search-box">
            <div className="search-category-select">
              <select 
                value={selectedCategory}
                onChange={(e) => {
                  soundEffects.playClick();
                  setSelectedCategory(e.target.value);
                }}
              >
                <option value="todos">Todos los Departamentos</option>
                <option value="colecciones">📦 Suites & Paquetes</option>
                {categories.filter(c => c.id !== 'todos').map(c => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
              <span className="select-arrow">▾</span>
            </div>

            <input 
              type="text" 
              placeholder="Buscar tecnología, carnets, libros, artesanías, alimentos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="amazon-search-input"
            />

            {searchQuery && (
              <button 
                type="button" 
                className="amazon-search-clear"
                onClick={() => setSearchQuery('')}
                title="Borrar búsqueda"
              >
                ✕
              </button>
            )}

            <button 
              type="button" 
              className="amazon-search-submit-btn"
              title="Buscar"
            >
              🔍
            </button>
          </div>

          {/* Acciones de Cabecera: Pedidos y Carrito */}
          <div className="mercado-header-actions">
            <button
              type="button"
              className="amazon-cart-btn"
              onClick={() => {
                soundEffects.playClick();
                setIsCartDrawerOpen(true);
              }}
              title="Abrir Carrito de Compras"
            >
              <div className="cart-icon-wrapper">
                <span className="cart-svg-icon">🛒</span>
                <span className="cart-count-badge">{totalCartCount}</span>
              </div>
              <div className="cart-btn-text">
                <span className="cart-text-sub">Carrito</span>
                <span className="cart-text-price">Q {totalCartPrice.toFixed(2)}</span>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Barra de Control de Navegación del Catálogo (Desktop & Móvil) */}
      <nav className="mercado-catalog-control-bar">
        <div className="catalog-control-inner">
          {/* Botón Desplegable para Desktop */}
          <button
            type="button"
            className={`btn-toggle-sidebar-desktop ${isSidebarOpen ? 'active' : ''}`}
            onClick={toggleSidebar}
            title={isSidebarOpen ? "Ocultar menú vertical de departamentos" : "Desplegar menú vertical de departamentos"}
          >
            <span className="toggle-icon">☰</span>
            <span className="toggle-label">{isSidebarOpen ? 'Ocultar Menú' : 'Ver Departamentos'}</span>
            <span className={`toggle-chevron ${isSidebarOpen ? 'open' : ''}`}>▾</span>
          </button>

          {/* Botón Desplegable Exclusivo para Móvil */}
          <button
            type="button"
            className="btn-mobile-dept-trigger"
            onClick={() => {
              soundEffects.playClick();
              setIsMobileDrawerOpen(true);
            }}
            title="Abrir departamentos y categorías"
          >
            <span className="btn-mobile-hamburger">☰</span>
            <span className="btn-mobile-icon">{activeCategoryDisplayIcon}</span>
            <div className="btn-mobile-texts">
              <span className="btn-mobile-pre">Categoría</span>
              <span className="btn-mobile-title">{activeCategoryDisplayLabel}</span>
            </div>
            <span className="btn-mobile-badge">{activeCategoryItemCount}</span>
            <span className="btn-mobile-chevron">▾</span>
          </button>

          {/* Breadcrumbs de Ubicación Actual */}
          <div className="catalog-breadcrumbs">
            <button 
              type="button" 
              className="breadcrumb-link"
              onClick={() => {
                soundEffects.playClick();
                setSelectedCategory('todos');
                setFilterBadge('all');
              }}
            >
              Mercado
            </button>
            <span className="breadcrumb-separator">›</span>
            <span className="breadcrumb-current">{activeCategoryDisplayLabel}</span>
            {selectedSubcategory && (() => {
              const activeSub = currentCatObj
                ? getCategorySubcategories(currentCatObj).find(s => s.id === selectedSubcategory)
                : undefined;
              return (
                <>
                  <span className="breadcrumb-separator">›</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedSubcategory('');
                    }}
                    title="Quitar filtro de subcategoría"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: '#fff7ed',
                      border: '1px solid #fdba74',
                      color: '#c2410c',
                      borderRadius: '999px',
                      padding: '2px 10px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <span>{activeSub?.icon || '🏷️'} {activeSub?.label || selectedSubcategory}</span>
                    <span>✕</span>
                  </button>
                </>
              );
            })()}
          </div>

          {/* Selector de Ordenación Rápida */}
          <div className="dept-sort-box">
            <label htmlFor="dept-sort-select" className="dept-sort-label">Ordenar:</label>
            <select
              id="dept-sort-select"
              value={sortBy}
              onChange={(e) => {
                soundEffects.playClick();
                setSortBy(e.target.value as any);
              }}
              className="dept-sort-select"
            >
              <option value="featured">★ Destacados</option>
              <option value="price-asc">↑ Menor Precio</option>
              <option value="price-desc">↓ Mayor Precio</option>
              <option value="rating">★ Calificación</option>
              <option value="sold">🔥 Más Vendidos</option>
            </select>
          </div>
        </div>
      </nav>

      {/* Micro-cinta de Confianza y Garantías (Discreta y de Baja Carga Visual) */}
      <div className="mercado-trust-microbar">
        <div className="trust-microbar-inner">
          <span className="trust-pill"><span>🛡️</span> Soporte técnico especializado</span>
          <span className="trust-divider">·</span>
          <span className="trust-pill"><span>🚚</span> Envíos a todo el país (24-48 hrs)</span>
          <span className="trust-divider">·</span>
          <span className="trust-pill"><span>⚡</span> Soluciones digitales e impresión directa</span>
          <span className="trust-divider">·</span>
          <span className="trust-pill"><span>📄</span> Factura FEL y cotizaciones formales</span>
        </div>
      </div>

      {/* Toast flotante de producto agregado con acción directa al checkout */}
      {addedNotice && (
        <div className="amazon-toast animate-slide-down" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span>✅ {addedNotice}</span>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setAddedNotice(null);
              navigate('/checkout');
            }}
            style={{
              background: '#ffffff',
              color: '#0f172a',
              border: 'none',
              borderRadius: '8px',
              padding: '5px 11px',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            Ir a pagar ➔
          </button>
        </div>
      )}

      {/* Contenido Principal con Layout de Barra Lateral Vertical + Catálogo */}
      <main className="mercado-amazon-main">
        <div className="mercado-columns-layout">

          {/* ==============================================================
              BARRA LATERAL VERTICAL DESPLEGABLE (Desktop Web)
              ============================================================== */}
          {isSidebarOpen && (
            <aside className="mercado-vertical-sidebar animate-fade-in" aria-label="Menú vertical de departamentos">
              <div className="sidebar-header-row">
                <div className="sidebar-header-title">
                  <span className="sidebar-header-icon">📂</span>
                  <span>Departamentos</span>
                </div>
                <button
                  type="button"
                  className="sidebar-close-toggle"
                  onClick={toggleSidebar}
                  title="Ocultar menú vertical"
                >
                  ◀
                </button>
              </div>

              {/* Lista Vertical de Departamentos con Acordeón Desplegable */}
              <div className="sidebar-filter-block">
                <div className="sidebar-categories-vertical-list">
                  {/* Primera opción: Todo el Catálogo */}
                  <button
                    type="button"
                    className={`sidebar-vertical-cat-item ${selectedCategory === 'todos' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedCategory('todos');
                      setSelectedSubcategory('');
                    }}
                  >
                    <div className="sidebar-cat-left">
                      <span className="sidebar-cat-emoji">⚡</span>
                      <span className="sidebar-cat-name">Todo el Catálogo</span>
                    </div>
                    <span className="sidebar-cat-number">{categoryCounts['todos'] || 0}</span>
                  </button>

                  {/* Suites & Paquetes */}
                  <button
                    type="button"
                    className={`sidebar-vertical-cat-item ${selectedCategory === 'colecciones' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedCategory('colecciones');
                      setSelectedSubcategory('');
                    }}
                  >
                    <div className="sidebar-cat-left">
                      <span className="sidebar-cat-emoji">📦</span>
                      <span className="sidebar-cat-name">Suites & Paquetes</span>
                    </div>
                    <span className="sidebar-cat-number">{allCollections.length}</span>
                  </button>

                  {categories.filter(cat => cat.id !== 'todos').map(cat => {
                    const isSelected = selectedCategory === cat.id;
                    const count = categoryCounts[cat.id] || 0;
                    const subcats = cat.id === 'todos' ? [] : getCategorySubcategories(cat);
                    const hasSubServices = subcats.length > 0;
                    const isExpanded = Boolean(expandedCats[cat.id]);

                    return (
                      <div key={cat.id} className="sidebar-cat-group">
                        <div className="sidebar-cat-row">
                          <button
                            type="button"
                            className={`sidebar-vertical-cat-item ${isSelected && !selectedSubcategory ? 'active' : ''}`}
                            onClick={() => {
                              soundEffects.playClick();
                              setSelectedCategory(cat.id);
                              setSelectedSubcategory('');
                              if (hasSubServices) {
                                toggleCatExpanded(cat.id);
                              }
                            }}
                            aria-expanded={hasSubServices ? isExpanded : undefined}
                          >
                            <div className="sidebar-cat-left">
                              <span className="sidebar-cat-emoji">{cat.icon}</span>
                              <span className="sidebar-cat-name">{cat.label}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span className="sidebar-cat-number">{count}</span>
                              {hasSubServices && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    fontSize: '0.78rem',
                                    color: '#64748b',
                                    transition: 'transform 0.2s ease',
                                    transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)'
                                  }}
                                >
                                  ▾
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        {hasSubServices && isExpanded && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px', marginLeft: '14px', paddingLeft: '10px', borderLeft: '2px solid #e2e8f0' }}>
                            {subcats.map(sub => {
                              const isSubActive = isSelected && selectedSubcategory === sub.id;
                              const isCarnetRoute = sub.route === '/carnet';
                              const isTarjetasRoute = sub.route === '/tarjetas';
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  className={`sidebar-vertical-cat-item ${isSubActive ? 'active' : ''}`}
                                  onClick={() => {
                                    soundEffects.playClick();
                                    if (sub.route) {
                                      navigate(sub.route);
                                    } else {
                                      setSelectedCategory(cat.id);
                                      setSelectedSubcategory(prev => prev === sub.id ? '' : sub.id);
                                    }
                                  }}
                                  style={
                                    isCarnetRoute
                                      ? { background: '#fff7ed', border: '1px solid #fed7aa', padding: '7px 10px' }
                                      : isTarjetasRoute
                                      ? { background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '7px 10px' }
                                      : { padding: '7px 10px' }
                                  }
                                >
                                  <div className="sidebar-cat-left">
                                    <span className="sidebar-cat-emoji">{sub.icon || '•'}</span>
                                    <span
                                      className="sidebar-cat-name"
                                      style={{
                                        color: isCarnetRoute ? '#c2410c' : isTarjetasRoute ? '#047857' : undefined,
                                        fontWeight: 700,
                                        fontSize: '0.82rem'
                                      }}
                                    >
                                      {sub.label}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filtros Rápidos Verticales */}
              <div className="sidebar-filter-block">
                <h4 className="sidebar-filter-title"><span>⚡</span> Filtros Directos</h4>
                <div className="sidebar-badge-filter-group">
                  <button
                    type="button"
                    className={`sidebar-badge-pill ${filterBadge === 'offers' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setFilterBadge(prev => prev === 'offers' ? 'all' : 'offers');
                    }}
                  >
                    🔥 En Oferta / Descuento
                  </button>
                  <button
                    type="button"
                    className={`sidebar-badge-pill ${filterBadge === 'bestsellers' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setFilterBadge(prev => prev === 'bestsellers' ? 'all' : 'bestsellers');
                    }}
                  >
                    ⭐ Más Vendidos
                  </button>
                </div>
              </div>

              {/* Tarjeta Institucional WhatsApp */}
              <div className="sidebar-whatsapp-card">
                <span className="whatsapp-card-title">💬 ¿Cotización Empresarial?</span>
                <p className="whatsapp-card-desc">Atención personalizada, cotizaciones formales y facturación electrónica FEL para empresas y colegios.</p>
                <a
                  href={`https://wa.me/${mercadoConfig.whatsappPhone || '50246741239'}?text=${encodeURIComponent('Hola Tecno Volckánica, deseo información y cotización de soluciones empresariales.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whatsapp-card-btn"
                >
                  Escribir al WhatsApp ➔
                </a>
              </div>
            </aside>
          )}


          {/* ==============================================================
              ÁREA PRINCIPAL DE PRODUCTOS (4 Columnas en Web)
              ============================================================== */}
          <section className="mercado-catalog-content">
            {storeLoading && allProducts.length === 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '18px', padding: '12px 0' }}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                  <div key={n} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ height: '160px', borderRadius: '12px', background: '#e2e8f0' }} />
                    <div style={{ height: '16px', width: '80%', borderRadius: '6px', background: '#e2e8f0' }} />
                    <div style={{ height: '12px', width: '55%', borderRadius: '6px', background: '#f1f5f9' }} />
                    <div style={{ height: '34px', width: '100%', borderRadius: '10px', background: '#e2e8f0', marginTop: 'auto' }} />
                  </div>
                ))}
              </div>
            ) : allProducts.length === 0 ? (
              <div className="mercado-prelaunch-box animate-fade-in">
                <div className="prelaunch-badge-tag">
                  <span>🚀 Ecosistema en Sincronización</span>
                </div>
                <div className="prelaunch-icon-circle">
                  <span>✨</span>
                </div>
                <h2 className="prelaunch-headline">Catálogo Tecnológico Volckan</h2>
                <p className="prelaunch-subtext">
                  Conectando con la base de datos en tiempo real de <strong>Tecno Volckánica</strong>.
                </p>
                <div className="prelaunch-categories-preview">
                  <div
                    className="prelaunch-cat-chip"
                    style={{ cursor: 'pointer', borderColor: 'rgba(16, 185, 129, 0.5)', background: 'rgba(16, 185, 129, 0.14)' }}
                    onClick={() => {
                      soundEffects.playClick();
                      navigate('/tarjetas');
                    }}
                  >
                    🪪 Tarjetas (Arch B) y Volantes 1/4 Carta ➔
                  </div>
                  <div
                    className="prelaunch-cat-chip"
                    style={{ cursor: 'pointer', borderColor: 'rgba(249, 115, 22, 0.5)', background: 'rgba(249, 115, 22, 0.14)' }}
                    onClick={() => {
                      soundEffects.playClick();
                      navigate('/carnet');
                    }}
                  >
                    🆔 Servicio de Carnets Inteligentes QR ➔
                  </div>
                </div>
                <div className="prelaunch-contact-box">
                  <p>¿Deseas cotizar o consultar disponibilidad para tu empresa de forma anticipada?</p>
                  <a 
                    href={`https://wa.me/${mercadoConfig.whatsappPhone || '50246741239'}?text=${encodeURIComponent('¡Hola Tecno Volckánica! Me gustaría consultar sobre las aplicaciones y soluciones del ecosistema.')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-prelaunch-whatsapp"
                  >
                    <span>💬 Consultar Preventa por WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <>
                {/* Header de Resultados Superior */}
                <div className="catalog-results-header">
                  <div className="results-count-text">
                    Mostrando <strong>{filteredProducts.length}</strong> de <strong>{allProducts.length}</strong> productos
                {selectedCategory !== 'todos' && (
                  <span className="active-filter-badge">
                    {categories.find(c => c.id === selectedCategory)?.label}
                    <button 
                      type="button" 
                      onClick={() => setSelectedCategory('todos')}
                      title="Quitar filtro"
                    >
                      ✕
                    </button>
                  </span>
                )}
                {filterBadge !== 'all' && (
                  <span className="active-filter-badge">
                    {filterBadge === 'offers' ? '🔥 Con Descuento' : '⭐ Más Vendidos'}
                    <button 
                      type="button" 
                      onClick={() => setFilterBadge('all')}
                      title="Quitar filtro"
                    >
                      ✕
                    </button>
                  </span>
                )}
                {searchQuery && (
                  <span className="active-filter-badge">
                    "{searchQuery}"
                    <button 
                      type="button" 
                      onClick={() => setSearchQuery('')}
                      title="Quitar búsqueda"
                    >
                      ✕
                    </button>
                  </span>
                )}
              </div>
            </div>

            {/* Filtros rápidos por ocasión / necesidad (Marketplace Multiproducto) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Explora por ocasión:
              </span>
              {OCCASION_FILTERS.map(occ => {
                const isActive = selectedOccasion === occ.id;
                return (
                  <button
                    key={occ.id}
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedOccasion(prev => prev === occ.id ? '' : occ.id);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: isActive ? '1.5px solid var(--brand-navy, #182442)' : '1px solid #cbd5e1',
                      background: isActive ? 'var(--brand-navy, #182442)' : '#ffffff',
                      color: isActive ? '#ffffff' : '#334155',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{occ.icon}</span>
                    <span>{occ.label}</span>
                    {isActive && <span>✕</span>}
                  </button>
                );
              })}
            </div>

            {/* Si está en Impresiones & Credenciales (o Todos), mostrar el banner interactivo de Tarjetas */}
            {(isImpresionesCategory(currentCatObj) || selectedCategory === 'tarjetas' || selectedCategory === 'todos') && (
              <div className="volckan-carnet-service-banner animate-fade-in" style={{
                background: 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)',
                border: '1.5px solid #a7f3d0',
                borderRadius: '16px',
                padding: '22px 26px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '20px',
                flexWrap: 'wrap',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.06)'
              }}>
                <div style={{ flex: 1, minWidth: '260px' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#d1fae5', border: '1px solid #6ee7b7', color: '#047857', padding: '3px 10px', borderRadius: '20px', fontSize: '0.74rem', fontWeight: 800, marginBottom: '8px' }}>
                    <span>🪪</span> VOLCKAN PRINT STUDIO
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '1.22rem', fontWeight: 800, color: '#0f172a' }}>
                    Tarjetas de Presentación y Volantes
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.5 }}>
                    Sube tu diseño frontal y posterior, ajusta zoom, rotación, brillo y corte con guías de guillotina, elige cuántos pliegos necesitas (24 tarjetas por pliego) y descarga tu PDF listo para impresión.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    navigate('/tarjetas');
                  }}
                  style={{
                    padding: '12px 20px',
                    borderRadius: '12px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    boxShadow: '0 6px 18px rgba(16, 185, 129, 0.28)'
                  }}
                >
                  🪪 Abrir Estudio de Tarjetas ➔
                </button>
              </div>
            )}

            {/* Si está en Impresiones & Credenciales (o Todos), mostrar el banner interactivo de Carnetización */}
            {(isImpresionesCategory(currentCatObj) || selectedCategory === 'todos') && (
              <div className="volckan-carnet-service-banner animate-fade-in" style={{
                background: 'linear-gradient(135deg, #ffffff 0%, #fff7ed 100%)',
                border: '1.5px solid #fed7aa',
                borderRadius: '16px',
                padding: '24px 28px',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '24px',
                flexWrap: 'wrap',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.06)'
              }}>
                <div style={{ flex: 1, minWidth: '280px' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ffedd5', border: '1px solid #fdba74', color: '#c2410c', padding: '3px 10px', borderRadius: '20px', fontSize: '0.74rem', fontWeight: 800, marginBottom: '8px' }}>
                    <span>🪪</span> SERVICIO DE CARNETIZACIÓN INTELIGENTE
                  </div>
                  <h3 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', color: '#0f172a', fontFamily: 'Outfit, sans-serif' }}>
                    Emisión de Carnets PVC Calibre 30 &amp; Digitales
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: '1.5', maxWidth: '620px' }}>
                    Permite a tus colaboradores, estudiantes o clientes subir sus datos y fotografía con un simple enlace. Diseña y emite carnets imprimibles en PVC de grado bancario con verificación de acceso o emergencia SOS.
                  </p>
                  <div style={{ display: 'flex', gap: '14px', marginTop: '12px', flexWrap: 'wrap', fontSize: '0.78rem' }}>
                    <span style={{ color: '#047857', fontWeight: 700 }}>✓ Formato CR80 bancario</span>
                    <span style={{ color: '#0369a1', fontWeight: 700 }}>✓ Verificación escaneable</span>
                    <span style={{ color: '#c2410c', fontWeight: 700 }}>✓ Pases digitales al instante</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick();
                      navigate('/carnet');
                    }}
                    style={{
                      background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '12px 22px',
                      borderRadius: '10px',
                      fontWeight: 800,
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 14px rgba(249, 115, 22, 0.32)'
                    }}
                  >
                    <span>🎨 Abrir Formulario &amp; Diseñador</span>
                    <span>➔</span>
                  </button>
                  <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Enlace compartible para tus usuarios</span>
                </div>
              </div>
            )}

            {/* Si se seleccionó la subcategoría Colecciones / Suites */}
            {selectedCategory === 'colecciones' ? (
              <KindleCollectionsView
                allProducts={allProducts}
                collections={allCollections}
                onAddToCart={handleAddToCart}
                onAddCollectionToCart={handleAddCollectionToCart}
                onQuickView={(p) => {
                  soundEffects.playClick();
                  setSelectedProduct(p);
                  setDetailQuantity(1);
                }}
                onShareCollection={handleOpenShareCollection}
                whatsappPhone={mercadoConfig.whatsappPhone || CONTACT.whatsappPhone}
                onGoBackToCatalog={() => {
                  soundEffects.playClick();
                  setSelectedCategory('todos');
                }}
              />
            ) : (
              /* Catálogo general de productos del Ecosistema */
              filteredProducts.length > 0 ? (
                <div className="amazon-products-grid">
                  {filteredProducts.map(product => {
                    const discountPercent = product.originalPrice 
                      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
                      : 0;

                    return (
                      <article key={product.id} className="amazon-product-card clean-product-card">
                        {/* Insignia discreta (máximo una para no saturar) */}
                        {(product.badge || discountPercent > 0) && (
                          <div className="card-top-badges">
                            {product.badge ? (
                              <span className="clean-badge">
                                {product.badge}
                              </span>
                            ) : (
                              <span className="clean-badge badge-discount">
                                -{discountPercent}%
                              </span>
                            )}
                          </div>
                        )}

                        {/* Ilustración / Estantería de Colección Educativa o Imagen del producto */}
                        <div 
                          className="card-image-box"
                          onClick={() => {
                            soundEffects.playClick();
                            setSelectedProduct(product);
                            setDetailQuantity(1);
                          }}
                          title={`Ver detalle de ${product.title}`}
                        >
                          {product.isBookCollection && product.bookCollectionItems && product.bookCollectionItems.length > 0 ? (
                            product.image ? (
                              <div style={{
                                width: '100%',
                                height: '100%',
                                position: 'relative',
                                background: '#faf8f5',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden'
                              }}>
                                <img
                                  src={product.image}
                                  alt={product.title}
                                  className="card-product-img"
                                  style={{ width: '100%', flex: 1, minHeight: 0, objectFit: 'cover' }}
                                  loading="lazy"
                                />
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '6px',
                                  padding: '6px 8px',
                                  background: 'rgba(255, 255, 255, 0.96)',
                                  borderTop: '1px solid #ede9e0'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    {product.bookCollectionItems.slice(0, 5).map((vol, idx) => (
                                      <div
                                        key={vol.id || idx}
                                        style={{
                                          width: '22px',
                                          height: '30px',
                                          borderRadius: '3px',
                                          overflow: 'hidden',
                                          background: '#fef3c7',
                                          border: '1px solid #e2e8f0',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          flexShrink: 0
                                        }}
                                      >
                                        {vol.image ? (
                                          <img src={vol.image} alt={vol.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                                        ) : (
                                          <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#92400e' }}>{idx + 1}</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                  <span style={{
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    color: '#92400e',
                                    background: '#fef3c7',
                                    border: '1px solid #fcd34d',
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    📚 {product.bookCollectionItems.length} tomos
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div style={{
                                width: '100%',
                                height: '100%',
                                background: 'linear-gradient(180deg, #faf8f5 0%, #f1ede4 100%)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                padding: '14px 10px',
                                boxSizing: 'border-box'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%' }}>
                                  {product.bookCollectionItems.slice(0, 5).map((vol, idx) => (
                                    <div
                                      key={vol.id || idx}
                                      style={{
                                        width: product.bookCollectionItems!.length <= 3 ? '58px' : '42px',
                                        aspectRatio: '2 / 3',
                                        borderRadius: '4px 6px 6px 4px',
                                        overflow: 'hidden',
                                        background: '#fef3c7',
                                        border: '1px solid #e2e8f0',
                                        boxShadow: '-3px 6px 12px rgba(15, 23, 42, 0.16)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0
                                      }}
                                    >
                                      {vol.image ? (
                                        <img src={vol.image} alt={vol.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                                      ) : (
                                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#92400e' }}>T{idx + 1}</span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                                <span style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  color: '#92400e',
                                  background: '#fef3c7',
                                  border: '1px solid #fcd34d',
                                  padding: '2px 10px',
                                  borderRadius: '999px'
                                }}>
                                  📚 Colección · {product.bookCollectionItems.length} {product.bookCollectionItems.length === 1 ? 'libro' : 'libros'}
                                  {product.allowIndividualVolumes ? ' · + Tomos sueltos' : ''}
                                </span>
                              </div>
                            )
                          ) : product.image ? (
                            <img src={product.image} alt={product.title} className="card-product-img" loading="lazy" />
                          ) : (
                            <span className="card-product-icon">{product.icon}</span>
                          )}
                        </div>

                        {/* Cuerpo de la Tarjeta */}
                        <div className="card-details-box">
                          <div className="card-meta-line">
                            <span className="card-category-label">{product.categoryLabel}</span>
                            {product.gradeOrAge && (
                              <span className="card-grade-hint">· {product.gradeOrAge}</span>
                            )}
                          </div>
                          
                          <h3 
                            className="card-product-title"
                            onClick={() => {
                              soundEffects.playClick();
                              setSelectedProduct(product);
                              setDetailQuantity(1);
                            }}
                            title={product.title}
                          >
                            {product.title}
                          </h3>

                          {product.description && (
                            <p 
                              className="card-short-desc"
                              onClick={() => {
                                soundEffects.playClick();
                                setSelectedProduct(product);
                                setDetailQuantity(1);
                              }}
                              title={product.description}
                            >
                              {product.description}
                            </p>
                          )}

                          {/* Calificación concisa y despejada */}
                          <div className="card-rating-row">
                            <span className="clean-star-icon">★</span>
                            <span className="rating-score">{product.rating.toFixed(1)}</span>
                            <span className="reviews-count">({product.reviewsCount})</span>
                          </div>

                          {/* Fila de Precios Limpia */}
                          <div className="card-pricing-block">
                            {isOnlySoldAsPack(product) ? (
                              <div className="main-price-row">
                                <span style={{ background: '#fef3c7', color: '#b45309', padding: '3px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 800, border: '1px solid #fde68a' }}>
                                  🔒 Exclusivo de Pack
                                </span>
                              </div>
                            ) : (
                              <div className="main-price-row">
                                <span className="price-symbol">{product.currency}</span>
                                <span className="price-amount">{product.price.toFixed(2)}</span>
                                {product.originalPrice && product.originalPrice > product.price && (
                                  <span className="price-original">
                                    Q {product.originalPrice.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Botones de Acción */}
                          <div className="card-actions-row">
                            {isOnlySoldAsPack(product) ? (
                              <button
                                type="button"
                                className="amazon-add-btn"
                                style={{ background: 'var(--brand-navy, #182442)', borderColor: 'var(--brand-navy, #182442)', boxShadow: '0 2px 8px rgba(24, 36, 66, 0.22)' }}
                                onClick={() => {
                                  soundEffects.playClick();
                                  if (product.collectionId) {
                                    setSelectedCategory('colecciones');
                                    setTimeout(() => {
                                      const el = document.getElementById(`collection-${product.collectionId}`);
                                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }, 150);
                                  } else {
                                    setSelectedProduct(product);
                                    setDetailQuantity(1);
                                  }
                                }}
                                title="Ver la suite completa de este producto"
                              >
                                <span>📦 Ver Pack</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="amazon-add-btn"
                                onClick={() => handleAddToCart(product, 1)}
                                title="Agregar al Carrito"
                              >
                                <span>🛒 Agregar</span>
                              </button>
                            )}
                            
                            <button
                              type="button"
                              className="amazon-share-btn"
                              onClick={() => handleOpenShareProduct(product)}
                              title="Compartir este producto"
                              aria-label="Compartir este producto"
                            >
                              🔗
                            </button>

                            <button
                              type="button"
                              className="amazon-quick-view-btn"
                              onClick={() => {
                                soundEffects.playClick();
                                setSelectedProduct(product);
                                setDetailQuantity(1);
                              }}
                              title="Vista rápida"
                            >
                              👁️
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="amazon-empty-results">
                  <span className="empty-icon-box">🔍</span>
                  <h3>No se encontraron productos</h3>
                  <p>Intenta con otros términos de búsqueda o cambia la categoría seleccionada.</p>
                  <button 
                    type="button" 
                    className="btn-reset-filters"
                    onClick={() => {
                      setSelectedCategory('todos');
                      setSearchQuery('');
                      setFilterBadge('all');
                    }}
                  >
                    Ver Todo el Catálogo
                  </button>
                </div>
              )
            )}

            {/* Banner Institucional de Cotizaciones para Empresas y Colegios */}
            <div className="mercado-institutional-banner">
              <div className="inst-banner-content">
                <span className="inst-banner-icon">💬</span>
                <div className="inst-banner-text">
                  <h4 className="inst-banner-title">¿Cotizaciones y Licitaciones para Empresas o Instituciones?</h4>
                  <p className="inst-banner-desc">
                    Atención personalizada, cotizaciones formales, facturación electrónica FEL y paquetes con descuento por volumen.
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/${mercadoConfig.whatsappPhone || '50246741239'}?text=${encodeURIComponent('¡Hola Tecno Volckánica! Me gustaría cotizar soluciones y licencias para una organización.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inst-banner-btn"
                title="Contactar con un asesor de ventas"
              >
                <span>Cotizar por WhatsApp</span>
              </a>
            </div>
            </>
          )}
          </section>
        </div>
      </main>

      {/* Botón Flotante del Carrito (Temu Style) */}
      {totalCartCount > 0 && (
        <button
          type="button"
          className="temu-floating-cart-pill animate-bounce-in"
          onClick={() => {
            soundEffects.playClick();
            setIsCartDrawerOpen(true);
          }}
          title="Ver tu carrito de compras"
        >
          <div className="floating-cart-badge-wrap">
            <span className="floating-cart-icon">🛒</span>
            <span className="floating-cart-count">{totalCartCount}</span>
          </div>
          <div className="floating-cart-texts">
            <span className="floating-cart-title">Ver Carrito</span>
            <span className="floating-cart-sum">Q {totalCartPrice.toFixed(2)}</span>
          </div>
        </button>
      )}

      {/* ==============================================================
          DRAWER LATERAL DEL CARRITO (Estilo Blanco Limpio / Amazon)
          ============================================================== */}
      {isCartDrawerOpen && createPortal(
        <div 
          className="amazon-drawer-overlay animate-fade-in"
          onClick={() => setIsCartDrawerOpen(false)}
        >
          <aside 
            className="amazon-cart-sidebar animate-slide-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sidebar-header">
              <div className="sidebar-title-group">
                <span className="sidebar-icon">🛒</span>
                <div>
                  <h3 className="sidebar-title">Carrito de Compras</h3>
                  <span className="sidebar-subtitle">{totalCartCount} productos agregados</span>
                </div>
              </div>
              <button 
                type="button" 
                className="sidebar-close-btn"
                onClick={() => setIsCartDrawerOpen(false)}
                aria-label="Cerrar carrito"
              >
                ✕
              </button>
            </div>

            {/* Lista de productos */}
            <div className="sidebar-items-scroll">
              {cartItems.length > 0 ? (
                cartItems.map(({ product, quantity }) => (
                  <div key={product.id} className="sidebar-product-item">
                    <div className="sidebar-item-icon-box">
                      {product.image ? (
                        <img src={product.image} alt={product.title} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                      ) : (
                        <span>{product.icon}</span>
                      )}
                    </div>

                    <div className="sidebar-item-details">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <h4 className="sidebar-item-title">{product.title}</h4>
                        {product.badge && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7' }}>
                            {product.badge}
                          </span>
                        )}
                      </div>
                      <span className="sidebar-item-category">{product.categoryLabel}</span>
                      
                      <div className="sidebar-item-price-row">
                        <span className="sidebar-unit-price">
                          Q {product.price.toFixed(2)} c/u
                          {product.originalPrice && product.originalPrice > product.price && (
                            <span style={{ textDecoration: 'line-through', color: '#94a3b8', marginLeft: '6px', fontSize: '0.78rem' }}>
                              Q {product.originalPrice.toFixed(2)}
                            </span>
                          )}
                        </span>
                        <span className="sidebar-subtotal-price">Q {(product.price * quantity).toFixed(2)}</span>
                      </div>

                      <div className="sidebar-item-bottom-controls">
                        <div className="amazon-qty-picker">
                          <button 
                            type="button" 
                            onClick={() => handleUpdateQuantity(product.id, -1)}
                            title="Disminuir"
                          >
                            -
                          </button>
                          <span className="qty-number">{quantity}</span>
                          <button 
                            type="button" 
                            onClick={() => handleUpdateQuantity(product.id, 1)}
                            title="Aumentar"
                          >
                            +
                          </button>
                        </div>

                        <button 
                          type="button" 
                          className="sidebar-delete-btn"
                          onClick={() => handleRemoveFromCart(product.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="sidebar-empty-cart">
                  <span className="empty-cart-emoji">🛒</span>
                  <h4>Tu carrito está vacío</h4>
                  <p>Añade software, hardware, carnets, tarjetas o paquetes para cotizar y comprar.</p>
                </div>
              )}
            </div>

            {/* Footer con Resumen y Botón de WhatsApp Checkout */}
            {cartItems.length > 0 && (
              <div className="sidebar-footer">
                {/* Barra de progreso para Envío Gratis (Dinámica Marketplace) */}
                {(() => {
                  const FREE_SHIPPING_GOAL = 250;
                  const remaining = Math.max(0, FREE_SHIPPING_GOAL - totalCartPrice);
                  const pct = Math.min(100, Math.round((totalCartPrice / FREE_SHIPPING_GOAL) * 100));
                  return (
                    <div style={{
                      background: remaining === 0 ? '#ecfdf5' : '#f8fafc',
                      border: remaining === 0 ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '9px 12px',
                      marginBottom: '12px'
                    }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: remaining === 0 ? '#047857' : '#334155', marginBottom: '6px' }}>
                        {remaining === 0
                          ? '🎉 ¡Felicidades! Tu pedido califica para envío gratis'
                          : `🚚 Te faltan Q ${remaining.toFixed(2)} para envío gratis`}
                      </div>
                      <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: remaining === 0 ? '#10b981' : '#f97316', transition: 'width 0.3s ease' }} />
                      </div>
                    </div>
                  );
                })()}

                <div className="sidebar-price-breakdown">
                  <div className="breakdown-row subtotal">
                    <span>Subtotal ({totalCartCount} artículos):</span>
                    <strong>Q {totalCartPrice.toFixed(2)}</strong>
                  </div>
                  {totalSavings > 0 && (
                    <div className="breakdown-row savings">
                      <span>Ahorro total estimado:</span>
                      <strong className="savings-val">- Q {totalSavings.toFixed(2)}</strong>
                    </div>
                  )}
                  <div className="breakdown-row total">
                    <span>Total a Pagar:</span>
                    <strong className="final-total">Q {totalCartPrice.toFixed(2)}</strong>
                  </div>
                </div>

                <div className="sidebar-checkout-actions">
                  <button
                    type="button"
                    className="amazon-proceed-card-btn"
                    onClick={() => {
                      soundEffects.playClick();
                      setIsCartDrawerOpen(false);
                      navigate('/checkout');
                    }}
                  >
                    <span>💳 Finalizar Compra y Facturación ➔</span>
                  </button>

                  {confirmClearCart ? (
                    <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                      <button
                        type="button"
                        className="amazon-clear-btn"
                        style={{ flex: 1, background: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca', fontWeight: 700 }}
                        onClick={handleClearCart}
                      >
                        ✓ Sí, vaciar
                      </button>
                      <button
                        type="button"
                        className="amazon-clear-btn"
                        style={{ flex: 1 }}
                        onClick={() => setConfirmClearCart(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="amazon-clear-btn"
                      onClick={handleClearCart}
                    >
                      Vaciar Carrito
                    </button>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>,
        document.body
      )}

      {/* ==============================================================
          CONTENEDOR EDITORIAL EXCLUSIVO PARA COLECCIONES EDUCATIVAS (1-5 TOMOS)
          ============================================================== */}
      {selectedProduct && selectedProduct.isBookCollection && selectedProduct.bookCollectionItems && selectedProduct.bookCollectionItems.length > 0 && (
        <BookCollectionModal
          product={selectedProduct}
          whatsappPhone={mercadoConfig.whatsappPhone || CONTACT.whatsappPhone}
          onAddCollectionToCart={(prod) => handleAddToCart(prod, 1)}
          onAddSingleVolumeToCart={handleAddSingleVolumeToCart}
          onShare={handleOpenShareProduct}
          onEditProduct={canEditProducts ? handleEditProductFromSheet : undefined}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      {/* ==============================================================
          MODAL DE DETALLE DE PRODUCTO (Estilo Amazon / Temu Claro)
          ============================================================== */}
      {selectedProduct && !(selectedProduct.isBookCollection && selectedProduct.bookCollectionItems && selectedProduct.bookCollectionItems.length > 0) && createPortal(
        <div 
          className="amazon-modal-overlay animate-fade-in"
          onClick={() => setSelectedProduct(null)}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="amazon-product-modal animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-strip">
              <span className="modal-category-path">
                Mercado &gt; {selectedProduct.categoryLabel} &gt; {selectedProduct.title}
              </span>
              <div className="modal-header-actions">
                {canEditProducts && (
                  <button
                    type="button"
                    onClick={() => handleEditProductFromSheet(selectedProduct)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      border: '1px solid #fdba74',
                      background: '#fff7ed',
                      color: '#c2410c',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                    title="Editar la información de este producto"
                  >
                    ✏️ Editar
                  </button>
                )}
                <button
                  type="button"
                  className="modal-share-quick-btn"
                  onClick={() => handleOpenShareProduct(selectedProduct)}
                  title="Compartir este producto con enlace directo"
                >
                  <span>🔗 Compartir</span>
                </button>
                <button 
                  type="button" 
                  className="modal-close-cross"
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Cerrar modal"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="modal-two-columns">
              {/* Columna Izquierda: Imagen y Garantías */}
              <div className="modal-left-column">
                {selectedProduct.category === 'cuentos' ? (
                  <div className="modal-kindle-cover-stage">
                    <KindleBookCover 
                      product={selectedProduct} 
                      size="lg" 
                      showLookInsideBadge={false} 
                    />
                    <div className="kindle-modal-format-badge">
                      <span>📦 {selectedProduct.formatType || 'Solución Física / Digital Certificada'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="modal-image-display">
                    {selectedProduct.image ? (
                      <img src={selectedProduct.image} alt={selectedProduct.title} className="modal-hero-img" />
                    ) : (
                      <span className="modal-hero-icon">{selectedProduct.icon}</span>
                    )}
                  </div>
                )}

                <div className="modal-quick-badges">
                  <div className="modal-badge-item">
                    <span>🚚</span>
                    <div>
                      <strong>Envío Rápido</strong>
                      <p>Disponible en 24-48 hrs</p>
                    </div>
                  </div>
                  <div className="modal-badge-item">
                    <span>🛡️</span>
                    <div>
                      <strong>Garantía Volckan</strong>
                      <p>Calidad certificada y soporte técnico</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Columna Derecha: Información, Precio y Compra */}
              <div className="modal-right-column">
                <h2 className="modal-full-title">{selectedProduct.title}</h2>

                <div className="modal-kindle-byline">
                  {(() => {
                    const pMeta = PRODUCT_TYPE_META[(selectedProduct.productType || 'fisico') as ProductTypeKey] || PRODUCT_TYPE_META.fisico;
                    return (
                      <span>
                        de <strong>{selectedProduct.author || 'volckan.mercado'}</strong> ({pMeta.creatorRole})
                      </span>
                    );
                  })()}
                </div>

                <div className="modal-ratings-strip">
                  <div className="stars-gold">
                    {'★'.repeat(Math.floor(selectedProduct.rating))}
                  </div>
                  <span className="modal-score">{selectedProduct.rating.toFixed(1)}</span>
                  <span className="modal-reviews-link">{selectedProduct.reviewsCount} calificaciones</span>
                  {selectedProduct.soldCount && (
                    <span className="modal-sold-pill">+{selectedProduct.soldCount} implementados</span>
                  )}
                </div>

                <hr className="modal-divider" />

                {/* Si es de Impresiones & Credenciales: Acceso al Diseñador de Carnets */}
                {isImpresionesCategory(
                  categories.find(c => c.id === selectedProduct.category) || {
                    id: selectedProduct.category,
                    label: selectedProduct.categoryLabel
                  }
                ) && (
                  <div style={{
                    background: '#fff7ed',
                    border: '1.5px solid #fed7aa',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    marginBottom: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}>
                    <div>
                      <strong style={{ display: 'block', color: '#c2410c', fontSize: '0.88rem' }}>
                        🪪 Servicio de Carnetización en Línea
                      </strong>
                      <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                        Diseña tu carnet con foto y QR o comparte el formulario por link.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        setSelectedProduct(null);
                        navigate('/carnet');
                      }}
                      style={{
                        background: '#f97316',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Abrir Formulario de Carnets ➔
                    </button>
                  </div>
                )}

                {/* Precios y Oferta */}
                <div className="modal-pricing-box">
                  {isOnlySoldAsPack(selectedProduct) ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '5px 14px',
                        borderRadius: '100px',
                        background: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        color: '#ef4444',
                        fontWeight: 800,
                        fontSize: '0.84rem',
                        width: 'fit-content'
                      }}>
                        🔒 Venta Exclusiva en Suite Completa
                      </span>
                      <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary, #64748b)', lineHeight: '1.4' }}>
                        Este módulo o dispositivo está disponible exclusivamente como parte de su suite integral.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="modal-main-price">
                        <span className="modal-currency">{selectedProduct.currency}</span>
                        <span className="modal-amount">{selectedProduct.price.toFixed(2)}</span>
                        {selectedProduct.originalPrice && (
                          <span className="modal-original-price">
                            Q {selectedProduct.originalPrice.toFixed(2)}
                          </span>
                        )}
                      </div>
                      <span className="modal-tax-note">Impuestos incluidos · Facturación FEL disponible</span>
                    </>
                  )}
                </div>

                {/* Si pertenece a una colección (Subcategoría interactiva) */}
                {selectedProduct.collectionName && selectedProduct.collectionId && (() => {
                  const parentCol = allCollections.find(c => c.id === selectedProduct.collectionId);
                  const colImg = parentCol?.image || selectedProduct.image;
                  return (
                    <div className="modal-kindle-collection-card">
                      {colImg && (
                        <div className="modal-col-cover-thumb">
                          <img src={colImg} alt={selectedProduct.collectionName} className="modal-col-thumb-img" />
                          <span className="modal-col-pack-label">SUITE</span>
                        </div>
                      )}
                      <div className="col-card-text">
                        <span className="col-tag-small">📦 SUITE EMPRESARIAL</span>
                        <h4 className="col-name-h4">
                          Parte de: <strong>{selectedProduct.collectionName}</strong>
                        </h4>
                        <p className="col-expl-p">
                          {isOnlySoldAsPack(selectedProduct)
                            ? 'Este producto forma parte de una solución integral y se implementa dentro de su paquete empresarial.'
                            : 'Puedes adquirir la solución completa con descuento de suite o cotizar módulos individuales.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-modal-open-collection"
                        onClick={() => {
                          soundEffects.playClick();
                          const targetCol = selectedProduct.collectionId;
                          setSelectedProduct(null);
                          setSelectedCategory('colecciones');
                          setTimeout(() => {
                            const el = document.getElementById(`collection-${targetCol}`);
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 150);
                        }}
                      >
                        Ver Suite ➔
                      </button>
                    </div>
                  );
                })()}

                {/* Estante de Libros Compañeros de la misma Colección */}
                {selectedProduct.collectionId && (
                  <div className="modal-companion-books-rack">
                    <h4 className="companion-rack-title">Otros componentes en esta misma suite:</h4>
                    <div className="companion-mini-shelf">
                      {getCollectionBooks(selectedProduct.collectionId, allProducts, allCollections)
                        .filter(b => b.id !== selectedProduct.id)
                        .map(cb => (
                          <div 
                            key={cb.id} 
                            className="companion-shelf-item"
                            onClick={() => {
                              soundEffects.playClick();
                              setSelectedProduct(cb);
                              setDetailQuantity(1);
                            }}
                            title={cb.title}
                          >
                            <div className="companion-shelf-cover">
                              <KindleBookCover product={cb} size="sm" showLookInsideBadge={false} />
                            </div>
                            <span className="companion-shelf-title">{cb.title}</span>
                            <span className="companion-shelf-price">
                              {isOnlySoldAsPack(cb) ? 'Pack' : `Q ${cb.price.toFixed(2)}`}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Metadatos técnicos y comerciales */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
                  {selectedProduct.productType && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: 'rgba(59, 130, 246, 0.12)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      color: '#60a5fa'
                    }}>
                      {selectedProduct.productType === 'digital' ? '☁️ Licencia / Software SaaS' : selectedProduct.productType === 'servicio' ? '🛠️ Servicio Profesional' : '📦 Hardware / Dispositivo Físico'}
                    </span>
                  )}
                  {selectedProduct.warranty && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#34d399'
                    }}>
                      🛡️ {selectedProduct.warranty}
                    </span>
                  )}
                  {selectedProduct.deliveryTime && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      color: '#fbbf24'
                    }}>
                      ⚡ Entrega: {selectedProduct.deliveryTime}
                    </span>
                  )}
                  {selectedProduct.sku && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      color: '#475569'
                    }}>
                      🏷️ SKU: {selectedProduct.sku}
                    </span>
                  )}
                </div>

                {(selectedProduct.gradeOrAge || selectedProduct.netContent) && (() => {
                  const pMeta = PRODUCT_TYPE_META[(selectedProduct.productType || 'fisico') as ProductTypeKey] || PRODUCT_TYPE_META.fisico;
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
                      {selectedProduct.gradeOrAge && (
                        <div className="modal-grade-target">
                          <strong>🎯 {pMeta.targetLabel}:</strong> {selectedProduct.gradeOrAge}
                        </div>
                      )}
                      {selectedProduct.netContent && (
                        <div className="modal-grade-target">
                          <strong>📦 {pMeta.contentLabel}:</strong> {selectedProduct.netContent}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <p className="modal-description-paragraph">
                  {selectedProduct.longDescription}
                </p>

                {/* Aspectos destacados */}
                <div className="modal-bullet-points">
                  <h4>Características y Competencias Clave</h4>
                  <div className="col-features-bullets" style={{ marginTop: '8px' }}>
                    {(selectedProduct.features || []).map((feat, idx) => {
                      const themeColors = ['theme-blue', 'theme-emerald', 'theme-amber', 'theme-purple', 'theme-rose', 'theme-teal'];
                      const activeTheme = themeColors[idx % themeColors.length];
                      return (
                        <span key={idx} className={`col-feature-chip ${activeTheme}`}>
                          <span className="feat-check">✓</span> {feat}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Contenidos */}
                {selectedProduct.contents && (
                  <div className="modal-contents-box">
                    <h4>📦 ¿Qué incluye el paquete?</h4>
                    <ul>
                      {selectedProduct.contents.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedProduct.pdfUrl && (
                  <div style={{ marginBottom: '12px' }}>
                    <a
                      href={selectedProduct.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '10px',
                        border: '1px solid #bae6fd',
                        background: '#f0f9ff',
                        color: '#0369a1',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none'
                      }}
                    >
                      📄 Ver / Descargar PDF ({selectedProduct.pdfName || 'Ficha / Catálogo'})
                    </a>
                  </div>
                )}

                <hr className="modal-divider" />

                {/* Bloque de Compra */}
                <div className="modal-buy-box">
                  {!isOnlySoldAsPack(selectedProduct) && (
                    <div className="modal-quantity-row">
                      <label>Cantidad:</label>
                      <div className="modal-qty-control">
                        <button 
                          type="button" 
                          onClick={() => setDetailQuantity(Math.max(1, detailQuantity - 1))}
                        >
                          -
                        </button>
                        <span>{detailQuantity}</span>
                        <button 
                          type="button" 
                          onClick={() => setDetailQuantity(detailQuantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      <span className="modal-subtotal-calc">
                        Total: <strong>Q {(selectedProduct.price * detailQuantity).toFixed(2)}</strong>
                      </span>
                    </div>
                  )}

                  <div className="modal-action-buttons-group">
                    {isOnlySoldAsPack(selectedProduct) ? (
                      <>
                        {(() => {
                          const modalParentCol = selectedProduct.collectionId 
                            ? allCollections.find(c => c.id === selectedProduct.collectionId) 
                            : null;
                          return (
                            <>
                              {modalParentCol && (
                                <button
                                  type="button"
                                  className="btn-amazon-add-cart"
                                  style={{
                                    background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                    boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
                                    color: '#ffffff'
                                  }}
                                  onClick={() => {
                                    handleAddCollectionToCart(modalParentCol, getCollectionBooks(modalParentCol, allProducts, allCollections));
                                    setSelectedProduct(null);
                                  }}
                                >
                                  <span>🛒 Llevar Colección Completa ({modalParentCol.currency} {modalParentCol.price.toFixed(2)})</span>
                                </button>
                              )}

                              {modalParentCol && (
                                <a
                                  href={getModalCollectionWhatsAppUrl(modalParentCol, getCollectionBooks(modalParentCol, allProducts, allCollections))}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-amazon-buy-now"
                                  onClick={() => soundEffects.playSuccessFanfare()}
                                  title="Pedir colección completa por WhatsApp"
                                >
                                  <span>⚡ Pedir Colección en WhatsApp</span>
                                </a>
                              )}
                            </>
                          );
                        })()}

                        <button
                          type="button"
                          className="btn-amazon-share"
                          onClick={() => handleOpenShareProduct(selectedProduct)}
                          title="Compartir este producto con enlace directo"
                        >
                          <span>🔗 Compartir</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn-amazon-add-cart"
                          onClick={() => {
                            handleAddToCart(selectedProduct, detailQuantity);
                            setSelectedProduct(null);
                          }}
                        >
                          <span>🛒 Agregar al Carrito</span>
                        </button>

                        <a
                          href={getSingleProductWhatsAppUrl(selectedProduct, detailQuantity)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-amazon-buy-now"
                          onClick={() => soundEffects.playSuccessFanfare()}
                          title="Pedir directamente en WhatsApp"
                        >
                          <span>⚡ Comprar Ya en WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          className="btn-amazon-share"
                          onClick={() => handleOpenShareProduct(selectedProduct)}
                          title="Compartir este producto con enlace directo"
                        >
                          <span>🔗 Compartir</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ==============================================================
          MENÚ VERTICAL DESPLEGABLE MÓVIL (Off-Canvas Drawer)
          ============================================================== */}
      {isMobileDrawerOpen && createPortal(
        <div 
          className="mercado-mobile-drawer-overlay animate-fade-in" 
          onClick={() => setIsMobileDrawerOpen(false)}
        >
          <div 
            className="mercado-mobile-drawer-sheet animate-slide-in-left" 
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Menú vertical de departamentos de la tienda"
          >
            {/* Header del Menú Móvil */}
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-title-group">
                <span className="mobile-drawer-icon">🛒</span>
                <div>
                  <h3 className="mobile-drawer-title">Ecosistema Volckan</h3>
                  <p className="mobile-drawer-subtitle">Tecno Volckánica</p>
                </div>
              </div>
              <button 
                type="button"
                className="mobile-drawer-close-btn"
                onClick={() => {
                  soundEffects.playClick();
                  setIsMobileDrawerOpen(false);
                }}
                aria-label="Cerrar menú de departamentos"
              >
                ✕
              </button>
            </div>

            {/* Contenido Scrollable Vertical de Categorías */}
            <div className="mobile-drawer-body">
              <div className="mobile-drawer-cat-list">
                {/* Primera opción móvil: Todo el Catálogo */}
                <button
                  type="button"
                  className={`mobile-drawer-cat-btn ${selectedCategory === 'todos' && !selectedSubcategory ? 'active' : ''}`}
                  onClick={() => {
                    soundEffects.playClick();
                    setSelectedCategory('todos');
                    setSelectedSubcategory('');
                    setIsMobileDrawerOpen(false);
                  }}
                >
                  <span className="mobile-cat-emoji">⚡</span>
                  <div className="mobile-cat-info">
                    <span className="mobile-cat-name">Todo el Catálogo</span>
                  </div>
                  <span className="mobile-cat-count">{categoryCounts['todos'] || 0}</span>
                </button>

                {/* Colecciones / Suites */}
                {allCollections.length > 0 && (
                  <button
                    type="button"
                    className={`mobile-drawer-cat-btn ${isCollectionsActive ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedCategory('colecciones');
                      setSelectedSubcategory('');
                      setIsMobileDrawerOpen(false);
                    }}
                  >
                    <span className="mobile-cat-emoji">📦</span>
                    <div className="mobile-cat-info">
                      <span className="mobile-cat-name">Suites & Paquetes</span>
                    </div>
                    <span className="mobile-cat-count">{allCollections.length}</span>
                  </button>
                )}

                {categories.filter(cat => cat.id !== 'todos').map(cat => {
                  const isSelected = selectedCategory === cat.id;
                  const count = categoryCounts[cat.id] || 0;
                  const subcats = cat.id === 'todos' ? [] : getCategorySubcategories(cat);
                  const hasSubServices = subcats.length > 0;
                  const isExpanded = Boolean(expandedCats[cat.id]);

                  return (
                    <div key={cat.id} className="mobile-drawer-group">
                      <div className="mobile-drawer-cat-row">
                        <button
                          type="button"
                          className={`mobile-drawer-cat-btn ${isSelected && !selectedSubcategory ? 'active' : ''}`}
                          onClick={() => {
                            soundEffects.playClick();
                            setSelectedCategory(cat.id);
                            setSelectedSubcategory('');
                            if (hasSubServices) {
                              toggleCatExpanded(cat.id);
                            } else {
                              setIsMobileDrawerOpen(false);
                            }
                          }}
                          aria-expanded={hasSubServices ? isExpanded : undefined}
                        >
                          <span className="mobile-cat-emoji">{cat.icon}</span>
                          <div className="mobile-cat-info">
                            <span className="mobile-cat-name">{cat.label}</span>
                          </div>
                          <span className="mobile-cat-count">{count}</span>
                          {hasSubServices && (
                            <span
                              style={{
                                marginLeft: '4px',
                                fontSize: '0.82rem',
                                color: '#64748b',
                                transition: 'transform 0.2s ease',
                                transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)'
                              }}
                            >
                              ▾
                            </span>
                          )}
                        </button>
                      </div>

                      {hasSubServices && isExpanded && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px', marginBottom: '6px', marginLeft: '14px', paddingLeft: '10px', borderLeft: '2px solid #e2e8f0' }}>
                          {subcats.map(sub => {
                            const isSubActive = isSelected && selectedSubcategory === sub.id;
                            const isCarnetRoute = sub.route === '/carnet';
                            const isTarjetasRoute = sub.route === '/tarjetas';
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                className={`mobile-drawer-cat-btn ${isSubActive ? 'active' : ''}`}
                                style={
                                  isCarnetRoute
                                    ? { background: '#fff7ed', border: '1px solid #fed7aa' }
                                    : isTarjetasRoute
                                    ? { background: '#ecfdf5', border: '1px solid #a7f3d0' }
                                    : undefined
                                }
                                onClick={() => {
                                  soundEffects.playClick();
                                  setIsMobileDrawerOpen(false);
                                  if (sub.route) {
                                    navigate(sub.route);
                                  } else {
                                    setSelectedCategory(cat.id);
                                    setSelectedSubcategory(sub.id);
                                  }
                                }}
                              >
                                <span className="mobile-cat-emoji">{sub.icon || '•'}</span>
                                <div className="mobile-cat-info">
                                  <span
                                    className="mobile-cat-name"
                                    style={{
                                      color: isCarnetRoute ? '#c2410c' : isTarjetasRoute ? '#047857' : undefined,
                                      fontWeight: 700
                                    }}
                                  >
                                    {sub.label}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Filtros Rápidos en Móvil */}
              <div className="mobile-drawer-filters-section">
                <h4 className="mobile-drawer-section-title">⚡ Filtros Rápidos</h4>
                <div className="mobile-drawer-filter-chips">
                  <button
                    type="button"
                    className={`mobile-filter-chip ${filterBadge === 'offers' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setFilterBadge(prev => prev === 'offers' ? 'all' : 'offers');
                      setIsMobileDrawerOpen(false);
                    }}
                  >
                    🔥 Con Descuento
                  </button>
                  <button
                    type="button"
                    className={`mobile-filter-chip ${filterBadge === 'bestsellers' ? 'active' : ''}`}
                    onClick={() => {
                      soundEffects.playClick();
                      setFilterBadge(prev => prev === 'bestsellers' ? 'all' : 'bestsellers');
                      setIsMobileDrawerOpen(false);
                    }}
                  >
                    ⭐ Más Vendidos
                  </button>
                </div>
              </div>

              {/* Pedidos Especiales Móvil */}
              <div className="mobile-drawer-support-card">
                <span className="support-card-emoji">💬</span>
                <div>
                  <h5 className="support-card-title">¿Cotizaciones y Empresas?</h5>
                  <p className="support-card-desc">Atención por WhatsApp para organizaciones e instituciones.</p>
                </div>
                <a
                  href={`https://wa.me/${mercadoConfig.whatsappPhone || '50246741239'}?text=${encodeURIComponent('Hola Tecno Volckánica, deseo información de sus soluciones de software y hardware.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mobile-support-link"
                >
                  Abrir Chat ➔
                </a>
              </div>
            </div>

            {/* Footer Móvil con Botón de Ver Resultados */}
            <div className="mobile-drawer-footer">
              <button
                type="button"
                className="btn-mobile-view-results"
                onClick={() => {
                  soundEffects.playClick();
                  setIsMobileDrawerOpen(false);
                }}
              >
                Ver {filteredProducts.length} productos filtrados ➔
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Compartir Producto o Colección con Enlace Único */}
      <ProductShareModal
        isOpen={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setShareItem(null);
        }}
        product={shareItem?.product}
        collection={shareItem?.collection}
      />
    </div>
  );
}
