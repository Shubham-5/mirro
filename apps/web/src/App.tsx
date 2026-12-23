import { BrowserRouter, Route, Routes } from 'react-router';
import { RequireLogin } from '@/features/Auth/components/RequireLogin';
import { BoardPage } from '@/pages/Board';
import { DashboardPage } from '@/pages/Dashboard';
import { LoginPage } from '@/pages/Login';
import { SharedLinkPage } from '@/pages/SharedLink';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireLogin />}>
          <Route index element={<DashboardPage />} />
          <Route path="/board/:boardId" element={<BoardPage />} />
          <Route path="/share/:token" element={<SharedLinkPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
