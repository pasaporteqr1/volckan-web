import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStoreConfig } from '../../context/StoreConfigContext';
import {
  BRAND_ROLE_LABELS,
  QUOTATION_STATUS_META,
  computeDiscountPerUnit,
  computeQuotationLineTotal,
  formatMoney,
  resolveQuotationItemsAndTotals,
  type BrandProfile,
  type BrandRole,
  type Quotation,
  type QuotationItem,
  type QuotationStatus,
} from '../../data/quotationData';
import { generateQuotationPdf } from '../../utils/quotationPdf';
import { uploadImageToStorage } from '../../utils/imageUpload';
import { soundEffects } from '../../utils/soundEffects';
import './AdminQuotationsTab.css';

interface AdminQuotationsTabProps {
  initialQuoteId?: string | null;
  onShowToast: (msg: string) => void;
}

const extractGtLocalDigits = (raw?: string): string => {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('502') && digits.length > 8) {
    return digits.slice(3, 11);
  }
  return digits.slice(0, 8);
};

const formatGtLocalDisplay = (digits: string): string => {
  const clean = digits.replace(/\D/g, '').slice(0, 8);
  if (clean.length > 4) return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  return clean;
};

const createEmptyBrand = (): BrandProfile => ({
  id: `brand-${Date.now()}`,
  name: '',
  legalName: '',
  role: 'fabricante',
  roleLabel: 'Marca Fabricante',
  tagline: '',
  logoUrl: '',
  whatsapp: '50246741239',
  email: '',
  website: 'www.volckan.com/mercado',
  nit: '',
  colors: {
    primary: '#6d28d9',
    secondary: '#10b981',
    accent: '#06b6d4',
  },
  bankAccount: {
    bankName: '',
    accountNumber: '',
    accountType: 'Monetaria · Quetzales (GTQ)',
    accountHolder: '',
    notes: '',
  },
});

const createEmptyQuotation = (defaultBrandId: string, existingCount: number): Quotation => {
  const today = new Date().toISOString().slice(0, 10);
  const seq = String(existingCount + 1).padStart(3, '0');
  return {
    id: `cot-${Date.now()}`,
    quoteNumber: `COT-VLK-${new Date().getFullYear()}-${seq}`,
    brandId: defaultBrandId,
    issuedVia: 'volckan.mercado · Tienda en Línea',
    clientName: '',
    clientContact: '',
    clientNit: '',
    clientPhone: '',
    clientEmail: '',
    issueDate: today,
    validDays: 15,
    currency: 'Q',
    depositPercent: 50,
    items: [
      {
        id: `item-${Date.now()}`,
        title: '',
        description: '',
        quantity: 1,
        unitPrice: 0,
        discountPercent: 0,
      },
    ],
    deliveryTime: 'Coordinación de entrega en 3 a 5 días hábiles posteriores a la confirmación.',
    paymentTerms: '50% de anticipo al confirmar y 50% contra entrega (depósito o transferencia).',
    notes: '',
    status: 'borrador',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export default function AdminQuotationsTab({ initialQuoteId, onShowToast }: AdminQuotationsTabProps) {
  const { brands, quotations, products, saveBrands, saveQuotations } = useStoreConfig();

  const [section, setSection] = useState<'cotizaciones' | 'marcas'>('cotizaciones');
  const [editingQuote, setEditingQuote] = useState<Quotation | null>(null);
  const [editingBrand, setEditingBrand] = useState<BrandProfile | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [exportingQuoteId, setExportingQuoteId] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const handledInitialIdRef = useRef<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Abre la cotización indicada por ?quoteId= UNA SOLA VEZ (evita sobrescribir cambios sin guardar al actualizar Firestore)
  useEffect(() => {
    if (!initialQuoteId || handledInitialIdRef.current === initialQuoteId) return;
    if (quotations.length > 0) {
      const found = quotations.find((q) => q.id === initialQuoteId);
      if (found) {
        handledInitialIdRef.current = initialQuoteId;
        setSection('cotizaciones');
        setEditingQuote({
          ...found,
          items: found.items.map((it) => ({ ...it })),
        });
      }
    }
  }, [initialQuoteId, quotations]);

  const getPublicQuoteUrl = (quoteId: string) => {
    if (typeof window === 'undefined') return `https://www.volckan.com/mercado/#/cotizacion/${quoteId}`;
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    return `${origin}${pathname}/#/cotizacion/${quoteId}`;
  };

  const handleCopyQuoteLink = async (quoteId: string) => {
    soundEffects.playClick();
    const url = getPublicQuoteUrl(quoteId);
    try {
      await navigator.clipboard.writeText(url);
      onShowToast('🔗 Enlace de cotización copiado al portapapeles');
    } catch {
      window.prompt('Copia el enlace de la cotización:', url);
    }
  };

  const handleQuickDownloadPdf = async (quote: Quotation) => {
    if (exportingQuoteId) return;
    soundEffects.playClick();
    setExportingQuoteId(quote.id);
    try {
      const brand = brands.find((b) => b.id === quote.brandId) || brands[0];
      if (!brand) throw new Error('No hay marca configurada');
      const { items, totals } = resolveQuotationItemsAndTotals(quote, products);
      await generateQuotationPdf({
        quotation: quote,
        brand,
        items,
        totals,
        shareUrl: getPublicQuoteUrl(quote.id),
      });
      soundEffects.playSuccessFanfare();
      onShowToast(`📄 PDF de ${quote.quoteNumber} descargado`);
    } catch (err) {
      console.error(err);
      onShowToast('❌ Error generando PDF');
    } finally {
      setExportingQuoteId(null);
    }
  };

  const handleDuplicateQuote = async (quote: Quotation) => {
    soundEffects.playClick();
    const seq = String(quotations.length + 1).padStart(3, '0');
    const now = new Date().toISOString();
    const copy: Quotation = {
      ...quote,
      id: `cot-${Date.now()}`,
      quoteNumber: `${quote.quoteNumber.replace(/-\d+$/, '')}-${seq}`,
      clientName: `${quote.clientName} (Copia)`,
      issueDate: now.slice(0, 10),
      status: 'borrador',
      items: quote.items.map((it, i) => ({ ...it, id: `item-${Date.now()}-${i}` })),
      createdAt: now,
      updatedAt: now,
    };
    await saveQuotations([copy, ...quotations]);
    onShowToast(`📋 Cotización duplicada como ${copy.quoteNumber}`);
  };

  const handleQuickStatusChange = async (quoteId: string, status: QuotationStatus) => {
    soundEffects.playClick();
    const next = quotations.map((q) =>
      q.id === quoteId ? { ...q, status, updatedAt: new Date().toISOString() } : q
    );
    await saveQuotations(next);
    onShowToast(`✓ Estado actualizado a "${QUOTATION_STATUS_META[status].label}"`);
  };

  // --- CRUD Cotizaciones ---
  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuote) return;
    if (!editingQuote.clientName.trim()) {
      onShowToast('⚠️ Ingresa el nombre del cliente o institución');
      return;
    }
    const cleanItems = editingQuote.items.filter((it) => it.title.trim().length > 0);
    if (cleanItems.length === 0) {
      onShowToast('⚠️ Agrega al menos un producto a la cotización');
      return;
    }

    setSavingItem(true);
    try {
      const now = new Date().toISOString();
      const slugBase = editingQuote.id.trim() || `cot-${Date.now()}`;
      const finalQuote: Quotation = {
        ...editingQuote,
        id: slugBase.toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
        clientName: editingQuote.clientName.trim(),
        items: cleanItems,
        updatedAt: now,
      };
      const exists = quotations.some((q) => q.id === finalQuote.id);
      const next = exists
        ? quotations.map((q) => (q.id === finalQuote.id ? finalQuote : q))
        : [finalQuote, ...quotations];

      await saveQuotations(next);
      setEditingQuote(null);
      soundEffects.playSuccessFanfare();
      onShowToast(`✅ Cotización ${finalQuote.quoteNumber} guardada y sincronizada`);
    } catch (err) {
      console.error(err);
      onShowToast('❌ Error guardando cotización');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteQuote = async (quote: Quotation) => {
    if (!window.confirm(`¿Eliminar la cotización ${quote.quoteNumber} (${quote.clientName})?`)) return;
    soundEffects.playClick();
    await saveQuotations(quotations.filter((q) => q.id !== quote.id));
    onShowToast(`🗑️ Cotización ${quote.quoteNumber} eliminada`);
  };

  const handleAddQuoteItem = () => {
    if (!editingQuote) return;
    const newItem: QuotationItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: '',
      description: '',
      quantity: 1,
      unitPrice: 0,
      discountPercent: 0,
    };
    setEditingQuote({ ...editingQuote, items: [...editingQuote.items, newItem] });
  };

  const handlePickCatalogProduct = (itemId: string, productId: string) => {
    if (!editingQuote) return;
    if (!productId) {
      setEditingQuote({
        ...editingQuote,
        items: editingQuote.items.map((it) => (it.id === itemId ? { ...it, productId: undefined } : it)),
      });
      return;
    }
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setEditingQuote({
      ...editingQuote,
      items: editingQuote.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              productId: prod.id,
              title: prod.title,
              description: prod.description?.slice(0, 140) || it.description || '',
              image: prod.image,
              unitPrice: prod.price,
            }
          : it
      ),
    });
  };

  const handleUpdateQuoteItem = (itemId: string, patch: Partial<QuotationItem>) => {
    if (!editingQuote) return;
    setEditingQuote({
      ...editingQuote,
      items: editingQuote.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  };

  const handleRemoveQuoteItem = (itemId: string) => {
    if (!editingQuote) return;
    setEditingQuote({
      ...editingQuote,
      items: editingQuote.items.filter((it) => it.id !== itemId),
    });
  };

  // --- CRUD Proveedores / Marcas / Socios ---
  const handleBrandLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingBrand) return;
    setUploadingLogo(true);
    try {
      const url = await uploadImageToStorage(file, 'brand-logos');
      setEditingBrand((prev) => (prev ? { ...prev, logoUrl: url } : prev));
      onShowToast('✅ Logotipo de marca cargado');
    } catch (err) {
      console.error(err);
      onShowToast('❌ Error al subir el logotipo');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBrand) return;
    if (!editingBrand.name.trim() || !editingBrand.legalName.trim()) {
      onShowToast('⚠️ Ingresa el nombre comercial y la razón social');
      return;
    }

    setSavingItem(true);
    try {
      const cleanId = (editingBrand.id.trim() || editingBrand.name)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-');

      const finalBrand: BrandProfile = {
        ...editingBrand,
        id: cleanId,
        name: editingBrand.name.trim(),
        legalName: editingBrand.legalName.trim(),
        roleLabel: editingBrand.roleLabel.trim() || BRAND_ROLE_LABELS[editingBrand.role],
      };

      const exists = brands.some((b) => b.id === finalBrand.id);
      const next = exists
        ? brands.map((b) => (b.id === finalBrand.id ? finalBrand : b))
        : [...brands, finalBrand];

      await saveBrands(next);
      setEditingBrand(null);
      soundEffects.playSuccessFanfare();
      onShowToast(`🏢 Marca "${finalBrand.name}" guardada exitosamente`);
    } catch (err) {
      console.error(err);
      onShowToast('❌ Error guardando marca/proveedor');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteBrand = async (brand: BrandProfile) => {
    if (brands.length <= 1) {
      onShowToast('⚠️ Debe quedar al menos una marca configurada');
      return;
    }
    if (!window.confirm(`¿Eliminar el perfil de "${brand.name}"?`)) return;
    soundEffects.playClick();
    await saveBrands(brands.filter((b) => b.id !== brand.id));
    onShowToast(`🗑️ Marca "${brand.name}" eliminada`);
  };

  const editingQuoteSummary = editingQuote
    ? resolveQuotationItemsAndTotals(editingQuote, products).totals
    : null;

  return (
    <div className="aq-wrapper animate-fade-in">
      {/* Sub-navegación interna: Cotizaciones vs Proveedores/Marcas/Socios */}
      <div className="aq-top-bar">
        <div className="aq-segmented-tabs">
          <button
            type="button"
            className={`aq-seg-btn ${section === 'cotizaciones' ? 'active' : ''}`}
            onClick={() => {
              soundEffects.playClick();
              setSection('cotizaciones');
            }}
          >
            <span>🧾</span>
            <span>Cotizaciones ({quotations.length})</span>
          </button>
          <button
            type="button"
            className={`aq-seg-btn ${section === 'marcas' ? 'active' : ''}`}
            onClick={() => {
              soundEffects.playClick();
              setSection('marcas');
            }}
          >
            <span>🏢</span>
            <span>Proveedores, Marcas y Socios ({brands.length})</span>
          </button>
        </div>

        {section === 'cotizaciones' ? (
          <button
            type="button"
            className="btn-mercado-primary admin-context-add-btn"
            onClick={() => {
              soundEffects.playClick();
              setEditingQuote(createEmptyQuotation(brands[0]?.id || 'lluvia-de-ideas', quotations.length));
            }}
          >
            ＋ Nueva Cotización
          </button>
        ) : (
          <button
            type="button"
            className="btn-mercado-primary admin-context-add-btn"
            onClick={() => {
              soundEffects.playClick();
              setEditingBrand(createEmptyBrand());
            }}
          >
            ＋ Nueva Marca / Proveedor
          </button>
        )}
      </div>

      {/* SECCIÓN 1: LISTADO DE COTIZACIONES */}
      {section === 'cotizaciones' && (
        <div className="aq-cards-grid">
          {quotations.map((quote) => {
            const brand = brands.find((b) => b.id === quote.brandId) || brands[0];
            const { items: resolvedItems, totals } = resolveQuotationItemsAndTotals(quote, products);
            const shareUrl = getPublicQuoteUrl(quote.id);
            const phone = (brand?.whatsapp || '50246741239').replace(/[^0-9]/g, '');
            const totalText = totals.hasAnyPrice
              ? `${formatMoney(quote.currency, totals.grandTotal)}${totals.hasPendingPrices ? ' (parcial)' : ''}`
              : 'por confirmar';
            const waShare = `https://wa.me/${phone}?text=${encodeURIComponent(
              `Hola *${quote.clientName}*, compartimos la cotización *${quote.quoteNumber}* emitida por *${brand?.name || 'Volckan'}* (${totals.totalUnits} uds. · Total: ${totalText}):\n${shareUrl}`
            )}`;

            return (
              <div key={quote.id} className="aq-quote-card">
                <div
                  className="aq-card-accent-bar"
                  style={{
                    background: brand
                      ? `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent}, ${brand.colors.secondary})`
                      : '#182442',
                  }}
                />
                <div className="aq-quote-card-body">
                  <div className="aq-quote-card-head">
                    <div>
                      <span className="aq-quote-num">{quote.quoteNumber}</span>
                      <h4 className="aq-quote-client">{quote.clientName}</h4>
                    </div>
                    <select
                      className={`aq-status-select ${quote.status}`}
                      value={quote.status}
                      onChange={(e) => handleQuickStatusChange(quote.id, e.target.value as QuotationStatus)}
                      title="Cambiar estado de la cotización"
                    >
                      <option value="borrador">Borrador</option>
                      <option value="enviada">Enviada</option>
                      <option value="aprobada">Aprobada</option>
                      <option value="vencida">Vencida</option>
                    </select>
                  </div>

                  {brand && (
                    <div className="aq-brand-chip">
                      <span
                        className="aq-brand-dot"
                        style={{ background: brand.colors.primary }}
                      />
                      <span>
                        Emite: <strong>{brand.name}</strong> ({brand.roleLabel})
                      </span>
                    </div>
                  )}

                  <div className="aq-quote-items-preview">
                    {resolvedItems.map((it) => (
                      <div key={it.id} className="aq-item-mini-row">
                        <span>
                          {it.quantity} × {it.title}
                          {it.discountPerUnit > 0 && (
                            <small className="aq-mini-disc">
                              {' '}(-{formatMoney(quote.currency, it.discountPerUnit)} c/u)
                            </small>
                          )}
                        </span>
                        <strong className={it.resolvedUnitPrice > 0 ? '' : 'aq-pending-lbl'}>
                          {it.resolvedUnitPrice > 0
                            ? formatMoney(quote.currency, it.lineTotal)
                            : 'Por definir'}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className="aq-quote-summary-row">
                    <span>
                      {totals.totalUnits} uds. · {quote.issueDate}
                      {totals.hasPendingPrices && totals.hasAnyPrice
                        ? ` · (${totals.pricedLinesCount}/${resolvedItems.length} con precio)`
                        : ''}
                    </span>
                    <strong className="aq-quote-total-val">
                      {totals.hasAnyPrice
                        ? formatMoney(quote.currency, totals.grandTotal)
                        : 'Asignar precios'}
                    </strong>
                  </div>

                  <div className="aq-card-actions">
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aq-btn-action primary"
                    >
                      👁️ Ver ↗
                    </a>
                    <button
                      type="button"
                      className="aq-btn-action"
                      onClick={() => handleQuickDownloadPdf(quote)}
                      disabled={exportingQuoteId === quote.id}
                      title="Descargar PDF vectorial"
                    >
                      {exportingQuoteId === quote.id ? '⏳…' : '📄 PDF'}
                    </button>
                    <button
                      type="button"
                      className="aq-btn-action"
                      onClick={() => handleCopyQuoteLink(quote.id)}
                      title="Copiar enlace público"
                    >
                      🔗 Link
                    </button>
                    <a
                      href={waShare}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aq-btn-action wa"
                      title="Enviar por WhatsApp"
                    >
                      💬
                    </a>
                    <button
                      type="button"
                      className="aq-btn-action"
                      onClick={() => {
                        soundEffects.playClick();
                        setEditingQuote({
                          ...quote,
                          items: quote.items.map((it) => ({ ...it })),
                        });
                      }}
                      title="Editar cotización"
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="aq-btn-action"
                      onClick={() => handleDuplicateQuote(quote)}
                      title="Duplicar cotización"
                    >
                      📋
                    </button>
                    <button
                      type="button"
                      className="aq-btn-action danger"
                      onClick={() => handleDeleteQuote(quote)}
                      title="Eliminar cotización"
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

      {/* SECCIÓN 2: PROVEEDORES, MARCAS Y SOCIOS */}
      {section === 'marcas' && (
        <div className="aq-cards-grid">
          {brands.map((brand) => (
            <div key={brand.id} className="aq-brand-card">
              <div
                className="aq-brand-card-banner"
                style={{
                  background: `linear-gradient(125deg, ${brand.colors.primary} 0%, ${brand.colors.accent} 100%)`,
                }}
              >
                <div className="aq-brand-banner-top">
                  <span className="aq-brand-role-tag">{brand.roleLabel}</span>
                  {brand.logoUrl && (
                    <img src={brand.logoUrl} alt={brand.name} className="aq-brand-card-logo" />
                  )}
                </div>
                <h4>{brand.name}</h4>
                <small>{brand.legalName}</small>
              </div>

              <div className="aq-brand-card-body">
                <div className="aq-palette-row">
                  <span>Paleta de Marca:</span>
                  <div className="aq-swatches">
                    <span className="aq-swatch" style={{ background: brand.colors.primary }} title={`Primario: ${brand.colors.primary}`} />
                    <span className="aq-swatch" style={{ background: brand.colors.secondary }} title={`Secundario: ${brand.colors.secondary}`} />
                    <span className="aq-swatch" style={{ background: brand.colors.accent }} title={`Acento: ${brand.colors.accent}`} />
                  </div>
                </div>

                <div className="aq-bank-preview">
                  {brand.bankAccount.bankName && (
                    <div><strong>Banco:</strong> {brand.bankAccount.bankName}</div>
                  )}
                  <div><strong>Cuenta:</strong> {brand.bankAccount.accountNumber}</div>
                  <div><strong>Tipo:</strong> {brand.bankAccount.accountType}</div>
                  <div><strong>Titular:</strong> {brand.bankAccount.accountHolder}</div>
                </div>

                <div className="aq-card-actions">
                  <button
                    type="button"
                    className="aq-btn-action primary"
                    onClick={() => {
                      soundEffects.playClick();
                      setSection('cotizaciones');
                      setEditingQuote(createEmptyQuotation(brand.id, quotations.length));
                    }}
                  >
                    🧾 Cotizar con esta marca
                  </button>
                  <button
                    type="button"
                    className="aq-btn-action"
                    onClick={() => {
                      soundEffects.playClick();
                      setEditingBrand({
                        ...brand,
                        colors: { ...brand.colors },
                        bankAccount: { ...brand.bankAccount },
                      });
                    }}
                  >
                    ✏️ Editar
                  </button>
                  <button
                    type="button"
                    className="aq-btn-action danger"
                    onClick={() => handleDeleteBrand(brand)}
                    title="Eliminar marca"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL EDITOR DE COTIZACIÓN */}
      {editingQuote && createPortal(
        <div className="admin-modal-overlay animate-fade-in">
          <div
            className="admin-mercado-modal aq-modal animate-scale-up"
            style={{ maxWidth: '820px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className="modal-title-icon">🧾</span>
                <div>
                  <h3 className="admin-modal-title">
                    {quotations.some((q) => q.id === editingQuote.id)
                      ? `Editar Cotización ${editingQuote.quoteNumber}`
                      : 'Nueva Cotización Comercial'}
                  </h3>
                  <span className="admin-modal-subtitle">
                    Configura emisor, cliente, artículos y descuentos para generar el enlace y PDF
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setEditingQuote(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuote} className="aq-modal-form">
              <div className="admin-modal-body-scroll aq-modal-scroll">
                {/* SECCIÓN 1: EMISOR Y DOCUMENTO */}
                <div className="aq-section-card">
                  <div className="aq-section-title">🏢 Emisor y Documento</div>
                  <div className="aq-form-grid-3">
                    <div className="aq-field">
                      <label>Marca / Proveedor Emisor *</label>
                      <select
                        value={editingQuote.brandId}
                        onChange={(e) => setEditingQuote({ ...editingQuote, brandId: e.target.value })}
                      >
                        {brands.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.roleLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="aq-field">
                      <label>Número de Cotización *</label>
                      <input
                        type="text"
                        value={editingQuote.quoteNumber}
                        onChange={(e) => setEditingQuote({ ...editingQuote, quoteNumber: e.target.value })}
                        required
                      />
                    </div>
                    <div className="aq-field">
                      <label>Estado</label>
                      <select
                        value={editingQuote.status}
                        onChange={(e) => setEditingQuote({ ...editingQuote, status: e.target.value as QuotationStatus })}
                      >
                        <option value="borrador">Borrador</option>
                        <option value="enviada">Enviada</option>
                        <option value="aprobada">Aprobada</option>
                        <option value="vencida">Vencida</option>
                      </select>
                    </div>
                  </div>

                  <div className="aq-form-grid-4">
                    <div className="aq-field">
                      <label>Fecha de emisión</label>
                      <input
                        type="date"
                        value={editingQuote.issueDate}
                        onChange={(e) => setEditingQuote({ ...editingQuote, issueDate: e.target.value })}
                      />
                    </div>
                    <div className="aq-field">
                      <label>Vigencia (días)</label>
                      <input
                        type="number"
                        min={1}
                        value={editingQuote.validDays}
                        onChange={(e) => setEditingQuote({ ...editingQuote, validDays: Number(e.target.value) || 15 })}
                      />
                    </div>
                    <div className="aq-field">
                      <label>Anticipo (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editingQuote.depositPercent ?? 0}
                        onChange={(e) => setEditingQuote({ ...editingQuote, depositPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        title="Porcentaje de anticipo sugerido (0 para ocultar)"
                      />
                    </div>
                    <div className="aq-field">
                      <label>Emitida vía</label>
                      <input
                        type="text"
                        value={editingQuote.issuedVia}
                        onChange={(e) => setEditingQuote({ ...editingQuote, issuedVia: e.target.value })}
                        placeholder="volckan.mercado"
                      />
                    </div>
                  </div>
                </div>

                {/* SECCIÓN 2: DATOS DEL CLIENTE */}
                <div className="aq-section-card">
                  <div className="aq-section-title">👤 Datos del Cliente</div>
                  <div className="aq-form-grid-2">
                    <div className="aq-field">
                      <label>Cliente / Institución *</label>
                      <input
                        type="text"
                        value={editingQuote.clientName}
                        onChange={(e) => setEditingQuote({ ...editingQuote, clientName: e.target.value })}
                        placeholder="Ej: Caja Lúdica"
                        required
                      />
                    </div>
                    <div className="aq-field">
                      <label>Contacto / Atención a</label>
                      <input
                        type="text"
                        value={editingQuote.clientContact || ''}
                        onChange={(e) => setEditingQuote({ ...editingQuote, clientContact: e.target.value })}
                        placeholder="Nombre o departamento"
                      />
                    </div>
                  </div>

                  <div className="aq-form-grid-3">
                    <div className="aq-field">
                      <label>NIT del Cliente</label>
                      <input
                        type="text"
                        value={editingQuote.clientNit || ''}
                        onChange={(e) => setEditingQuote({ ...editingQuote, clientNit: e.target.value })}
                        placeholder="Ej: C/F o número de NIT"
                      />
                    </div>
                    <div className="aq-field">
                      <label>Teléfono Cliente</label>
                      <div className="aq-phone-wrap">
                        <span className="aq-phone-prefix">🇬🇹 +502</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={9}
                          value={formatGtLocalDisplay(extractGtLocalDigits(editingQuote.clientPhone))}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                            setEditingQuote({
                              ...editingQuote,
                              clientPhone: digits ? `+502 ${formatGtLocalDisplay(digits)}` : '',
                            });
                          }}
                          placeholder="5555-5555"
                        />
                      </div>
                    </div>
                    <div className="aq-field">
                      <label>Correo Cliente</label>
                      <input
                        type="email"
                        value={editingQuote.clientEmail || ''}
                        onChange={(e) => setEditingQuote({ ...editingQuote, clientEmail: e.target.value })}
                        placeholder="compras@cliente.org"
                      />
                    </div>
                  </div>
                </div>

                {/* SECCIÓN 3: ARTÍCULOS COTIZADOS */}
                <div className="aq-items-editor-box">
                  <div className="aq-items-editor-head">
                    <strong>📦 Artículos cotizados ({editingQuote.items.length})</strong>
                    <button
                      type="button"
                      className="aq-btn-action primary"
                      onClick={handleAddQuoteItem}
                    >
                      ＋ Agregar línea
                    </button>
                  </div>

                  {editingQuote.items.map((item, idx) => {
                    const lineSub = computeQuotationLineTotal(item);
                    const discPerUnit = computeDiscountPerUnit(item);
                    const netUnit = Math.max(0, item.unitPrice - discPerUnit);
                    return (
                      <div key={item.id} className="aq-item-editor-row">
                        <div className="aq-item-editor-top">
                          <span className="aq-item-idx">#{idx + 1}</span>
                          <select
                            value={item.productId || ''}
                            onChange={(e) => handlePickCatalogProduct(item.id, e.target.value)}
                            className="aq-catalog-picker"
                          >
                            <option value="">— Elegir del catálogo o escribir manual —</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title} (Q {p.price.toFixed(2)})
                              </option>
                            ))}
                          </select>
                          <span className="aq-item-live-sub">
                            {item.unitPrice > 0
                              ? discPerUnit > 0
                                ? `${formatMoney(editingQuote.currency, netUnit)} c/u → ${formatMoney(editingQuote.currency, lineSub)}`
                                : formatMoney(editingQuote.currency, lineSub)
                              : 'Por definir'}
                          </span>
                          {editingQuote.items.length > 1 && (
                            <button
                              type="button"
                              className="aq-btn-action danger"
                              onClick={() => handleRemoveQuoteItem(item.id)}
                              title="Quitar línea"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        <div className="aq-mini-field">
                          <label>Nombre del producto *</label>
                          <input
                            type="text"
                            placeholder="Ej: Lotería de las Leyendas"
                            value={item.title}
                            onChange={(e) => handleUpdateQuoteItem(item.id, { title: e.target.value })}
                            required
                          />
                        </div>

                        <div className="aq-item-num-grid-4">
                          <div className="aq-mini-field">
                            <label>Cantidad</label>
                            <input
                              type="number"
                              min={1}
                              value={item.quantity}
                              onChange={(e) => handleUpdateQuoteItem(item.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                            />
                          </div>
                          <div className="aq-mini-field">
                            <label>P. Publicado (Q)</label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateQuoteItem(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                              title="Precio publicado unitario en Quetzales"
                            />
                          </div>
                          <div className="aq-mini-field">
                            <label>Desc. fijo (Q c/u)</label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.discountAmountPerUnit || 0}
                              onChange={(e) => handleUpdateQuoteItem(item.id, { discountAmountPerUnit: Math.max(0, Number(e.target.value) || 0) })}
                              title="Descuento fijo en Quetzales por cada unidad"
                            />
                          </div>
                          <div className="aq-mini-field">
                            <label>Desc. adicional (%)</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={item.discountPercent || 0}
                              onChange={(e) => handleUpdateQuoteItem(item.id, { discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                              title="Descuento porcentual adicional"
                            />
                          </div>
                        </div>

                        <div className="aq-mini-field">
                          <label>Descripción del artículo (opcional)</label>
                          <textarea
                            rows={2}
                            placeholder="Detalles, edición, presentación o contenido incluido..."
                            value={item.description || ''}
                            onChange={(e) => handleUpdateQuoteItem(item.id, { description: e.target.value })}
                            className="aq-item-desc-textarea"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div className="aq-editor-summary-box">
                    {editingQuoteSummary && editingQuoteSummary.totalDiscount > 0 && (
                      <div className="aq-editor-summary-row">
                        <span>Subtotal publicado:</span>
                        <span>{formatMoney(editingQuote.currency, editingQuoteSummary.subtotal)}</span>
                      </div>
                    )}
                    {editingQuoteSummary && editingQuoteSummary.totalDiscount > 0 && (
                      <div className="aq-editor-summary-row discount">
                        <span>Descuento total aplicado:</span>
                        <strong>- {formatMoney(editingQuote.currency, editingQuoteSummary.totalDiscount)}</strong>
                      </div>
                    )}
                    {editingQuoteSummary && (editingQuote.depositPercent || 0) > 0 && editingQuoteSummary.hasAnyPrice && (
                      <div className="aq-editor-summary-row">
                        <span>Anticipo sugerido ({editingQuote.depositPercent}%):</span>
                        <span>{formatMoney(editingQuote.currency, editingQuoteSummary.depositAmount)}</span>
                      </div>
                    )}
                    <div className="aq-editor-total-bar">
                      <span>
                        {editingQuoteSummary?.hasPendingPrices
                          ? `Total parcial (${editingQuoteSummary.pricedLinesCount}/${editingQuote.items.length} con precio):`
                          : 'Total de la cotización:'}
                      </span>
                      <strong>
                        {editingQuoteSummary
                          ? formatMoney(editingQuote.currency, editingQuoteSummary.grandTotal)
                          : `${editingQuote.currency} 0.00`}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* SECCIÓN 4: CONDICIONES COMERCIALES */}
                <div className="aq-section-card">
                  <div className="aq-section-title">📋 Condiciones Comerciales y Notas</div>
                  <div className="aq-form-grid-2">
                    <div className="aq-field">
                      <label>Tiempo de entrega</label>
                      <input
                        type="text"
                        value={editingQuote.deliveryTime || ''}
                        onChange={(e) => setEditingQuote({ ...editingQuote, deliveryTime: e.target.value })}
                      />
                    </div>
                    <div className="aq-field">
                      <label>Condiciones de pago</label>
                      <input
                        type="text"
                        value={editingQuote.paymentTerms || ''}
                        onChange={(e) => setEditingQuote({ ...editingQuote, paymentTerms: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="aq-field">
                    <label>Observaciones / Notas</label>
                    <textarea
                      rows={2}
                      value={editingQuote.notes || ''}
                      onChange={(e) => setEditingQuote({ ...editingQuote, notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-mercado-secondary"
                  onClick={() => setEditingQuote(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-mercado-primary"
                  disabled={savingItem}
                >
                  {savingItem ? '⏳ Guardando…' : '💾 Guardar Cotización'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL EDITOR DE MARCA / PROVEEDOR / SOCIO */}
      {editingBrand && createPortal(
        <div className="admin-modal-overlay animate-fade-in">
          <div
            className="admin-mercado-modal animate-scale-up"
            style={{ maxWidth: '680px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className="modal-title-icon">🏢</span>
                <div>
                  <h3 className="admin-modal-title">
                    {brands.some((b) => b.id === editingBrand.id)
                      ? `Editar: ${editingBrand.name}`
                      : 'Nueva Marca / Proveedor / Socio'}
                  </h3>
                  <span className="admin-modal-subtitle">
                    Configura identidad visual, logotipo y cuenta bancaria para emitir cotizaciones
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setEditingBrand(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveBrand}>
              <div className="admin-modal-body-scroll" style={{ maxHeight: '72vh', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Vista previa en vivo del encabezado de marca */}
                <div className="aq-brand-live-preview-wrap">
                  <div
                    className="aq-brand-live-tricolor"
                    style={{
                      background: `linear-gradient(90deg, ${editingBrand.colors.primary} 0% 52%, ${editingBrand.colors.accent} 52% 76%, ${editingBrand.colors.secondary} 76% 100%)`,
                    }}
                  />
                  <div
                    className="aq-brand-live-preview"
                    style={{
                      background: `linear-gradient(125deg, ${editingBrand.colors.primary} 0%, ${editingBrand.colors.accent} 100%)`,
                    }}
                  >
                    <div className="aq-brand-banner-top">
                      <span className="aq-brand-role-tag">{editingBrand.roleLabel || BRAND_ROLE_LABELS[editingBrand.role]}</span>
                      {editingBrand.logoUrl && (
                        <img src={editingBrand.logoUrl} alt="Logo" className="aq-brand-card-logo" />
                      )}
                    </div>
                    <strong>{editingBrand.name || 'Nombre de la Marca'}</strong>
                    <small>{editingBrand.legalName || 'Razón Social, S.A.'}</small>
                  </div>
                </div>

                <div className="aq-form-grid-2">
                  <div className="mercado-input-group">
                    <label>Nombre Comercial *</label>
                    <input
                      type="text"
                      value={editingBrand.name}
                      onChange={(e) => setEditingBrand({ ...editingBrand, name: e.target.value })}
                      placeholder="Ej: Lluvia de Ideas Editorial"
                      required
                    />
                  </div>
                  <div className="mercado-input-group">
                    <label>Rol en Volckan</label>
                    <select
                      value={editingBrand.role}
                      onChange={(e) => {
                        const r = e.target.value as BrandRole;
                        setEditingBrand({ ...editingBrand, role: r, roleLabel: BRAND_ROLE_LABELS[r] });
                      }}
                    >
                      <option value="fabricante">Marca Fabricante</option>
                      <option value="comercializadora">Comercializadora</option>
                      <option value="socio">Socio Comercial</option>
                      <option value="proveedor">Proveedor Oficial</option>
                    </select>
                  </div>
                </div>

                <div className="aq-form-grid-2">
                  <div className="mercado-input-group">
                    <label>Razón Social / A nombre de *</label>
                    <input
                      type="text"
                      value={editingBrand.legalName}
                      onChange={(e) => setEditingBrand({ ...editingBrand, legalName: e.target.value })}
                      placeholder="Ej: LLUVIA DE IDEAS EDITORIAL, SOCIEDAD ANÓNIMA"
                      required
                    />
                  </div>
                  <div className="mercado-input-group">
                    <label>Eslogan / Descripción breve</label>
                    <input
                      type="text"
                      value={editingBrand.tagline || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, tagline: e.target.value })}
                      placeholder="Juegos culturales y literatura..."
                    />
                  </div>
                </div>

                <div className="mercado-input-group">
                  <label>Logotipo de la Marca (Opcional)</label>
                  <div className="aq-logo-upload-row">
                    <input
                      type="text"
                      value={editingBrand.logoUrl || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, logoUrl: e.target.value })}
                      placeholder="https://... o sube una imagen"
                    />
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleBrandLogoUpload}
                    />
                    <button
                      type="button"
                      className="aq-btn-action"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadingLogo}
                    >
                      {uploadingLogo ? '⏳…' : '📤 Subir Logo'}
                    </button>
                  </div>
                </div>

                <div className="aq-form-grid-3">
                  <div className="mercado-input-group">
                    <label>Color Primario</label>
                    <div className="aq-color-input-wrap">
                      <input
                        type="color"
                        value={editingBrand.colors.primary}
                        onChange={(e) => setEditingBrand({ ...editingBrand, colors: { ...editingBrand.colors, primary: e.target.value } })}
                      />
                      <span>{editingBrand.colors.primary}</span>
                    </div>
                  </div>
                  <div className="mercado-input-group">
                    <label>Color Secundario</label>
                    <div className="aq-color-input-wrap">
                      <input
                        type="color"
                        value={editingBrand.colors.secondary}
                        onChange={(e) => setEditingBrand({ ...editingBrand, colors: { ...editingBrand.colors, secondary: e.target.value } })}
                      />
                      <span>{editingBrand.colors.secondary}</span>
                    </div>
                  </div>
                  <div className="mercado-input-group">
                    <label>Color Acento</label>
                    <div className="aq-color-input-wrap">
                      <input
                        type="color"
                        value={editingBrand.colors.accent}
                        onChange={(e) => setEditingBrand({ ...editingBrand, colors: { ...editingBrand.colors, accent: e.target.value } })}
                      />
                      <span>{editingBrand.colors.accent}</span>
                    </div>
                  </div>
                </div>

                <div className="aq-bank-form-box">
                  <strong>🏦 Datos para pagos y depósitos</strong>
                  <div className="aq-form-grid-2">
                    <div className="mercado-input-group">
                      <label>Nombre del Banco (Opcional)</label>
                      <input
                        type="text"
                        value={editingBrand.bankAccount.bankName || ''}
                        onChange={(e) => setEditingBrand({ ...editingBrand, bankAccount: { ...editingBrand.bankAccount, bankName: e.target.value } })}
                        placeholder="Ej: Banco Industrial, Banrural..."
                      />
                    </div>
                    <div className="mercado-input-group">
                      <label>Número de cuenta *</label>
                      <input
                        type="text"
                        value={editingBrand.bankAccount.accountNumber}
                        onChange={(e) => setEditingBrand({ ...editingBrand, bankAccount: { ...editingBrand.bankAccount, accountNumber: e.target.value } })}
                        placeholder="Ej: 2330080355"
                        required
                      />
                    </div>
                  </div>
                  <div className="aq-form-grid-2">
                    <div className="mercado-input-group">
                      <label>Tipo de cuenta *</label>
                      <input
                        type="text"
                        value={editingBrand.bankAccount.accountType}
                        onChange={(e) => setEditingBrand({ ...editingBrand, bankAccount: { ...editingBrand.bankAccount, accountType: e.target.value } })}
                        placeholder="Monetaria · Quetzales (GTQ)"
                        required
                      />
                    </div>
                    <div className="mercado-input-group">
                      <label>A nombre de *</label>
                      <input
                        type="text"
                        value={editingBrand.bankAccount.accountHolder}
                        onChange={(e) => setEditingBrand({ ...editingBrand, bankAccount: { ...editingBrand.bankAccount, accountHolder: e.target.value } })}
                        placeholder="Nombre legal del titular de la cuenta"
                        required
                      />
                    </div>
                  </div>
                  <div className="mercado-input-group">
                    <label>Instrucciones de pago / depósito</label>
                    <input
                      type="text"
                      value={editingBrand.bankAccount.notes || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, bankAccount: { ...editingBrand.bankAccount, notes: e.target.value } })}
                      placeholder="Ej: Enviar boleta de depósito por WhatsApp..."
                    />
                  </div>
                </div>

                <div className="aq-form-grid-3">
                  <div className="aq-field">
                    <label>WhatsApp comercial</label>
                    <div className="aq-phone-wrap">
                      <span className="aq-phone-prefix">🇬🇹 +502</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={9}
                        value={formatGtLocalDisplay(extractGtLocalDigits(editingBrand.whatsapp))}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                          setEditingBrand({ ...editingBrand, whatsapp: digits ? `502${digits}` : '' });
                        }}
                        placeholder="4674-1239"
                      />
                    </div>
                  </div>
                  <div className="aq-field">
                    <label>Correo electrónico</label>
                    <input
                      type="email"
                      value={editingBrand.email || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, email: e.target.value })}
                      placeholder="ventas@empresa.com"
                    />
                  </div>
                  <div className="aq-field">
                    <label>Sitio web</label>
                    <input
                      type="text"
                      value={editingBrand.website || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, website: e.target.value })}
                      placeholder="www.volckan.com/mercado"
                    />
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-mercado-secondary"
                  onClick={() => setEditingBrand(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-mercado-primary"
                  disabled={savingItem}
                >
                  {savingItem ? '⏳ Guardando…' : '💾 Guardar Marca'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
