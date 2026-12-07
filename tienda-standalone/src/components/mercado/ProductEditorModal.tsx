import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  PRODUCT_TYPE_META,
  OCCASION_FILTERS,
  getCategorySubcategories,
  inferProductTypeFromCategory,
  type ProductTypeKey,
  type MercadoProduct,
  type MercadoCategory,
  type BookCollection,
  type BookCollectionItem
} from '../../data/mercadoData';
import { uploadImageWithFallback } from '../../utils/imageUpload';
import { uploadPdfToStorage } from '../../utils/pdfUpload';

interface ProductEditorModalProps {
  product: MercadoProduct;
  isNew: boolean;
  departments: MercadoCategory[];
  collections: BookCollection[];
  popularEmojis: string[];
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  onChange: (next: MercadoProduct) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onSave: () => void;
  onClose: () => void;
}

export default function ProductEditorModal({
  product,
  isNew,
  departments,
  collections,
  popularEmojis,
  showAdvanced,
  onToggleAdvanced,
  onChange,
  onImageUpload,
  fileInputRef,
  onSave,
  onClose
}: ProductEditorModalProps) {
  const [uploadingBookIdx, setUploadingBookIdx] = useState<number | null>(null);
  const [uploadingMainImg, setUploadingMainImg] = useState<boolean>(false);
  const [imgCompressionBadge, setImgCompressionBadge] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState<boolean>(false);
  const [pdfCompressionBadge, setPdfCompressionBadge] = useState<string | null>(null);
  const activeType = (product.productType || 'fisico') as ProductTypeKey;
  const typeMeta = PRODUCT_TYPE_META[activeType] || PRODUCT_TYPE_META.fisico;
  const selectedDept = departments.find(d => d.id === product.category);
  const subcats = getCategorySubcategories(selectedDept).filter(s => !s.route);

  const createDefaultBookItems = (count: number, existing: BookCollectionItem[] = []): BookCollectionItem[] => {
    return Array.from({ length: count }, (_, idx) => {
      if (existing[idx]) return existing[idx];
      return {
        id: `tomo-${Date.now()}-${idx + 1}`,
        title: `Tomo ${idx + 1}`,
        pages: 48,
        synopsis: '',
        image: '',
        individualPrice: product.price > 0 ? Math.round((product.price / count) * 100) / 100 : 75
      };
    });
  };

  const handleToggleBookCollection = (enabled: boolean) => {
    if (enabled) {
      const currentItems = product.bookCollectionItems && product.bookCollectionItems.length > 0
        ? product.bookCollectionItems
        : createDefaultBookItems(3);
      onChange({
        ...product,
        isBookCollection: true,
        bookCollectionItems: currentItems
      });
    } else {
      onChange({
        ...product,
        isBookCollection: false
      });
    }
  };

  const handleBookCountChange = (count: number) => {
    const nextItems = createDefaultBookItems(count, product.bookCollectionItems || []);
    onChange({
      ...product,
      isBookCollection: true,
      bookCollectionItems: nextItems
    });
  };

  const handleUpdateBookItem = (idx: number, patch: Partial<BookCollectionItem>) => {
    const list = [...(product.bookCollectionItems || [])];
    if (!list[idx]) return;
    list[idx] = { ...list[idx], ...patch };
    onChange({ ...product, bookCollectionItems: list });
  };

  const handleUploadMainImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMainImg(true);
    setImgCompressionBadge('⏳ Comprimiendo imagen WebP...');
    try {
      const res = await uploadImageWithFallback(file, 'mercado-assets');
      onChange({ ...product, image: res.url });
      setImgCompressionBadge(
        `✓ Optimizada: ${res.originalKB} KB → ${res.compressedKB} KB${res.savedPercent > 0 ? ` (-${res.savedPercent}%)` : ''}`
      );
    } catch (err) {
      console.error('Error comprimiendo/subiendo portada:', err);
      onImageUpload(e);
      setImgCompressionBadge(null);
    } finally {
      setUploadingMainImg(false);
      e.target.value = '';
    }
  };

  const handleUploadBookCover = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBookIdx(idx);
    try {
      const res = await uploadImageWithFallback(file, 'mercado-assets');
      handleUpdateBookItem(idx, { image: res.url });
      setImgCompressionBadge(
        `✓ Tomo ${idx + 1} optimizado: ${res.originalKB} KB → ${res.compressedKB} KB${res.savedPercent > 0 ? ` (-${res.savedPercent}%)` : ''}`
      );
    } catch (err) {
      console.error('Error subiendo portada de tomo:', err);
    } finally {
      setUploadingBookIdx(null);
      e.target.value = '';
    }
  };

  const handleUploadProductPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setPdfCompressionBadge('⏳ Comprimiendo PDF...');
    try {
      const res = await uploadPdfToStorage(file, 'mercado-pdfs');
      onChange({ ...product, pdfUrl: res.url, pdfName: res.name });
      setPdfCompressionBadge(
        `✓ PDF listo: ${res.originalKB} KB → ${res.compressedKB} KB${res.savedPercent > 0 ? ` (-${res.savedPercent}%)` : ''}`
      );
    } catch (err) {
      console.error('Error comprimiendo/subiendo PDF:', err);
      setPdfCompressionBadge('⚠️ No se pudo subir el PDF. Intenta nuevamente.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleSelectType = (nextType: ProductTypeKey) => {
    const nextMeta = PRODUCT_TYPE_META[nextType];
    const isDefaultIcon = !product.icon || product.icon === '📦' || Object.values(PRODUCT_TYPE_META).some(m => m.emoji === product.icon);
    onChange({
      ...product,
      productType: nextType,
      icon: isDefaultIcon ? nextMeta.emoji : product.icon
    });
  };

  const handleSelectCategory = (catId: string) => {
    const catObj = departments.find(c => c.id === catId);
    const inferred = isNew ? inferProductTypeFromCategory(catObj) : null;
    const nextType = inferred || activeType;
    const nextMeta = PRODUCT_TYPE_META[nextType];
    const isDefaultIcon = !product.icon || product.icon === '📦' || Object.values(PRODUCT_TYPE_META).some(m => m.emoji === product.icon);

    onChange({
      ...product,
      category: catId,
      categoryLabel: catObj ? catObj.label : 'General',
      subcategory: undefined,
      productType: nextType,
      icon: isDefaultIcon ? nextMeta.emoji : product.icon
    });
  };

  return createPortal(
    <div className="pm-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header limpio */}
        <div className="pm-header">
          <div className="pm-header-title-wrap">
            <span className="pm-header-emoji">{product.icon || typeMeta.emoji}</span>
            <div>
              <h3>{isNew ? 'Añadir Nuevo Producto' : `Editar: ${product.title || 'Producto'}`}</h3>
              <p>Completa lo esencial en segundos; los detalles extra están en Opciones Avanzadas.</p>
            </div>
          </div>
          <button type="button" className="pm-close-btn" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="pm-body">
          {/* Paso 1: Tipo de producto en pills rápidas */}
          <div className="pm-section">
            <label className="pm-section-label">1. ¿Qué tipo de producto vas a publicar?</label>
            <div className="pm-type-pills">
              {(Object.keys(PRODUCT_TYPE_META) as ProductTypeKey[]).map((key) => {
                const meta = PRODUCT_TYPE_META[key];
                const isActive = activeType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`pm-type-pill ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectType(key)}
                  >
                    <span>{meta.emoji}</span>
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paso 2: Lo Esencial */}
          <div className="pm-section">
            <label className="pm-section-label">2. Información Esencial ({typeMeta.shortLabel})</label>

            {/* Foto + Título */}
            <div className="pm-hero-row">
              <label className="pm-photo-uploader" title="Clic para subir foto (se comprime automáticamente a WebP de alta calidad)">
                {uploadingMainImg ? (
                  <div className="pm-photo-empty">
                    <span style={{ fontSize: '1.5rem' }}>⏳</span>
                    <span>Optimizando...</span>
                  </div>
                ) : product.image ? (
                  <img src={product.image} alt={product.title || 'Producto'} className="pm-photo-preview" />
                ) : (
                  <div className="pm-photo-empty">
                    <span style={{ fontSize: '1.8rem' }}>📷</span>
                    <span>Subir foto</span>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleUploadMainImage}
                />
              </label>

              <div className="pm-hero-fields">
                <div className="pm-field">
                  <label>Nombre del Producto *</label>
                  <input
                    type="text"
                    value={product.title}
                    onChange={(e) => onChange({ ...product, title: e.target.value })}
                    placeholder={typeMeta.titlePlaceholder}
                    required
                  />
                </div>

                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label>Categoría</label>
                    <select
                      value={product.category}
                      onChange={(e) => handleSelectCategory(e.target.value)}
                    >
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.icon} {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {subcats.length > 0 ? (
                    <div className="pm-field">
                      <label>Subcategoría</label>
                      <select
                        value={product.subcategory || ''}
                        onChange={(e) => onChange({ ...product, subcategory: e.target.value || undefined })}
                      >
                        <option value="">General</option>
                        {subcats.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.icon || '🏷️'} {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="pm-field">
                      <label>Tiempo de Entrega</label>
                      <input
                        type="text"
                        value={product.deliveryTime || ''}
                        onChange={(e) => onChange({ ...product, deliveryTime: e.target.value })}
                        placeholder="Ej: 24-48 hrs / Entrega hoy"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {imgCompressionBadge && (
              <div style={{
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#047857',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '0.76rem',
                fontWeight: 700
              }}>
                {imgCompressionBadge}
              </div>
            )}

            {/* Precios */}
            <div className="pm-grid-3">
              <div className="pm-field">
                <label>Precio de Venta (Q) *</label>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={product.price}
                  onChange={(e) => onChange({ ...product, price: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="pm-field">
                <label>Precio Anterior (Opcional)</label>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={product.originalPrice || ''}
                  onChange={(e) => onChange({ ...product, originalPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                  placeholder="Ej: para mostrar oferta"
                />
              </div>

              {subcats.length > 0 ? (
                <div className="pm-field">
                  <label>Tiempo de Entrega</label>
                  <input
                    type="text"
                    value={product.deliveryTime || ''}
                    onChange={(e) => onChange({ ...product, deliveryTime: e.target.value })}
                    placeholder="Ej: 24-48 hrs"
                  />
                </div>
              ) : (
                <div className="pm-field">
                  <label>{typeMeta.contentLabel}</label>
                  <input
                    type="text"
                    value={product.netContent || ''}
                    onChange={(e) => onChange({ ...product, netContent: e.target.value })}
                    placeholder={typeMeta.contentPlaceholder}
                  />
                </div>
              )}
            </div>

            {product.originalPrice && product.originalPrice > product.price && (
              <div className="pm-discount-pill">
                🎉 Ahorro visible para el cliente: <strong>Q {(product.originalPrice - product.price).toFixed(2)}</strong> ({Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}% OFF)
              </div>
            )}

            {/* Campos propios de la vertical */}
            <div className="pm-grid-2">
              <div className="pm-field">
                <label>{typeMeta.creatorFieldLabel}</label>
                <input
                  type="text"
                  value={product.author || ''}
                  onChange={(e) => onChange({ ...product, author: e.target.value })}
                  placeholder={typeMeta.creatorPlaceholder}
                />
              </div>

              <div className="pm-field">
                <label>{typeMeta.targetLabel}</label>
                <input
                  type="text"
                  value={product.gradeOrAge}
                  onChange={(e) => onChange({ ...product, gradeOrAge: e.target.value })}
                  placeholder={typeMeta.targetPlaceholder}
                />
              </div>

              {subcats.length > 0 && (
                <div className="pm-field">
                  <label>{typeMeta.contentLabel}</label>
                  <input
                    type="text"
                    value={product.netContent || ''}
                    onChange={(e) => onChange({ ...product, netContent: e.target.value })}
                    placeholder={typeMeta.contentPlaceholder}
                  />
                </div>
              )}
            </div>

            {/* Descripción breve */}
            <div className="pm-field">
              <label>Descripción Breve (se muestra en la tarjeta)</label>
              <textarea
                rows={2}
                value={product.description}
                onChange={(e) => onChange({ ...product, description: e.target.value })}
                placeholder={typeMeta.descPlaceholder}
              />
            </div>

            {/* Toggles rápidos */}
            <div className="pm-toggles-row">
              <label className="pm-toggle-chip">
                <input
                  type="checkbox"
                  checked={product.inStock ?? true}
                  onChange={(e) => onChange({ ...product, inStock: e.target.checked })}
                />
                <span>🟢 En Stock</span>
              </label>

              <label className="pm-toggle-chip">
                <input
                  type="checkbox"
                  checked={product.isActive ?? true}
                  onChange={(e) => onChange({ ...product, isActive: e.target.checked })}
                />
                <span>👁️ Visible en Tienda</span>
              </label>

              <label className="pm-toggle-chip">
                <input
                  type="checkbox"
                  checked={product.featured ?? false}
                  onChange={(e) => onChange({ ...product, featured: e.target.checked })}
                />
                <span>⭐ Destacar</span>
              </label>
            </div>
          </div>

          {/* Bloque exclusivo Educativo: Colección de 1 a 5 Libros */}
          {activeType === 'educativo' && (
            <div className="pm-section" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <label className="pm-section-label" style={{ color: '#92400e', margin: 0 }}>
                  📚 Formato Editorial Educativo
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className={`pm-type-pill ${!product.isBookCollection ? 'active' : ''}`}
                    onClick={() => handleToggleBookCollection(false)}
                  >
                    📘 Libro Individual
                  </button>
                  <button
                    type="button"
                    className={`pm-type-pill ${product.isBookCollection ? 'active' : ''}`}
                    onClick={() => handleToggleBookCollection(true)}
                  >
                    📚 Colección (1 a 5 libros)
                  </button>
                </div>
              </div>

              {product.isBookCollection && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #fde68a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#78350f' }}>Cantidad de libros:</span>
                      {[1, 2, 3, 4, 5].map(num => {
                        const isCount = (product.bookCollectionItems?.length || 0) === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handleBookCountChange(num)}
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '8px',
                              border: isCount ? '1.5px solid #d97706' : '1px solid #fcd34d',
                              background: isCount ? '#f59e0b' : '#ffffff',
                              color: isCount ? '#ffffff' : '#78350f',
                              fontWeight: 800,
                              fontSize: '0.82rem',
                              cursor: 'pointer'
                            }}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>

                    <label className="pm-toggle-chip" style={{ borderColor: '#fcd34d', background: '#ffffff' }}>
                      <input
                        type="checkbox"
                        checked={product.allowIndividualVolumes ?? false}
                        onChange={(e) => onChange({ ...product, allowIndividualVolumes: e.target.checked })}
                      />
                      <span style={{ color: '#92400e', fontWeight: 700 }}>Permitir comprar tomos sueltos</span>
                    </label>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                    {(product.bookCollectionItems || []).map((book, idx) => (
                      <div
                        key={book.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '68px minmax(0, 1fr)',
                          gap: '12px',
                          background: '#ffffff',
                          border: '1px solid #fde68a',
                          borderRadius: '12px',
                          padding: '10px'
                        }}
                      >
                        <label
                          style={{
                            width: '68px',
                            height: '96px',
                            borderRadius: '8px',
                            border: '1.5px dashed #cbd5e1',
                            background: '#f8fafc',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: '0.68rem',
                            color: '#64748b',
                            textAlign: 'center'
                          }}
                          title={`Subir portada del Tomo ${idx + 1}`}
                        >
                          {uploadingBookIdx === idx ? (
                            <span>⏳</span>
                          ) : book.image ? (
                            <img src={book.image} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <>
                              <span style={{ fontSize: '1.2rem' }}>📖</span>
                              <span>Portada</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => handleUploadBookCover(idx, e)}
                          />
                        </label>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', minWidth: 0 }}>
                          <div className={product.allowIndividualVolumes ? 'pm-grid-3' : 'pm-grid-2'}>
                            <div className="pm-field">
                              <label>Título del Tomo {idx + 1}</label>
                              <input
                                type="text"
                                value={book.title}
                                onChange={(e) => handleUpdateBookItem(idx, { title: e.target.value })}
                                placeholder={`Ej: Tomo ${idx + 1} · Aventuras de Lectura`}
                              />
                            </div>
                            <div className="pm-field">
                              <label>Páginas</label>
                              <input
                                type="number"
                                min="1"
                                value={book.pages || ''}
                                onChange={(e) => handleUpdateBookItem(idx, { pages: parseInt(e.target.value, 10) || undefined })}
                                placeholder="48"
                              />
                            </div>
                            {product.allowIndividualVolumes && (
                              <div className="pm-field">
                                <label>Precio suelto (Q)</label>
                                <input
                                  type="number"
                                  step="0.50"
                                  min="0"
                                  value={book.individualPrice ?? ''}
                                  onChange={(e) => handleUpdateBookItem(idx, { individualPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                                  placeholder="Ej: 85.00"
                                />
                              </div>
                            )}
                          </div>
                          <div className="pm-field">
                            <input
                              type="text"
                              value={book.synopsis || ''}
                              onChange={(e) => handleUpdateBookItem(idx, { synopsis: e.target.value })}
                              placeholder="Sinopsis breve del tomo (1-2 líneas para el lector)..."
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Acordeón Opciones Avanzadas */}
          <div className="pm-advanced-box">
            <button
              type="button"
              className="pm-advanced-trigger"
              onClick={onToggleAdvanced}
              aria-expanded={showAdvanced}
            >
              <span>⚙️ Opciones Avanzadas (Insignias, Ocasión, Detalles, Características, SKU)</span>
              <span style={{ transform: showAdvanced ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}>
                ▾
              </span>
            </button>

            {showAdvanced && (
              <div className="pm-advanced-content">
                {/* Insignia + presets específicos del tipo */}
                <div className="pm-field">
                  <label>Insignia / Etiqueta Destacada</label>
                  <input
                    type="text"
                    value={product.badge || ''}
                    onChange={(e) => onChange({ ...product, badge: e.target.value })}
                    placeholder="Ej: MÁS VENDIDO, HECHO A MANO, OFERTA..."
                  />
                  <div className="pm-chips-row">
                    {typeMeta.recommendedBadges.map(badge => (
                      <button
                        key={badge}
                        type="button"
                        className={`pm-mini-chip ${product.badge === badge ? 'active' : ''}`}
                        onClick={() => onChange({ ...product, badge })}
                      >
                        {badge}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Etiquetas de ocasión */}
                <div className="pm-field">
                  <label>Filtros de Ocasión en Tienda</label>
                  <div className="pm-chips-row">
                    {OCCASION_FILTERS.map(occ => {
                      const tags = product.occasionTags || [];
                      const active = tags.includes(occ.id);
                      return (
                        <button
                          key={occ.id}
                          type="button"
                          className={`pm-mini-chip ${active ? 'active' : ''}`}
                          onClick={() => {
                            const nextTags = active ? tags.filter(t => t !== occ.id) : [...tags, occ.id];
                            onChange({ ...product, occasionTags: nextTags });
                          }}
                        >
                          {occ.icon} {occ.label} {active ? '✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Descripción larga */}
                <div className="pm-field">
                  <label>Descripción Detallada</label>
                  <textarea
                    rows={3}
                    value={product.longDescription}
                    onChange={(e) => onChange({ ...product, longDescription: e.target.value })}
                    placeholder={typeMeta.longDescPlaceholder}
                  />
                </div>

                {/* Características clave adaptadas al tipo */}
                <div className="pm-field">
                  <label>{typeMeta.featuresTitle}</label>
                  <span className="pm-field-hint">{typeMeta.featuresHint}</span>
                  <div className="pm-dynamic-list">
                    {(product.features || []).map((feat, idx) => (
                      <div key={idx} className="pm-dynamic-row">
                        <input
                          type="text"
                          value={feat}
                          onChange={(e) => {
                            const next = [...(product.features || [])];
                            next[idx] = e.target.value;
                            onChange({ ...product, features: next });
                          }}
                          placeholder={typeMeta.featurePlaceholder}
                        />
                        <button
                          type="button"
                          className="pm-row-del"
                          onClick={() => onChange({ ...product, features: (product.features || []).filter((_, i) => i !== idx) })}
                          title="Quitar"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="pm-add-row-btn"
                      onClick={() => onChange({ ...product, features: [...(product.features || []), ''] })}
                    >
                      ＋ Agregar característica
                    </button>
                  </div>
                </div>

                {/* ¿Qué incluye? */}
                <div className="pm-field">
                  <label>¿Qué incluye el paquete / presentación?</label>
                  <div className="pm-dynamic-list">
                    {(product.contents || []).map((item, idx) => (
                      <div key={idx} className="pm-dynamic-row">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => {
                            const next = [...(product.contents || [])];
                            next[idx] = e.target.value;
                            onChange({ ...product, contents: next });
                          }}
                          placeholder={typeMeta.contentsPlaceholder}
                        />
                        <button
                          type="button"
                          className="pm-row-del"
                          onClick={() => onChange({ ...product, contents: (product.contents || []).filter((_, i) => i !== idx) })}
                          title="Quitar"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="pm-add-row-btn"
                      onClick={() => onChange({ ...product, contents: [...(product.contents || []), ''] })}
                    >
                      ＋ Agregar elemento incluido
                    </button>
                  </div>
                </div>

                {/* Detalles adicionales adaptados al tipo */}
                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label>{typeMeta.warrantyLabel}</label>
                    <input
                      type="text"
                      value={product.warranty || ''}
                      onChange={(e) => onChange({ ...product, warranty: e.target.value })}
                      placeholder={typeMeta.warrantyPlaceholder}
                    />
                  </div>

                  <div className="pm-field">
                    <label>{typeMeta.formatLabel}</label>
                    <input
                      type="text"
                      value={product.formatType || ''}
                      onChange={(e) => onChange({ ...product, formatType: e.target.value })}
                      placeholder={typeMeta.formatPlaceholder}
                    />
                  </div>

                  <div className="pm-field">
                    <label>URL de Imagen (Opcional)</label>
                    <input
                      type="text"
                      value={product.image || ''}
                      onChange={(e) => onChange({ ...product, image: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>

                  <div className="pm-field">
                    <label>Código SKU / Referencia</label>
                    <input
                      type="text"
                      value={product.sku || ''}
                      onChange={(e) => onChange({ ...product, sku: e.target.value })}
                      placeholder="Ej: VM-001"
                    />
                  </div>
                </div>

                {/* Adjuntar PDF Comprimido (Ficha Técnica, Catálogo o Muestra de Libro) */}
                <div className="pm-field" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                  <label>📄 PDF Adjunto (Ficha, Catálogo o Muestra · Compresión automática)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#0f172a',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: uploadingPdf ? 'wait' : 'pointer'
                      }}
                    >
                      <span>{uploadingPdf ? '⏳ Comprimiendo PDF...' : '📤 Subir y Comprimir PDF'}</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        style={{ display: 'none' }}
                        disabled={uploadingPdf}
                        onChange={handleUploadProductPdf}
                      />
                    </label>

                    {product.pdfUrl && (
                      <>
                        <a
                          href={product.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0284c7', textDecoration: 'underline' }}
                        >
                          📄 {product.pdfName || 'Ver PDF adjunto'} ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            onChange({ ...product, pdfUrl: undefined, pdfName: undefined });
                            setPdfCompressionBadge(null);
                          }}
                          style={{
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          ✕ Quitar
                        </button>
                      </>
                    )}
                  </div>
                  {pdfCompressionBadge && (
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857', marginTop: '4px' }}>
                      {pdfCompressionBadge}
                    </span>
                  )}
                </div>

                {/* Suite + Emoji */}
                <div className="pm-grid-2">
                  <div className="pm-field">
                    <label>Suite o Paquete Asociado</label>
                    <select
                      value={product.collectionId || ''}
                      onChange={(e) => {
                        const colId = e.target.value;
                        const col = collections.find(c => c.id === colId);
                        onChange({
                          ...product,
                          collectionId: colId || undefined,
                          collectionName: col ? col.title : undefined
                        });
                      }}
                    >
                      <option value="">Producto Individual</option>
                      {collections.map(col => (
                        <option key={col.id} value={col.id}>
                          📦 {col.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pm-field">
                    <label>Emoji Representativo</label>
                    <div className="pm-chips-row">
                      {popularEmojis.slice(0, 12).map(em => (
                        <button
                          key={em}
                          type="button"
                          className={`pm-emoji-btn ${product.icon === em ? 'active' : ''}`}
                          onClick={() => onChange({ ...product, icon: em })}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Métricas y exclusivo */}
                <div className="pm-grid-3">
                  <div className="pm-field">
                    <label>Estrellas (1.0 - 5.0)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="5"
                      value={product.rating}
                      onChange={(e) => onChange({ ...product, rating: parseFloat(e.target.value) || 5.0 })}
                    />
                  </div>
                  <div className="pm-field">
                    <label>Reseñas</label>
                    <input
                      type="number"
                      min="0"
                      value={product.reviewsCount}
                      onChange={(e) => onChange({ ...product, reviewsCount: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                  <div className="pm-field">
                    <label>Vendidos</label>
                    <input
                      type="number"
                      min="0"
                      value={product.soldCount || 0}
                      onChange={(e) => onChange({ ...product, soldCount: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                </div>

                <label className="pm-toggle-chip" style={{ alignSelf: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={product.onlySoldAsPack ?? false}
                    onChange={(e) => onChange({ ...product, onlySoldAsPack: e.target.checked })}
                  />
                  <span>🔒 Solo se vende dentro de Suite / Paquete</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Footer limpio */}
        <div className="pm-footer">
          <button type="button" className="pm-btn-cancel" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="pm-btn-save" onClick={onSave}>
            💾 Guardar Producto
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
