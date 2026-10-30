import { Routes, Route, Navigate } from 'react-router-dom';
import Rahmen from './layout/Rahmen';
import Capture from './pages/Capture';
import ApiDocs from './pages/ApiDocs';
import Login from './pages/Login';
import AdminVisitors from './components/admin/AdminVisitors';
import AdminDocuments from './components/admin/AdminDocuments';
import AdminContacts from './components/admin/AdminContacts';
import AdminSettings from './components/admin/AdminSettings';
import Nutzer from './pages/Nutzer';

function AuthGuard({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem('auth_token');
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <AuthGuard>
            <Rahmen />
          </AuthGuard>
        }
      >
        <Route path="/" element={<Capture />} />
        <Route path="/besucher" element={<AdminVisitors />} />
        {/* Eigener key: sonst behielte React beim Wechsel die Liste der anderen Art. */}
        <Route path="/dokumente" element={<AdminDocuments key="standard" art="standard" />} />
        <Route path="/axon-dokumente" element={<AdminDocuments key="axon" art="axon" />} />
        <Route path="/kontakte" element={<AdminContacts />} />
        <Route path="/nutzer" element={<Nutzer />} />
        <Route path="/einstellungen" element={<AdminSettings />} />
        <Route path="/api-docs" element={<ApiDocs />} />
        {/* Alte Adresse des Backoffice, fuer Lesezeichen. */}
        <Route path="/admin" element={<Navigate to="/besucher" replace />} />
      </Route>
    </Routes>
  );
}
