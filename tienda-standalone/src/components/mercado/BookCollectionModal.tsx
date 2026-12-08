import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { MercadoProduct, BookCollectionItem } from '../../data/mercadoData';
import { soundEffects } from '../../utils/soundEffects';
import './BookCollectionModal.css';

interface BookCollectionModalProps {
  product: MercadoProduct;
  whatsappPhone: string;
  onAddCollectionToCart: (product: MercadoProduct) => void;
  onAddSingleVolumeToCart: (product: MercadoProduct, volume: BookCollectionItem, volumeIndex: number) => void;
  onShare: (product: MercadoProduct) => void;
  onEditProduct?: (product: MercadoProduct) => void;
  onClose: () => void;
}

export default function BookCollectionModal({
  product,
  whatsappPhone,
  onAddCollectionToCart,
  onAddSingleVolumeToCart,
  onShare,
  onEditProduct,
  onClose
}: BookCollectionModalProps) {
  const volumes = product.bookCollectionItems || [];
  const hasGeneralCover = Boolean(product.image);
  // -1 representa la Portada General de la colección; 0..N-1 representan cada tomo
  const [activeIndex, setActiveIndex] = useState<number>(hasGeneralCover ? -1 : 0);

  const isViewingGeneral = activeIndex === -1 && hasGeneralCover;
  const activeVolume = !isViewingGeneral ? (volumes[activeIndex] || volumes[0]) : null;
  const totalPages = volumes.reduce((acc, v) => acc + (v.pages || 0), 0);
  const sumIndividualPrices = product.allowIndividualVolumes
    ? volumes.reduce((acc, v) => acc + (v.individualPrice || 0), 0)
    : 0;
  const comparePrice = product.originalPrice && product.originalPrice > product.price
    ? product.originalPrice
    : (sumIndividualPrices > product.price ? sumIndividualPrices : undefined);
  const savings = comparePrice ? comparePrice - product.price : 0;

  const schoolWhatsAppUrl = (() => {
    const lines = [
      '¡Hola volckan.mercado! 👋',
      `Me interesa cotizar la colección educativa *${product.title}* (${volumes.length} ${volumes.length === 1 ? 'tomo' : 'tomos'}):`,
      ...volumes.map((v, i) => `  • Tomo ${i + 1}: ${v.title}${v.pages ? ` (${v.pages} págs.)` : ''}`),
      '',
      `💰 Precio colección: Q ${product.price.toFixed(2)}`,
      '¿Podrían brindarme información para pedido por volumen / colegio? ¡Gracias!'
    ];
    return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
  })();

  const activeVolumePrice = activeVolume?.individualPrice && activeVolume.individualPrice > 0
    ? activeVolume.individualPrice
    : Math.round((product.price / Math.max(1, volumes.length)) * 100) / 100;

  return createPortal(
    <div className="bcm-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bcm-modal" onClick={(e) => e.stopPropagation()}>
        {/* Top bar editorial */}
        <div className="bcm-topbar">
          <div className="bcm-topbar-pills">
            <span className="bcm-pill-collection">
              📚 Colección Educativa · {volumes.length} {volumes.length === 1 ? 'Tomo' : 'Tomos'}
            </span>
            {product.gradeOrAge && (
              <span className="bcm-pill-meta">🎯 {product.gradeOrAge}</span>
            )}
            {product.allowIndividualVolumes && (
              <span className="bcm-pill-single">📘 Venta por tomo disponible</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {onEditProduct && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onEditProduct(product);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: '1px solid #fdba74',
                  background: '#fff7ed',
                  color: '#c2410c',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
                title="Editar información de esta colección"
              >
                ✏️ Editar
              </button>
            )}
            <button type="button" className="bcm-close-btn" onClick={onClose} aria-label="Cerrar colección">
              ✕
            </button>
          </div>
        </div>

        {/* Cuerpo editorial 2 columnas */}
        <div className="bcm-body">
          {/* ZONA IZQUIERDA: Escenario Editorial + Estantería de Portada General y 1 a 5 tomos */}
          <div className="bcm-stage-col">
            <div className="bcm-book-stage">
              <div className={`bcm-book-frame ${isViewingGeneral ? 'is-general-cover' : ''}`}>
                {isViewingGeneral && product.image ? (
                  <img
                    src={product.image}
                    alt={product.title}
                    className="bcm-book-cover-img is-general"
                  />
                ) : activeVolume?.image || product.image ? (
                  <img
                    src={activeVolume?.image || product.image}
                    alt={activeVolume?.title || product.title}
                    className="bcm-book-cover-img"
                  />
                ) : (
                  <div className="bcm-book-cover-fallback">
                    <span className="bcm-fallback-vol">TOMO {activeIndex + 1}</span>
                    <span className="bcm-fallback-emoji">📖</span>
                    <strong>{activeVolume?.title || product.title}</strong>
                  </div>
                )}
              </div>

              <div className="bcm-stage-caption">
                {isViewingGeneral ? (
                  <strong>✨ Portada General de la Colección ({volumes.length} {volumes.length === 1 ? 'tomo' : 'tomos'})</strong>
                ) : (
                  <>
                    <strong>Tomo {activeIndex + 1} de {volumes.length}</strong>
                    {activeVolume?.pages ? <span> · {activeVolume.pages} páginas</span> : null}
                  </>
                )}
              </div>
            </div>

            {/* Estantería interactiva: Portada General + Tomos */}
            {(hasGeneralCover || volumes.length > 0) && (
              <div className="bcm-shelf-wrap">
                <div className="bcm-shelf-header">
                  <span>Portada y tomos incluidos ({volumes.length})</span>
                  <small>Toca un libro para ver su sinopsis</small>
                </div>
                <div className="bcm-shelf-row">
                  {hasGeneralCover && (
                    <button
                      type="button"
                      className={`bcm-shelf-item ${isViewingGeneral ? 'active' : ''}`}
                      onClick={() => {
                        soundEffects.playClick();
                        setActiveIndex(-1);
                      }}
                    >
                      <div className="bcm-shelf-thumb">
                        <img src={product.image} alt="Portada general" />
                        <span className="bcm-shelf-num" style={{ background: '#f97316' }}>★</span>
                      </div>
                      <span className="bcm-shelf-title">General</span>
                    </button>
                  )}
                  {volumes.map((vol, idx) => {
                    const isCurrent = idx === activeIndex;
                    return (
                      <button
                        key={vol.id || idx}
                        type="button"
                        className={`bcm-shelf-item ${isCurrent ? 'active' : ''}`}
                        onClick={() => {
                          soundEffects.playClick();
                          setActiveIndex(idx);
                        }}
                      >
                        <div className="bcm-shelf-thumb">
                          {vol.image ? (
                            <img src={vol.image} alt={vol.title} />
                          ) : (
                            <div className="bcm-shelf-thumb-placeholder">
                              <span>📖</span>
                              <small>T{idx + 1}</small>
                            </div>
                          )}
                          <span className="bcm-shelf-num">{idx + 1}</span>
                        </div>
                        <span className="bcm-shelf-title">{vol.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ZONA DERECHA: Ficha Editorial + Tomo Activo + Compra */}
          <div className="bcm-info-col">
            <h2 className="bcm-title">{product.title}</h2>
            <p className="bcm-byline">
              por <strong>{product.author || 'volckan.mercado'}</strong> · Autor / Editorial
            </p>

            {/* Tira de atributos editoriales */}
            <div className="bcm-editorial-strip">
              <div className="bcm-attr">
                <span className="bcm-attr-label">Tomos</span>
                <strong>📚 {volumes.length}</strong>
              </div>
              {totalPages > 0 && (
                <div className="bcm-attr">
                  <span className="bcm-attr-label">Extensión</span>
                  <strong>📄 {totalPages} págs.</strong>
                </div>
              )}
              <div className="bcm-attr">
                <span className="bcm-attr-label">Entrega</span>
                <strong>🚚 {product.deliveryTime || '24-48 hrs'}</strong>
              </div>
              {product.formatType && (
                <div className="bcm-attr">
                  <span className="bcm-attr-label">Formato</span>
                  <strong>🎨 {product.formatType}</strong>
                </div>
              )}
            </div>

            {/* Caja de precio de colección completa */}
            <div className="bcm-price-card">
              <div className="bcm-price-top">
                <span className="bcm-price-label">Colección Completa ({volumes.length} {volumes.length === 1 ? 'libro' : 'libros'})</span>
                <div className="bcm-price-numbers">
                  <span className="bcm-price-main">Q {product.price.toFixed(2)}</span>
                  {comparePrice && (
                    <span className="bcm-price-old">Q {comparePrice.toFixed(2)}</span>
                  )}
                </div>
              </div>
              {savings > 0 && (
                <div className="bcm-savings-tag">
                  🎉 Ahorras Q {savings.toFixed(2)} llevando la colección completa
                </div>
              )}

              <div className="bcm-primary-actions">
                <button
                  type="button"
                  className="bcm-btn-buy-collection"
                  onClick={() => {
                    onAddCollectionToCart(product);
                    onClose();
                  }}
                >
                  🛒 Agregar Colección Completa ({volumes.length})
                </button>
                <div className="bcm-secondary-actions">
                  <a
                    href={schoolWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bcm-btn-school-wa"
                    onClick={() => soundEffects.playClick()}
                  >
                    🏫 Cotizar para Colegio (WhatsApp)
                  </a>
                  <button
                    type="button"
                    className="bcm-btn-share"
                    onClick={() => onShare(product)}
                    title="Compartir colección"
                  >
                    🔗
                  </button>
                </div>
              </div>
            </div>

            {/* Micro-ficha del tomo seleccionado (+ opción de compra individual) */}
            {activeVolume && (
              <div className="bcm-volume-spotlight">
                <div className="bcm-volume-head">
                  <div>
                    <span className="bcm-volume-kicker">📖 Tomo {activeIndex + 1} seleccionado</span>
                    <h4>{activeVolume.title}</h4>
                  </div>
                  {activeVolume.pages && (
                    <span className="bcm-volume-pages">{activeVolume.pages} págs.</span>
                  )}
                </div>

                <p className="bcm-volume-synopsis">
                  {activeVolume.synopsis || product.description || 'Edición ilustrada cuidadosamente diseñada para fomentar el aprendizaje y el hábito lector.'}
                </p>

                {product.allowIndividualVolumes && (
                  <div className="bcm-single-buy-row">
                    <div>
                      <span className="bcm-single-label">¿Prefieres llevar solo este libro?</span>
                      <strong className="bcm-single-price">Q {activeVolumePrice.toFixed(2)}</strong>
                    </div>
                    <button
                      type="button"
                      className="bcm-btn-buy-single"
                      onClick={() => {
                        onAddSingleVolumeToCart(product, activeVolume, activeIndex);
                        onClose();
                      }}
                    >
                      📘 Agregar solo Tomo {activeIndex + 1}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Descripción general y competencias */}
            {(product.longDescription || (product.features && product.features.length > 0)) && (
              <div className="bcm-details-block">
                {product.longDescription && (
                  <p className="bcm-long-desc">{product.longDescription}</p>
                )}
                {product.features && product.features.length > 0 && (
                  <div className="bcm-features-list">
                    {product.features.map((feat, i) => (
                      <span key={i} className="bcm-feature-pill">✓ {feat}</span>
                    ))}
                  </div>
                )}
                {product.pdfUrl && (
                  <a
                    href={product.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      alignSelf: 'flex-start',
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
                    📄 Ver / Descargar Muestra PDF ({product.pdfName || 'PDF'})
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
