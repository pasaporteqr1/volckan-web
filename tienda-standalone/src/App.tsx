import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreConfigProvider } from './context/StoreConfigContext';
import StorePage from './pages/StorePage';
import CheckoutPage from './pages/CheckoutPage';
import AdminStorePage from './pages/AdminStorePage';
import CarnetServicePage from './pages/CarnetServicePage';
import CarnetVerifyPage from './pages/CarnetVerifyPage';
import BusinessCardsServicePage from './pages/BusinessCardsServicePage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentCancelPage from './pages/PaymentCancelPage';
import QuotationViewPage from './pages/QuotationViewPage';
import './App.css';

export default function App() {
  return (
    <AuthProvider>
      <StoreConfigProvider>
        <div className="store-app-root">
          <Routes>
            <Route path="/" element={<StorePage />} />
            <Route path="/mercado" element={<StorePage />} />
            <Route path="/tienda" element={<StorePage />} />
            <Route path="/catalogo" element={<StorePage />} />
            <Route path="/producto/:productId" element={<StorePage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/pagar" element={<CheckoutPage />} />
            <Route path="/pago" element={<CheckoutPage />} />
            <Route path="/carnet" element={<CarnetServicePage />} />
            <Route path="/carnets" element={<CarnetServicePage />} />
            <Route path="/registro" element={<CarnetServicePage />} />
            <Route path="/registro-carnet" element={<CarnetServicePage />} />
            <Route path="/carnet/:formId" element={<CarnetServicePage />} />
            <Route path="/servicios/carnet" element={<CarnetServicePage />} />
            <Route path="/servicios/carnets" element={<CarnetServicePage />} />
            <Route path="/carnet/verify" element={<CarnetVerifyPage />} />
            <Route path="/verificar" element={<CarnetVerifyPage />} />
            <Route path="/verify" element={<CarnetVerifyPage />} />
            <Route path="/tarjetas" element={<BusinessCardsServicePage />} />
            <Route path="/tarjetas-presentacion" element={<BusinessCardsServicePage />} />
            <Route path="/servicios/tarjetas" element={<BusinessCardsServicePage />} />
            <Route path="/volantes" element={<BusinessCardsServicePage />} />
            <Route path="/servicios/volantes" element={<BusinessCardsServicePage />} />
            <Route path="/pago-completado" element={<PaymentSuccessPage />} />
            <Route path="/pago-cancelado" element={<PaymentCancelPage />} />
            <Route path="/cotizacion" element={<QuotationViewPage />} />
            <Route path="/cotizacion/:quoteId" element={<QuotationViewPage />} />
            <Route path="/cotizaciones/:quoteId" element={<QuotationViewPage />} />
            <Route path="/admin" element={<AdminStorePage />} />
            <Route path="/admin/*" element={<AdminStorePage />} />
            <Route path="/panel" element={<AdminStorePage />} />
            <Route path="/panel/*" element={<AdminStorePage />} />
            <Route path="/panel-admin" element={<AdminStorePage />} />
            <Route path="/dashboard" element={<AdminStorePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </StoreConfigProvider>
    </AuthProvider>
  );
}
