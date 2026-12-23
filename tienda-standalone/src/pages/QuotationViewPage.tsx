import React, { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { useStoreConfig } from '../context/StoreConfigContext';
import { useAuth, isAuthorizedAdmin } from '../context/AuthContext';
import {
  DEFAULT_BRAND_PROFILES,
  DEFAULT_QUOTATIONS,
  computeQuotationLineTotal,
  type BrandProfile,
  type Quotation,
} from '../data/quotationData';
import { soundEffects } from '../utils/soundEffects';
import './QuotationViewPage.css';

function formatDateEs(isoDate: string): string {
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

function addDaysIso(isoDate: string, days: number): string {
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

function formatMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function QuotationViewPage() {
  const { quoteId } = useParams<{ quoteId?: string }>();
  const navigate = useNavigate();
  const { quotations, brands, products } = useStoreConfig();
  const { currentUser } = useAuth();
  const quoteSheetRef = useRef<HTMLDivElement>(null);

  const [exportingPdf, setExportingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  const isAdmin = useMemo(() => {
    if (isAuthorizedAdmin(currentUser?.email)) return true;
    try {
      return localStorage.getItem('volckan_admin_mode') === 'true';
    } catch {
      return false;
    }
  }, [currentUser]);

  const quotation: Quotation = useMemo(() => {
    const pool = quotations.length > 0 ? quotations : DEFAULT_QUOTATIONS;
    if (quoteId) {
      const found =
        pool.find(q => q.id === quoteId || q.quoteNumber.toLowerCase() === quoteId.toLowerCase()) ||
        DEFAULT_QUOTATIONS.find(q => q.id === quoteId);
      if (found) return found;
    }
    return pool[0] || DEFAULT_QUOTATIONS[0];
  }, [quotations, quoteId]);

  const brand: BrandProfile = useMemo(() => {
    const pool = brands.length > 0 ? brands : DEFAULT_BRAND_PROFILES;
    return (
      pool.find(b => b.id === quotation.brandId) ||
      DEFAULT_BRAND_PROFILES.find(b => b.id === quotation.brandId) ||
      pool[0] ||
      DEFAULT_BRAND_PROFILES[0]
    );
  }, [brands, quotation.brandId]);

  // Enlaza dinámicamente foto/precio del catálogo si el ítem no tiene precio manual (>0)
  const resolvedItems = useMemo(() => {
    return quotation.items.map(item => {
      let matchedProduct = item.productId
        ? products.find(p => p.id === item.productId)
        : undefined;

      if (!matchedProduct && item.matchKeyword) {
        const kw = item.matchKeyword.toLowerCase();
        matchedProduct = products.find(p =>
          p.title.toLowerCase().includes(kw) ||
          (p.description && p.description.toLowerCase().includes(kw))
        );
      }

      const unitPrice = item.unitPrice > 0 ? item.unitPrice : (matchedProduct?.price || 0);
      const image = item.image || matchedProduct?.image;
      const lineTotal = computeQuotationLineTotal(item, unitPrice);
      const grossTotal = item.quantity * unitPrice;
      const discountAmount = Math.max(0, grossTotal - lineTotal);

      return {
        ...item,
        resolvedUnitPrice: unitPrice,
        resolvedImage: image,
        lineTotal,
        grossTotal,
        discountAmount,
      };
    });
  }, [quotation.items, products]);

  const totals = useMemo(() => {
    const totalUnits = resolvedItems.reduce((acc, it) => acc + it.quantity, 0);
    const subtotal = resolvedItems.reduce((acc, it) => acc + it.grossTotal, 0);
    const totalDiscount = resolvedItems.reduce((acc, it) => acc + it.discountAmount, 0);
    const grandTotal = resolvedItems.reduce((acc, it) => acc + it.lineTotal, 0);
    const hasPendingPrices = resolvedItems.some(it => it.resolvedUnitPrice <= 0);
    return { totalUnits, subtotal, totalDiscount, grandTotal, hasPendingPrices };
  }, [resolvedItems]);

  const validUntilIso = addDaysIso(quotation.issueDate, quotation.validDays || 15);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return `https://www.volckan.com/mercado/#/cotizacion/${quotation.id}`;
    }
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    return `${origin}${pathname}/#/cotizacion/${quotation.id}`;
  }, [quotation.id]);

  const handleCopyLink = async () => {
    soundEffects.playClick();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      window.prompt('Copia el enlace de esta cotización:', shareUrl);
    }
  };

  const handleCopyAccount = async () => {
    soundEffects.playClick();
    try {
      await navigator.clipboard.writeText(brand.bankAccount.accountNumber);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2200);
    } catch {}
  };

  const handleDownloadPdf = async () => {
    if (!quoteSheetRef.current || exportingPdf) return;
    soundEffects.playClick();
    setExportingPdf(true);
    try {
      const node = quoteSheetRef.current;
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        filter: (el) => {
          if (el instanceof HTMLElement && el.dataset.noPdf === 'true') {
            return false;
          }
          return true;
        },
      });

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = dataUrl;
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter',
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;

      const imgRatio = img.width / img.height;
      let renderW = maxW;
      let renderH = renderW / imgRatio;

      if (renderH > maxH) {
        renderH = maxH;
        renderW = renderH * imgRatio;
      }

      const xOffset = (pageW - renderW) / 2;
      pdf.addImage(dataUrl, 'PNG', xOffset, margin, renderW, renderH, undefined, 'FAST');

      const safeClient = quotation.clientName.replace(/[^a-zA-Z0-9_-]+/g, '-');
      pdf.save(`Cotizacion-${quotation.quoteNumber}-${safeClient}.pdf`);
      soundEffects.playSuccessFanfare();
    } catch (err) {
      console.error('Error generando PDF de cotización:', err);
      alert('No se pudo generar el PDF automáticamente. Puedes usar el botón "Imprimir" y elegir "Guardar como PDF".');
    } finally {
      setExportingPdf(false);
    }
  };

  const whatsappUrl = useMemo(() => {
    const phone = (brand.whatsapp || '50246741239').replace(/[^0-9]/g, '');
    const totalStr = totals.hasPendingPrices
      ? 'por confirmar'
      : formatMoney(quotation.currency, totals.grandTotal);
    const msg =
      `Hola *${brand.name}*, revisé la cotización *${quotation.quoteNumber}* para *${quotation.clientName}* (${totals.totalUnits} unidades · Total: ${totalStr}) emitida desde volckan.mercado.\n\n` +
      `Enlace: ${shareUrl}\n\nDeseo confirmar / consultar detalles.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }, [brand, quotation, totals, shareUrl]);

  const themeVars = {
    '--q-primary': brand.colors.primary || '#6d28d9',
    '--q-secondary': brand.colors.secondary || '#10b981',
    '--q-accent': brand.colors.accent || '#06b6d4',
  } as React.CSSProperties;

  return (
    <div className="quote-page-shell" style={themeVars}>
      {/* Barra de acciones flotante (oculta al imprimir o exportar PDF) */}
      <div className="quote-action-toolbar no-print">
        <div className="quote-toolbar-left">
          <button
            type="button"
            className="quote-tb-btn ghost"
            onClick={() => {
              soundEffects.playClick();
              navigate('/');
            }}
          >
            ⬅️ volckan.mercado
          </button>
          {isAdmin && (
            <button
              type="button"
              className="quote-tb-btn ghost"
              onClick={() => {
                soundEffects.playClick();
                navigate(`/admin?subtab=cotizaciones&quoteId=${encodeURIComponent(quotation.id)}`);
              }}
            >
              ✏️ Editar Cotización
            </button>
          )}
        </div>

        <div className="quote-toolbar-right">
          <button
            type="button"
            className="quote-tb-btn outline"
            onClick={handleCopyLink}
          >
            {copiedLink ? '✅ Enlace Copiado' : '🔗 Copiar Link'}
          </button>
          <button
            type="button"
            className="quote-tb-btn outline"
            onClick={() => {
              soundEffects.playClick();
              window.print();
            }}
          >
            🖨️ Imprimir
          </button>
          <button
            type="button"
            className="quote-tb-btn primary"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
          >
            {exportingPdf ? '⏳ Generando PDF…' : '📄 Descargar PDF'}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="quote-tb-btn whatsapp"
          >
            💬 Confirmar Pedido
          </a>
        </div>
      </div>

      {/* Hoja Comercial de Cotización (exportable a PDF) */}
      <article className="quote-commercial-sheet" ref={quoteSheetRef}>
        {/* Franja decorativa superior tricolor de la marca */}
        <div className="quote-tricolor-strip">
          <span className="strip-seg primary" />
          <span className="strip-seg accent" />
          <span className="strip-seg secondary" />
        </div>

        {/* Cabecera de Marca + Metadatos */}
        <header className="quote-hero-header">
          <div className="quote-brand-block">
            <div className="quote-brand-badge-row">
              <span className="quote-role-pill">{brand.roleLabel}</span>
              <span className="quote-via-pill">Emitida vía {quotation.issuedVia}</span>
            </div>

            <div className="quote-brand-identity">
              {brand.logoUrl ? (
                <img src={brand.logoUrl} alt={brand.name} className="quote-brand-logo" />
              ) : (
                <div className="quote-brand-monogram">
                  {brand.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="quote-brand-name">{brand.name}</h1>
                <p className="quote-brand-legal">{brand.legalName}</p>
                {brand.tagline && <p className="quote-brand-tagline">{brand.tagline}</p>}
              </div>
            </div>
          </div>

          <div className="quote-meta-card">
            <span className="quote-doc-label">COTIZACIÓN COMERCIAL</span>
            <strong className="quote-doc-number">{quotation.quoteNumber}</strong>
            <div className="quote-meta-dates">
              <div>
                <span>Emisión:</span>
                <strong>{formatDateEs(quotation.issueDate)}</strong>
              </div>
              <div>
                <span>Vigencia:</span>
                <strong>Hasta {formatDateEs(validUntilIso)}</strong>
              </div>
            </div>
          </div>
        </header>

        {/* Tarjetas de Cliente y Resumen Rápido */}
        <section className="quote-info-grid">
          <div className="quote-info-card client-card">
            <span className="quote-card-eyebrow">COTIZADO PARA</span>
            <h2 className="quote-client-name">{quotation.clientName}</h2>
            {quotation.clientContact && (
              <p className="quote-client-detail">{quotation.clientContact}</p>
            )}
            <div className="quote-client-tags">
              {quotation.clientNit && <span>NIT: {quotation.clientNit}</span>}
              {quotation.clientPhone && <span>Tel: {quotation.clientPhone}</span>}
              {quotation.clientEmail && <span>{quotation.clientEmail}</span>}
            </div>
          </div>

          <div className="quote-info-card summary-card">
            <span className="quote-card-eyebrow">RESUMEN COMERCIAL</span>
            <div className="quote-summary-stats">
              <div className="q-stat">
                <span className="q-stat-val">{totals.totalUnits}</span>
                <span className="q-stat-lbl">Unidades totales</span>
              </div>
              <div className="q-stat">
                <span className="q-stat-val">{resolvedItems.length}</span>
                <span className="q-stat-lbl">Líneas de producto</span>
              </div>
              <div className="q-stat">
                <span className="q-stat-val">{quotation.validDays} días</span>
                <span className="q-stat-lbl">Validez oferta</span>
              </div>
            </div>
          </div>
        </section>

        {/* Tabla Detallada de Productos */}
        <section className="quote-items-section">
          <table className="quote-items-table">
            <thead>
              <tr>
                <th className="col-idx">#</th>
                <th className="col-desc">Producto / Descripción</th>
                <th className="col-qty">Cant.</th>
                <th className="col-unit">Precio Unit.</th>
                <th className="col-sub">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {resolvedItems.map((item, idx) => (
                <tr key={item.id}>
                  <td className="col-idx">{idx + 1}</td>
                  <td className="col-desc">
                    <div className="quote-item-cell">
                      {item.resolvedImage && (
                        <img
                          src={item.resolvedImage}
                          alt={item.title}
                          className="quote-item-thumb"
                        />
                      )}
                      <div>
                        <strong className="quote-item-title">{item.title}</strong>
                        {item.description && (
                          <p className="quote-item-desc">{item.description}</p>
                        )}
                        {item.discountPercent && item.discountPercent > 0 ? (
                          <span className="quote-item-disc-badge">
                            -{item.discountPercent}% descuento especial
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="col-qty">
                    <span className="quote-qty-pill">{item.quantity}</span>
                  </td>
                  <td className="col-unit">
                    {item.resolvedUnitPrice > 0
                      ? formatMoney(quotation.currency, item.resolvedUnitPrice)
                      : <span className="quote-price-pending">Por definir</span>}
                  </td>
                  <td className="col-sub">
                    {item.resolvedUnitPrice > 0
                      ? <strong>{formatMoney(quotation.currency, item.lineTotal)}</strong>
                      : <span className="quote-price-pending">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Bloque Inferior: Datos Bancarios + Totales */}
        <section className="quote-bottom-grid">
          {/* Datos para pagos y depósitos */}
          <div className="quote-bank-card">
            <div className="quote-bank-header">
              <span className="quote-bank-icon">🏦</span>
              <div>
                <h3>Datos para pagos y depósitos</h3>
                {brand.bankAccount.bankName && (
                  <span className="quote-bank-sub">{brand.bankAccount.bankName}</span>
                )}
              </div>
            </div>

            <div className="quote-bank-rows">
              <div className="quote-bank-row highlight">
                <span className="bank-lbl">Número de cuenta</span>
                <div className="bank-val-copy">
                  <strong className="bank-account-num">{brand.bankAccount.accountNumber}</strong>
                  <button
                    type="button"
                    data-no-pdf="true"
                    className="btn-copy-acct no-print"
                    onClick={handleCopyAccount}
                    title="Copiar número de cuenta"
                  >
                    {copiedAccount ? '✓ Copiado' : '📋 Copiar'}
                  </button>
                </div>
              </div>

              <div className="quote-bank-row">
                <span className="bank-lbl">Tipo de cuenta</span>
                <strong className="bank-val">{brand.bankAccount.accountType}</strong>
              </div>

              <div className="quote-bank-row">
                <span className="bank-lbl">A nombre de</span>
                <strong className="bank-val">{brand.bankAccount.accountHolder}</strong>
              </div>
            </div>

            {brand.bankAccount.notes && (
              <p className="quote-bank-note">{brand.bankAccount.notes}</p>
            )}
          </div>

          {/* Totales */}
          <div className="quote-totals-card">
            <div className="quote-total-row">
              <span>Subtotal ({totals.totalUnits} uds.)</span>
              <strong>
                {totals.hasPendingPrices
                  ? 'Por definir'
                  : formatMoney(quotation.currency, totals.subtotal)}
              </strong>
            </div>

            {totals.totalDiscount > 0 && (
              <div className="quote-total-row discount">
                <span>Descuento por volumen</span>
                <strong>- {formatMoney(quotation.currency, totals.totalDiscount)}</strong>
              </div>
            )}

            <div className="quote-grand-total-box">
              <div>
                <span className="grand-lbl">TOTAL A INVERTIR</span>
                <span className="grand-curr">Quetzales (GTQ)</span>
              </div>
              <strong className="grand-val">
                {totals.hasPendingPrices
                  ? 'Por confirmar'
                  : formatMoney(quotation.currency, totals.grandTotal)}
              </strong>
            </div>

            {totals.hasPendingPrices && (
              <p className="quote-pending-hint" data-no-pdf="true">
                💡 Asigna el precio unitario desde <strong>Panel → Cotizador & Marcas</strong> para calcular el total automáticamente.
              </p>
            )}
          </div>
        </section>

        {/* Condiciones Comerciales y Notas */}
        {(quotation.deliveryTime || quotation.paymentTerms || quotation.notes) && (
          <section className="quote-terms-section">
            {quotation.deliveryTime && (
              <div className="quote-term-item">
                <strong>🚚 Tiempo de entrega:</strong> {quotation.deliveryTime}
              </div>
            )}
            {quotation.paymentTerms && (
              <div className="quote-term-item">
                <strong>💳 Condiciones de pago:</strong> {quotation.paymentTerms}
              </div>
            )}
            {quotation.notes && (
              <div className="quote-term-item">
                <strong>📝 Observaciones:</strong> {quotation.notes}
              </div>
            )}
          </section>
        )}

        {/* Pie de página comercial */}
        <footer className="quote-sheet-footer">
          <div>
            <strong>{brand.legalName}</strong>
            <span>
              {brand.email ? ` · ${brand.email}` : ''}
              {brand.whatsapp ? ` · WhatsApp +${brand.whatsapp}` : ''}
            </span>
          </div>
          <div className="quote-footer-powered">
            Cotizador Oficial · <strong>volckan.mercado</strong> (www.volckan.com/mercado)
          </div>
        </footer>
      </article>
    </div>
  );
}
