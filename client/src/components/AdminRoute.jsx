import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminRoute() {
  const { user } = useAuth();
  if (!user || user.role !== 'admin') {
    return (
      <div className="card">
        <h1>403 – Không đủ quyền truy cập</h1>
        <p className="muted">Trang Quản trị chỉ dành cho tài khoản có vai trò Quản trị viên (admin).</p>
        <Link to="/">← Quay về Dashboard</Link>
      </div>
    );
  }
  return <Outlet />;
}
