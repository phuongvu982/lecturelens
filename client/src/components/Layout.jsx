import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="nav">
        <span className="brand">
          <span className="brand-dot" />
          LectureLens
        </span>
        <nav>
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/courses">Môn học</NavLink>
          <NavLink to="/review">Ôn tập</NavLink>
          <NavLink to="/tags">Thẻ</NavLink>
          {user.role === 'admin' && <NavLink to="/admin">Quản trị</NavLink>}
        </nav>
        <span className="spacer" />
        <div className="user-pill">
          <span>{user.name}</span>
          <span className={`badge ${user.role === 'admin' ? 'badge-admin' : 'badge-neutral'}`}>
            {user.role === 'admin' ? 'Admin' : 'Học viên'}
          </span>
          <button className="ghost sm" onClick={handleLogout}>
            Đăng xuất
          </button>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
