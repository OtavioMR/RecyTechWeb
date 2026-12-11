import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AdminShell } from '@/components/layout/AdminShell';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { WorkspaceShellSkeleton } from '@/components/ui/Skeletons';
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { PrivacyPolicyPage } from '@/pages/public/PrivacyPolicyPage';
import { RegisterCatadorPage } from '@/pages/public/RegisterCatadorPage';
import { RegisterMoradorPage } from '@/pages/public/RegisterMoradorPage';
import { AdminAuthProvider } from '@/features/admin/AdminAuthContext';
import { AdminPermission, Role } from '@/types/api';
import { AdminGuard, AdminPermissionGuard, RoleGuard } from './guards';

function lazyNamed<T extends Record<string, ComponentType<object>>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

const MoradorHomePage = lazyNamed(() => import('@/pages/morador/MoradorHomePage'), 'MoradorHomePage');
const MoradorColetasPage = lazyNamed(
  () => import('@/pages/morador/MoradorColetasPage'),
  'MoradorColetasPage',
);
const MoradorEnderecosPage = lazyNamed(
  () => import('@/pages/morador/MoradorEnderecosPage'),
  'MoradorEnderecosPage',
);
const MoradorPerfilPage = lazyNamed(
  () => import('@/pages/morador/MoradorPerfilPage'),
  'MoradorPerfilPage',
);

const CatadorRadarPage = lazyNamed(
  () => import('@/pages/catador/CatadorRadarPage'),
  'CatadorRadarPage',
);
const CatadorColetasPage = lazyNamed(
  () => import('@/pages/catador/CatadorColetasPage'),
  'CatadorColetasPage',
);
const CatadorVeiculosPage = lazyNamed(
  () => import('@/pages/catador/CatadorVeiculosPage'),
  'CatadorVeiculosPage',
);
const CatadorPerfilPage = lazyNamed(
  () => import('@/pages/catador/CatadorPerfilPage'),
  'CatadorPerfilPage',
);

const AdminLoginPage = lazyNamed(() => import('@/pages/admin/AdminLoginPage'), 'AdminLoginPage');
const AdminDashboardPage = lazyNamed(
  () => import('@/pages/admin/AdminDashboardPage'),
  'AdminDashboardPage',
);
const AdminPedidosPage = lazyNamed(
  () => import('@/pages/admin/AdminPedidosPage'),
  'AdminPedidosPage',
);
const AdminUsuariosPage = lazyNamed(
  () => import('@/pages/admin/AdminUsuariosPage'),
  'AdminUsuariosPage',
);
const AdminCatadoresPage = lazyNamed(
  () => import('@/pages/admin/AdminCatadoresPage'),
  'AdminCatadoresPage',
);
const AdminTiposLixoPage = lazyNamed(
  () => import('@/pages/admin/AdminTiposLixoPage'),
  'AdminTiposLixoPage',
);
const AdminTeamPage = lazyNamed(() => import('@/pages/admin/AdminTeamPage'), 'AdminTeamPage');
const AdminProfilePage = lazyNamed(
  () => import('@/pages/admin/AdminProfilePage'),
  'AdminProfilePage',
);

/** Monta a sessão administrativa somente nas rotas `/admin/*`. */
function AdminAuthLayout() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

/**
 * Roteador principal da aplicação RecyTech.
 *
 * Separa fisicamente três domínios de navegação:
 * 1. Público (`/`, `/entrar`, `/cadastro/*`)
 * 2. Operação de campo (`/morador/*` e `/catador/*`) protegida por `RoleGuard`
 * 3. Governança administrativa (`/admin/login` e `/admin/*`) protegida por `AdminGuard`
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<WorkspaceShellSkeleton />}>
        <Routes>
          {/* Rotas Públicas */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/privacidade" element={<PrivacyPolicyPage />} />
          <Route path="/cadastro" element={<Navigate to="/cadastro/morador" replace />} />
          <Route path="/cadastro/morador" element={<RegisterMoradorPage />} />
          <Route path="/cadastro/catador" element={<RegisterCatadorPage />} />

          {/* Workspace do Morador */}
          <Route element={<RoleGuard allowedRoles={[Role.USUARIO]} />}>
            <Route path="/morador" element={<WorkspaceShell role={Role.USUARIO} />}>
              <Route index element={<MoradorHomePage />} />
              <Route path="coletas" element={<MoradorColetasPage />} />
              <Route path="enderecos" element={<MoradorEnderecosPage />} />
              <Route path="perfil" element={<MoradorPerfilPage />} />
            </Route>
          </Route>

          {/* Central do Catador */}
          <Route element={<RoleGuard allowedRoles={[Role.CATADOR]} />}>
            <Route path="/catador" element={<WorkspaceShell role={Role.CATADOR} />}>
              <Route index element={<CatadorRadarPage />} />
              <Route path="coletas" element={<CatadorColetasPage />} />
              <Route path="veiculos" element={<CatadorVeiculosPage />} />
              <Route path="perfil" element={<CatadorPerfilPage />} />
            </Route>
          </Route>

          {/* Portal Administrativo Separado */}
          <Route element={<AdminAuthLayout />}>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route element={<AdminGuard />}>
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route
                path="dashboard"
                element={
                  <AdminPermissionGuard permission={AdminPermission.DASHBOARD_VER}>
                    <AdminDashboardPage />
                  </AdminPermissionGuard>
                }
              />
              <Route
                path="coletas"
                element={
                  <AdminPermissionGuard permission={AdminPermission.PEDIDOS_VER}>
                    <AdminPedidosPage />
                  </AdminPermissionGuard>
                }
              />
              <Route
                path="moradores"
                element={
                  <AdminPermissionGuard permission={AdminPermission.USUARIOS_VER}>
                    <AdminUsuariosPage />
                  </AdminPermissionGuard>
                }
              />
              <Route
                path="catadores"
                element={
                  <AdminPermissionGuard permission={AdminPermission.CATADORES_VER}>
                    <AdminCatadoresPage />
                  </AdminPermissionGuard>
                }
              />
              <Route
                path="tipos-lixo"
                element={
                  <AdminPermissionGuard permission={AdminPermission.TIPOS_LIXO_VER}>
                    <AdminTiposLixoPage />
                  </AdminPermissionGuard>
                }
              />
              <Route
                path="equipe"
                element={
                  <AdminPermissionGuard permission={AdminPermission.ADMINS_VER}>
                    <AdminTeamPage />
                  </AdminPermissionGuard>
                }
              />
              <Route path="conta" element={<AdminProfilePage />} />
            </Route>
          </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
