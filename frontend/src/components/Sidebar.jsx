import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Users, 
  Clock, 
  CalendarDays, 
  CreditCard, 
  Boxes, 
  TrendingUp, 
  ShoppingCart, 
  UserSquare2, 
  LineChart, 
  LogOut,
  Building
} from 'lucide-react';

const Sidebar = ({ isOpen, toggleSidebar }) => {
  const { user, logout } = useAuth();

  if (!user) return null;

  // Define navigation items based on user roles
  const getNavItems = () => {
    const role = user.role;
    
    const items = [
      { path: '/', label: 'Dashboard', icon: <LayoutDashboard size={20} />, roles: ['Admin', 'Manager', 'Employee'] },
      { path: '/employees', label: 'Employees', icon: <Users size={20} />, roles: ['Admin', 'Manager', 'Employee'] },
      { path: '/attendance', label: 'Attendance', icon: <Clock size={20} />, roles: ['Admin', 'Manager', 'Employee'] },
      { path: '/leaves', label: 'Leaves', icon: <CalendarDays size={20} />, roles: ['Admin', 'Manager', 'Employee'] },
      { path: '/payroll', label: 'Payroll', icon: <CreditCard size={20} />, roles: ['Admin', 'Manager', 'Employee'] },
      { path: '/inventory', label: 'Inventory', icon: <Boxes size={20} />, roles: ['Admin', 'Manager'] },
      { path: '/sales', label: 'Sales', icon: <TrendingUp size={20} />, roles: ['Admin', 'Manager'] },
      { path: '/purchases', label: 'Purchases', icon: <ShoppingCart size={20} />, roles: ['Admin', 'Manager'] },
      { path: '/customers', label: 'Customers CRM', icon: <UserSquare2 size={20} />, roles: ['Admin', 'Manager'] },
      { path: '/analytics', label: 'AI Analytics', icon: <LineChart size={20} />, roles: ['Admin', 'Manager'] },
    ];

    return items.filter(item => item.roles.includes(role));
  };

  const navItems = getNavItems();
  const initials = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-logo">
        <Building size={24} className="text-primary" />
        <span>ABESIT ERP</span>
      </div>

      <nav style={{ flex: 1 }}>
        <ul className="sidebar-nav">
          {navItems.map((item, index) => (
            <li key={index}>
              <NavLink 
                to={item.path} 
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => {
                  if (window.innerWidth <= 768) {
                    toggleSidebar();
                  }
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="user-snippet">
          <div className="user-avatar">{initials}</div>
          <div className="user-detail">
            <div className="name">{user.first_name} {user.last_name}</div>
            <div className="role">{user.role}</div>
          </div>
        </div>
        
        <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={logout}>
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
