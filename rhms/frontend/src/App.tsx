import React, { Component, Suspense, type ReactNode } from 'react'
import { Routes, Route, Outlet, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { LanguageProvider } from './context/LanguageContext'
import { ToastProvider } from './context/ToastContext'

// Barre de navigation et pied de page : présents sur toutes les pages publiques, chargés immédiatement
// (en chargement différé, la page s'affichait d'abord sans navigation).
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import PageLoader from './components/shared/PageLoader'
const Home = React.lazy(() => import('./pages/Home'))
const About = React.lazy(() => import('./pages/About'))
const Actions = React.lazy(() => import('./pages/Actions'))
const Projects = React.lazy(() => import('./pages/Projects'))
const Actualites = React.lazy(() => import('./pages/Actualites'))
const Galerie = React.lazy(() => import('./pages/Galerie'))
const Contact = React.lazy(() => import('./pages/Contact'))
const Connexion = React.lazy(() => import('./pages/Connexion'))
const Don = React.lazy(() => import('./pages/Don'))
const DonorPortal = React.lazy(() => import('./pages/DonorPortal'))
const VolunteerPortal = React.lazy(() => import('./pages/VolunteerPortal'))
const Blog = React.lazy(() => import('./pages/Blog'))
const Legal = React.lazy(() => import('./pages/Legal'))
const NotFound = React.lazy(() => import('./pages/NotFound'))
const Verifier = React.lazy(() => import('./pages/Verifier'))

// Admin Components
const AdminLayout = React.lazy(() => import('./pages/admin/AdminLayout'))
const AdminLogin = React.lazy(() => import('./pages/admin/AdminLogin'))
const RequireAuth = React.lazy(() => import('./pages/admin/RequireAuth'))
const AdminOverview = React.lazy(() => import('./pages/admin/AdminOverview'))
const AdminMessages = React.lazy(() => import('./pages/admin/AdminMessages'))
const AdminProjets = React.lazy(() => import('./pages/admin/AdminProjets'))
const AdminEquipe = React.lazy(() => import('./pages/admin/AdminEquipe'))
const AdminDons = React.lazy(() => import('./pages/admin/AdminDons'))
const AdminGalerie = React.lazy(() => import('./pages/admin/AdminGalerie'))
const AdminStocks = React.lazy(() => import('./pages/admin/AdminStocks'))
const AdminUtilisateurs = React.lazy(() => import('./pages/admin/AdminUtilisateurs'))
const AdminProfil = React.lazy(() => import('./pages/admin/AdminProfil'))
const AdminActualites = React.lazy(() => import('./pages/admin/AdminActualites'))
const AdminLogs = React.lazy(() => import('./pages/admin/AdminLogs'))
const AdminBeneficiaires = React.lazy(() => import('./pages/admin/AdminBeneficiaires'))
const AdminDistributions = React.lazy(() => import('./pages/admin/AdminDistributions'))
const AdminCampagnes = React.lazy(() => import('./pages/admin/AdminCampagnes'))
const AdminBenevoles = React.lazy(() => import('./pages/admin/AdminBenevoles'))
const AdminRapports = React.lazy(() => import('./pages/admin/AdminRapports'))
const AdminCertificats = React.lazy(() => import('./pages/admin/AdminCertificats'))


class ErrorBoundary extends Component<{children: ReactNode}, {hasError: boolean, error: any}> {
  constructor(props: {children: ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, info: { componentStack?: string | null }) {
    console.error('Erreur de rendu :', error, info?.componentStack)
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md text-center space-y-4">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Une erreur est survenue</h1>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Cette page n'a pas pu s'afficher. Rechargez-la ; si le problème persiste, contactez-nous.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
            >
              Recharger la page
            </button>
            {/* Détails techniques uniquement en développement : jamais exposés aux visiteurs. */}
            {import.meta.env.DEV && this.state.error && (
              <pre className="text-left text-xs bg-red-50 text-red-900 p-3 rounded-lg border border-red-200 overflow-auto">
                {String(this.state.error)}
                {'\n'}
                {this.state.error.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Layout pour les routes publiques (Navbar + Footer)
function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-light dark:bg-gray-900 transition-colors">
      <ErrorBoundary>
        <Navbar />
      </ErrorBoundary>
      <main className="flex-1">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  )
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <ToastProvider>
              <Suspense fallback={<PageLoader variant="screen" />}>
                <Routes>
                  {/* ── Admin Login Route ── */}
                  <Route path="/admin/login" element={<AdminLogin />} />

                  {/* ── Protected Admin routes ── */}
                  <Route path="/admin" element={<RequireAuth />}>
                    <Route element={<AdminLayout />}>
                      <Route index element={<AdminOverview />} />
                      <Route path="campagnes" element={<AdminCampagnes />} />
                      <Route path="actualites" element={<AdminActualites />} />
                      <Route path="messages" element={<AdminMessages />} />
                      <Route path="projets" element={<AdminProjets />} />
                      <Route path="distributions" element={<AdminDistributions />} />
                      <Route path="equipe" element={<AdminEquipe />} />
                      <Route path="dons" element={<AdminDons />} />
                      <Route path="galerie" element={<AdminGalerie />} />
                      <Route path="stocks" element={<AdminStocks />} />
                      <Route path="beneficiaires" element={<AdminBeneficiaires />} />
                      <Route path="benevoles" element={<AdminBenevoles />} />
                      <Route path="rapports" element={<AdminRapports />} />
                      <Route path="utilisateurs" element={<AdminUtilisateurs />} />
                      <Route path="profil" element={<AdminProfil />} />
                      <Route path="logs" element={<AdminLogs />} />
                      <Route path="certificats" element={<AdminCertificats />} />
                    </Route>
                  </Route>

                  {/* ── Public routes via PublicLayout ── */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/a-propos" element={<About />} />
                    <Route path="/nos-actions" element={<Actions />} />
                    <Route path="/projets" element={<Projects />} />
                    <Route path="/actualites" element={<Actualites />} />
                    <Route path="/galerie" element={<Galerie />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/connexion" element={<Connexion />} />
                    <Route path="/faire-un-don" element={<Don />} />
                    <Route path="/espace-donateur" element={<DonorPortal />} />
                    <Route path="/espace-benevole" element={<VolunteerPortal />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/transparence" element={<Navigate to="/blog" replace />} />
                    <Route path="/mentions-legales" element={<Legal />} />
                    <Route path="/verifier" element={<Verifier />} />
                    <Route path="/verifier/:code" element={<Verifier />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
