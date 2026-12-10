import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from '@/components/layout/AdminShell';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminPedidosPage } from '@/pages/admin/AdminPedidosPage';
import { AdminUsuariosPage } from '@/pages/admin/AdminUsuariosPage';
import { AdminCatadoresPage } from '@/pages/admin/AdminCatadoresPage';
import { AdminTiposLixoPage } from '@/pages/admin/AdminTiposLixoPage';
import { AdminTeamPage } from '@/pages/admin/AdminTeamPage';
import { AdminProfilePage } from '@/pages/admin/AdminProfilePage';
import { CatadorColetasPage } from '@/pages/catador/CatadorColetasPage';
import { CatadorPerfilPage } from '@/pages/catador/CatadorPerfilPage';
import { CatadorRadarPage } from '@/pages/catador/CatadorRadarPage';
import { CatadorVeiculosPage } from '@/pages/catador/CatadorVeiculosPage';
import { MoradorColetasPage } from '@/pages/morador/MoradorColetasPage';
import { MoradorEnderecosPage } from '@/pages/morador/MoradorEnderecosPage';
import { MoradorHomePage } from '@/pages/morador/MoradorHomePage';
import { MoradorPerfilPage } from '@/pages/morador/MoradorPerfilPage';
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { RegisterCatadorPage } from '@/pages/public/RegisterCatadorPage';
import { RegisterMoradorPage } from '@/pages/public/RegisterMoradorPage';
import { AdminPermission, Role } from '@/types/api';
import { AdminGuard, AdminPermissionGuard, RoleGuard } from './guards';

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
      <Routes>
        {/* Rotas Públicas */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/entrar" element={<LoginPage />} />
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

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
