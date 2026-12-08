import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import logoVolckan from '../assets/logo-volckan.png';
import { CONTACT } from '../constants';
import { soundEffects } from '../utils/soundEffects';
import './StoreTopBar.css';

export interface StoreTopBarAdminMenu {
  userEmail?: string | null;
  onLogout?: () => void;
  onOpenAuth?: () => void;
  onOpenAnnouncementConfig?: () => void;
  onOpenPaymentsConfig?: () => void;
}

interface StoreTopBarProps {
  slogan?: string;
  adminMenu?: StoreTopBarAdminMenu;
}

export default function StoreTopBar({ adminMenu }: StoreTopBarProps) {
  const navigate = useNavigate();
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEffects.isMuted());
  const [isPanelMenuOpen, setIsPanelMenuOpen] = useState(false);
  const panelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return soundEffects.subscribe((muted) => setIsMuted(muted));
  }, []);

  useEffect(() => {
    if (!isPanelMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (panelMenuRef.current && !panelMenuRef.current.contains(e.target as Node)) {
        setIsPanelMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPanelMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPanelMenuOpen]);

  const handleToggleSound = () => {
    const next = soundEffects.toggleMute();
    setIsMuted(next);
  };

  return (
    <header className="store-top-bar">
      <div className="store-top-bar-content">
        <div
          className="store-brand"
          onClick={() => {
            soundEffects.playClick();
            navigate('/');
          }}
          title="Ir al inicio de la tienda"
        >
          <div className="store-logo-wrap">
            <img
              src={logoVolckan}
              alt="Tecno Volckánica"
              className="store-logo-img"
              width="160"
              height="40"
            />
          </div>
        </div>

        <div className="store-top-actions">
          {/* Volver a Web Principal */}
          <a
            href="../index.html"
            className="store-top-portal-btn"
            title="Volver a la web principal de Volckan"
          >
            <span className="portal-icon">⬅️</span>
            <span className="portal-label">Web Volckan</span>
          </a>

          {/* Botón de Sonido */}
          <button
            type="button"
            className="store-top-icon-btn"
            onClick={handleToggleSound}
            title={isMuted ? 'Activar efectos sonoros' : 'Silenciar efectos sonoros'}
            aria-label="Alternar sonido"
          >
            {isMuted ? '🔇' : '🔊'}
          </button>

          {/* Enlace WhatsApp Directo */}
          <a
            href={CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="store-top-wa-btn"
            title="Escríbenos por WhatsApp"
          >
            <span className="wa-icon">💬</span>
            <span className="wa-label">WhatsApp</span>
          </a>

          {/* Enlace Admin CMS / Menú desplegable en Modo Editor */}
          <div className="store-panel-menu-wrap" ref={panelMenuRef}>
            <button
              type="button"
              className={`store-top-admin-btn ${isPanelMenuOpen ? 'active' : ''}`}
              onClick={() => {
                soundEffects.playClick();
                if (adminMenu) {
                  setIsPanelMenuOpen(prev => !prev);
                } else {
                  navigate('/admin');
                }
              }}
              aria-expanded={adminMenu ? isPanelMenuOpen : undefined}
              title={adminMenu ? 'Menú del Panel de Administración' : 'Panel de Administración del Mercado'}
            >
              <span>⚙️ Panel</span>
              {adminMenu && <span className="store-panel-caret">{isPanelMenuOpen ? '▴' : '▾'}</span>}
            </button>

            {adminMenu && isPanelMenuOpen && (
              <div className="store-panel-dropdown" role="menu">
                <div className="store-panel-dropdown-header">
                  <span className="store-panel-user-badge">
                    {adminMenu.userEmail ? '👑 Administrador' : '👑 Modo Editor'}
                  </span>
                  {adminMenu.userEmail && (
                    <span className="store-panel-user-email" title={adminMenu.userEmail}>
                      {adminMenu.userEmail}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="store-panel-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    soundEffects.playClick();
                    setIsPanelMenuOpen(false);
                    navigate('/');
                  }}
                >
                  <span>👁️</span>
                  <span>Ver como Cliente</span>
                </button>

                {adminMenu.onOpenAnnouncementConfig && (
                  <button
                    type="button"
                    className="store-panel-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      soundEffects.playClick();
                      setIsPanelMenuOpen(false);
                      adminMenu.onOpenAnnouncementConfig?.();
                    }}
                  >
                    <span>📢</span>
                    <span>Anuncio y WhatsApp</span>
                  </button>
                )}

                {adminMenu.onOpenPaymentsConfig && (
                  <button
                    type="button"
                    className="store-panel-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      soundEffects.playClick();
                      setIsPanelMenuOpen(false);
                      adminMenu.onOpenPaymentsConfig?.();
                    }}
                  >
                    <span>💳</span>
                    <span>Pasarela de Pago</span>
                  </button>
                )}

                <div className="store-panel-dropdown-divider" />

                {adminMenu.userEmail ? (
                  <button
                    type="button"
                    className="store-panel-dropdown-item danger"
                    role="menuitem"
                    onClick={() => {
                      soundEffects.playClick();
                      setIsPanelMenuOpen(false);
                      adminMenu.onLogout?.();
                    }}
                  >
                    <span>🚪</span>
                    <span>Cerrar Sesión</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="store-panel-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      soundEffects.playClick();
                      setIsPanelMenuOpen(false);
                      adminMenu.onOpenAuth?.();
                    }}
                  >
                    <span>🔐</span>
                    <span>Conectar Google</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
