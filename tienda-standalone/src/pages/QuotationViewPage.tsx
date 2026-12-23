import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useStoreConfig } from '../context/StoreConfigContext';
import { useAuth, isAuthorizedAdmin } from '../context/AuthContext';
import {
  DEFAULT_BRAND_PROFILES,
  DEFAULT_QUOTATIONS,
  QUOTATION_STATUS_META,
  addDaysIso,
  amountToSpanishWords,
  formatDateEs,
  formatMoney,
  resolveQuotationItemsAndTotals,
  type BrandProfile,
  type Quotation,
} from '../data/quotationData';
import { generateQuotationPdf } from '../utils/quotationPdf';
import { soundEffects } from '../utils/soundEffects';
import './QuotationViewPage.css';

export default function QuotationViewPage() {
  const { quoteId } = useParams<{ quoteId?: string }>();
  const navigate = useNavigate();
  const { quotations, brands, products } = useStoreConfig();
  const { currentUser } = useAuth();

  const [exportingPdf, setExportingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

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
        pool.find((q) => q.id === quoteId || q.quoteNumber.toLowerCase() === quoteId.toLowerCase()) ||
        DEFAULT_QUOTATIONS.find((q) => q.id === quoteId);
      if (found) return found;
    }
    return pool[0] || DEFAULT_QUOTATIONS[0];
  }, [quotations, quoteId]);

  const brand: BrandProfile = useMemo(() => {
    const pool = brands.length > 0 ? brands : DEFAULT_BRAND_PROFILES;
    return (
      pool.find((b) => b.id === quotation.brandId) ||
      DEFAULT_BRAND_PROFILES.find((b) => b.id === quotation.brandId) ||
      pool[0] ||
      DEFAULT_BRAND_PROFILES[0]
    );
  }, [brands, quotation.brandId]);

  const { items: resolvedItems, totals } = useMemo(
    () => resolveQuotationItemsAndTotals(quotation, products),
    [quotation, products]
  );

  const statusMeta = QUOTATION_STATUS_META[quotation.status] || QUOTATION_STATUS_META.enviada;
  const validUntilIso = addDaysIso(quotation.issueDate, quotation.validDays || 15);
  const showDiscountCol = totals.hasAnyDiscount;
  const hasDeposit = Boolean(quotation.depositPercent && quotation.depositPercent > 0 && totals.hasAnyPrice);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return `https://www.volckan.com/mercado/#/cotizacion/${quotation.id}`;
    }
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    return `${origin}${pathname}/#/cotizacion/${quotation.id}`;
  }, [quotation.id]);

  // Genera QR de verificación en línea
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      margin: 1,
      width: 180,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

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
    if (exportingPdf) return;
    soundEffects.playClick();
    setExportingPdf(true);
    try {
      await generateQuotationPdf({
        quotation,
        brand,
        items: resolvedItems,
        totals,
        shareUrl,
      });
      soundEffects.playSuccessFanfare();
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.error('Error generando PDF de cotización:', err);
      alert(`No se pudo descargar el PDF (${detail}). Intenta recargar la página con Ctrl+Shift+R.`);
    } finally {
      setExportingPdf(false);
    }
  };

  const whatsappUrl = useMemo(() => {
    const phone = (brand.whatsapp || '50246741239').replace(/[^0-9]/g, '');
    const totalStr = totals.hasAnyPrice
      ? `${formatMoney(quotation.currency, totals.grandTotal)}${totals.hasPendingPrices ? ' (parcial confirmado)' : ''}`
      : 'por confirmar';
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
      {/* Barra de acciones flotante (oculta al imprimir) */}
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

      {/* Hoja Comercial de Cotización */}
      <article className="quote-commercial-sheet">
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
            <div className="quote-meta-top-row">
              <span className="quote-doc-label">COTIZACIÓN COMERCIAL</span>
              <span
                className="quote-meta-status-pill"
                style={{
                  background: statusMeta.bg,
                  color: statusMeta.text,
                  borderColor: statusMeta.border,
                }}
              >
                {statusMeta.label}
              </span>
            </div>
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
                <span className="q-stat-lbl">
                  {resolvedItems.length === 1 ? 'Línea' : 'Líneas'}
                </span>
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
          <div className="quote-table-scroll">
          <table className="quote-items-table">
            <thead>
              <tr>
                <th className="col-idx">#</th>
                <th className="col-desc">Producto / Descripción</th>
                <th className="col-qty">Cant.</th>
                <th className="col-unit">{showDiscountCol ? 'P. Public.' : 'Precio Unit.'}</th>
                {showDiscountCol && <th className="col-disc">Desc. c/u</th>}
                {showDiscountCol && <th className="col-net">P. Final</th>}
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
                        <div className="quote-item-inline-meta">
                          <span className="quote-item-unit-mobile">
                            {item.resolvedUnitPrice > 0
                              ? item.discountPerUnit > 0
                                ? `${formatMoney(quotation.currency, item.resolvedUnitPrice)} → ${formatMoney(quotation.currency, item.netUnitPrice)} c/u`
                                : `${formatMoney(quotation.currency, item.resolvedUnitPrice)} c/u`
                              : 'Precio por definir'}
                          </span>
                          {item.isPriceFromCatalog && (
                            <span className="quote-catalog-badge">Precio catálogo</span>
                          )}
                          {item.discountPerUnit > 0 && (
                            <span className="quote-item-disc-badge">
                              -{formatMoney(quotation.currency, item.discountPerUnit)} c/u
                              {item.discountAmountPerUnit && item.discountPercent
                                ? ` (-${item.discountPercent}%)`
                                : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="col-qty">
                    <span className="quote-qty-pill">{item.quantity}</span>
                  </td>
                  <td className="col-unit">
                    {item.resolvedUnitPrice > 0 ? (
                      item.discountPerUnit > 0 ? (
                        <span className="quote-price-struck">
                          {formatMoney(quotation.currency, item.resolvedUnitPrice)}
                        </span>
                      ) : (
                        formatMoney(quotation.currency, item.resolvedUnitPrice)
                      )
                    ) : (
                      <span className="quote-price-pending">Por definir</span>
                    )}
                  </td>
                  {showDiscountCol && (
                    <td className="col-disc">
                      {item.discountPerUnit > 0 ? (
                        <span className="quote-item-disc-badge">
                          -{formatMoney(quotation.currency, item.discountPerUnit)}
                        </span>
                      ) : (
                        <span className="quote-price-pending">—</span>
                      )}
                    </td>
                  )}
                  {showDiscountCol && (
                    <td className="col-net">
                      {item.resolvedUnitPrice > 0 ? (
                        <strong className="quote-net-unit">
                          {formatMoney(quotation.currency, item.netUnitPrice)}
                        </strong>
                      ) : (
                        <span className="quote-price-pending">—</span>
                      )}
                    </td>
                  )}
                  <td className="col-sub">
                    {item.resolvedUnitPrice > 0
                      ? <strong>{formatMoney(quotation.currency, item.lineTotal)}</strong>
                      : <span className="quote-price-pending">Por definir</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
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
            <div className="quote-totals-breakdown">
              <div className="quote-total-row">
                <span>
                  {totals.hasPendingPrices
                    ? `Subtotal (${totals.pricedLinesCount}/${resolvedItems.length} con precio)`
                    : `Subtotal (${totals.totalUnits} uds.)`}
                </span>
                <strong>
                  {totals.hasAnyPrice
                    ? formatMoney(quotation.currency, totals.subtotal)
                    : 'Por definir'}
                </strong>
              </div>

              {totals.totalDiscount > 0 && (
                <div className="quote-total-row discount">
                  <span>Descuento por volumen</span>
                  <strong>- {formatMoney(quotation.currency, totals.totalDiscount)}</strong>
                </div>
              )}

              {hasDeposit && (
                <>
                  <div className="quote-total-row deposit">
                    <span>Anticipo sugerido ({quotation.depositPercent}%)</span>
                    <strong>{formatMoney(quotation.currency, totals.depositAmount)}</strong>
                  </div>
                  <div className="quote-total-row">
                    <span>Saldo contra entrega</span>
                    <strong>{formatMoney(quotation.currency, totals.balanceAmount)}</strong>
                  </div>
                </>
              )}
            </div>

            <div className="quote-grand-total-box">
              <div>
                <span className="grand-lbl">
                  {totals.hasPendingPrices ? 'TOTAL PARCIAL CONFIRMADO' : 'TOTAL A INVERTIR'}
                </span>
                <span className="grand-curr">
                  {totals.hasPendingPrices
                    ? `${totals.pendingLinesCount} línea(s) por cotizar`
                    : 'Quetzales (GTQ)'}
                </span>
              </div>
              <strong className="grand-val">
                {totals.hasAnyPrice
                  ? formatMoney(quotation.currency, totals.grandTotal)
                  : 'Por confirmar'}
              </strong>
            </div>

            {!totals.hasPendingPrices && totals.hasAnyPrice && (
              <div className="quote-amount-words">
                <strong>SON:</strong> {amountToSpanishWords(totals.grandTotal)}
              </div>
            )}

            {totals.hasPendingPrices && isAdmin && (
              <p className="quote-pending-hint no-print">
                💡 Falta definir precio en <strong>{totals.pendingLinesCount}</strong> línea(s). Puedes completarlo desde <strong>Editar Cotización</strong>.
              </p>
            )}
          </div>
        </section>

        {/* Condiciones Comerciales + QR de Verificación */}
        {(quotation.deliveryTime || quotation.paymentTerms || quotation.notes || qrDataUrl) && (
          <section className="quote-terms-qr-grid">
            <div className="quote-terms-section">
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
            </div>

            {qrDataUrl && (
              <div className="quote-qr-box">
                <img src={qrDataUrl} alt="QR verificación cotización" className="quote-qr-img" />
                <span className="quote-qr-lbl">Ver cotización en línea</span>
              </div>
            )}
          </section>
        )}

        {/* Bloque de Firmas (formalidad para PDF / Impresión) */}
        <section className="quote-signatures-grid">
          <div className="quote-sig-col">
            <div className="quote-sig-line" />
            <strong>{brand.name}</strong>
            <span>Emitido por · {brand.roleLabel}</span>
          </div>
          <div className="quote-sig-col">
            <div className="quote-sig-line" />
            <strong>{quotation.clientName}</strong>
            <span>Aceptación · Firma y sello</span>
          </div>
        </section>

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
            Cotizador Oficial · <strong>volckan.mercado</strong> ({brand.website || 'www.volckan.com/mercado'})
          </div>
        </footer>
      </article>

      {/* Barra fija inferior solo en móvil para acceso inmediato al PDF y confirmación */}
      <div className="quote-mobile-bottom-bar no-print">
        <button
          type="button"
          className="quote-tb-btn primary"
          onClick={handleDownloadPdf}
          disabled={exportingPdf}
        >
          {exportingPdf ? '⏳ PDF…' : '📄 Descargar PDF'}
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="quote-tb-btn whatsapp"
        >
          💬 Confirmar
        </a>
      </div>
    </div>
  );
}
