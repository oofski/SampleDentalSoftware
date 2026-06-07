import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactElement } from 'react';
import { DataProvider } from '@/data/store';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import type { ModuleKey } from '@/auth/roles';
import { Login } from '@/auth/Login';
import { AppLayout } from '@/components/layout/AppLayout';
import { Dashboard } from '@/pages/Dashboard';
import { Scheduling } from '@/pages/scheduling/Scheduling';
import { Patients } from '@/pages/patients/Patients';
import { PatientChart } from '@/pages/patients/PatientChart';
import { TreatmentPlanning } from '@/pages/treatment/TreatmentPlanning';
import { Imaging } from '@/pages/imaging/Imaging';
import { Reporting } from '@/pages/reporting/Reporting';
import { Inventory } from '@/pages/inventory/Inventory';
import { Settings } from '@/pages/settings/Settings';
import { ComingSoon } from '@/pages/placeholders/ComingSoon';

/** Redirect to the dashboard if the current role can't access a module. */
function Guard({ module, children }: { module: ModuleKey; children: ReactElement }) {
  const { can } = useAuth();
  return can(module) ? children : <Navigate to="/" replace />;
}

function Root() {
  const { currentUser } = useAuth();
  if (!currentUser) return <Login />;

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Guard module="dashboard"><Dashboard /></Guard>} />
          <Route path="/scheduling" element={<Guard module="scheduling"><Scheduling /></Guard>} />
          <Route path="/patients" element={<Guard module="patients"><Patients /></Guard>} />
          <Route path="/patients/:id" element={<Guard module="patients"><PatientChart /></Guard>} />
          <Route path="/treatment" element={<Guard module="treatment"><TreatmentPlanning /></Guard>} />
          <Route path="/imaging" element={<Guard module="imaging"><Imaging /></Guard>} />
          <Route path="/reporting" element={<Guard module="reporting"><Reporting /></Guard>} />
          <Route path="/inventory" element={<Guard module="inventory"><Inventory /></Guard>} />
          <Route path="/billing" element={<Guard module="billing"><ComingSoon moduleKey="billing" /></Guard>} />
          <Route path="/insurance" element={<Guard module="insurance"><ComingSoon moduleKey="insurance" /></Guard>} />
          <Route path="/communication" element={<Guard module="communication"><ComingSoon moduleKey="communication" /></Guard>} />
          <Route path="/staff" element={<Guard module="staff"><ComingSoon moduleKey="staff" /></Guard>} />
          <Route path="/compliance" element={<Guard module="compliance"><ComingSoon moduleKey="compliance" /></Guard>} />
          <Route path="/locations" element={<Guard module="locations"><ComingSoon moduleKey="locations" /></Guard>} />
          <Route path="/settings" element={<Guard module="settings"><Settings /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export function App() {
  return (
    <DataProvider>
      <ToastProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </ToastProvider>
    </DataProvider>
  );
}
