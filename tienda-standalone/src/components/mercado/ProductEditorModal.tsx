import React from 'react';
import { createPortal } from 'react-dom';
import {
  PRODUCT_TYPE_META,
  OCCASION_FILTERS,
  getCategorySubcategories,
  inferProductTypeFromCategory,
  type ProductTypeKey,
  type MercadoProduct,
  type MercadoCategory,
  type BookCollection
} from '../../data/mercadoData';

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
  const activeType = (product.productType || 'fisico') as ProductTypeKey;
  const typeMeta = PRODUCT_TYPE_META[activeType] || PRODUCT_TYPE_META.fisico;
  const selectedDept = departments.find(d => d.id === product.category);
  const subcats = getCategorySubcategories(selectedDept).filter(s => !s.route);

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
              <label className="pm-photo-uploader" title="Clic para subir foto del producto">
                {product.image ? (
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
                  onChange={onImageUpload}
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
