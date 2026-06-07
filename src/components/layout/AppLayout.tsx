import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useData } from '@/data/store';
import { useToast } from '@/components/ui/Toast';

export function AppLayout() {
  const { backup, restore } = useData();
  const { toast } = useToast();

  // Wire the native File menu (Backup / Restore) to the data store.
  useEffect(() => {
    if (!window.mockDentalAPI) return;
    const offBackup = window.mockDentalAPI.onMenu('menu:backup', async () => {
      const r = await backup();
      if (r.ok) toast('Backup saved successfully');
    });
    const offRestore = window.mockDentalAPI.onMenu('menu:restore', async () => {
      const r = await restore();
      if (r.ok) toast('Practice data restored');
      else if (!r.canceled) toast('Restore failed', 'error');
    });
    return () => {
      offBackup();
      offRestore();
    };
  }, [backup, restore, toast]);

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main">
        <Topbar />
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
