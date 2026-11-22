import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/variables.css";
import "./styles/base.css";
import "./styles/components.css";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import PortfoliosPage from "./pages/portfolios/PortfoliosPage.tsx";
import { AiSuggestions } from "./pages/aiSuggestions/AiSuggestions.tsx";
import LoginPage from "./pages/auth/LoginPage.tsx";
import RegisterPage from "./pages/auth/RegisterPage.tsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.tsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.tsx";
import PrivacyPage from "./pages/legal/PrivacyPage.tsx";
import TermsPage from "./pages/legal/TermsPage.tsx";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage.tsx";
import { EmailVerificationProvider } from "./context/EmailVerificationContext.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { MainPage } from "./pages/main/Main.tsx";
import { AuthProvider } from "./AuthContext.tsx";
import { CurrencyProvider } from "./context/CurrencyContext.tsx";
import { VaultProvider } from "./context/VaultContext.tsx";
import { Layout } from "./Layout.tsx";
import AuthCallback from "./pages/auth/AuthCallback.tsx";
import { PortfolioProvider } from "./context/PortfolioContext.tsx";
import NewPortfolioPage from "./pages/portfolio/NewPortfolioPage.tsx";
import Profile from "./pages/profile/Profile.tsx";

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "/main",
        element: <MainPage />,
      },
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/register",
        element: <RegisterPage />,
      },
      {
        path: "/forgot-password",
        element: <ForgotPasswordPage />,
      },
      {
        path: "/reset-password",
        element: <ResetPasswordPage />,
      },
      {
        path: "/verify-email",
        element: <VerifyEmailPage />,
      },
      {
        path: "/privacy",
        element: <PrivacyPage />,
      },
      {
        path: "/terms",
        element: <TermsPage />,
      },
      {
        element: <PortfolioProviderWrapper />,
        children: [
          {
            path: "portfolios/user/:userId",
            element: <PortfoliosPage />,
          },
          {
            path: "portfolios/:id",
            element: <NewPortfolioPage />,
          },
        ],
      },
      {
        path: "/portfolios/:portfolioId/ai-suggestions",
        element: <AiSuggestions />,
      },
      {
        path: "/settings",
        element: <Profile />,
      },
      {
        path: "/auth-redirect",
        element: <AuthCallback />,
      },
    ],
  },
]);

import { Outlet } from "react-router-dom";

function PortfolioProviderWrapper() {
  return (
    <PortfolioProvider>
      <Outlet />
    </PortfolioProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <EmailVerificationProvider>
        <VaultProvider>
          <CurrencyProvider>
            <RouterProvider router={router} />
          </CurrencyProvider>
        </VaultProvider>
      </EmailVerificationProvider>
    </AuthProvider>
  </StrictMode>,
);
