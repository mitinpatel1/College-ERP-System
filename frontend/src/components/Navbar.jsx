import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, Menu, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';

const Navbar = ({ toggleSidebar }) => {
  const { token, user } = useAuth();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch user notifications
  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/auth/notifications`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (err) {
      console.error('Fetch notifications error:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Poll notifications every 30 seconds for live updates
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [token]);

  // Mark notification as read
  const markAsRead = async (id) => {
    try {
      const res = await fetch(`${API_URL}/auth/notifications/${id}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, read_status: 1 } : n)
        );
      }
    } catch (err) {
      console.error('Mark read error:', err);
    }
  };

  // Get current page title from path
  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/') return 'Dashboard Overview';
    if (path === '/employees') return 'Employee Directory';
    if (path.startsWith('/employees/')) return 'Employee Profile';
    if (path === '/attendance') return 'Attendance & Timesheets';
    if (path === '/leaves') return 'Time Off & Leave Requests';
    if (path === '/payroll') return 'Payroll & Payslips';
    if (path === '/inventory') return 'Inventory & Warehousing';
    if (path === '/sales') return 'Sales & Billing';
    if (path === '/purchases') return 'Purchases & Procurement';
    if (path === '/customers') return 'CRM Customers';
    if (path === '/analytics') return 'AI Business Analytics';
    return 'ERP Portal';
  };

  const unreadCount = notifications.filter(n => n.read_status === 0).length;

  return (
    <header className="navbar">
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button className="menu-toggle" onClick={toggleSidebar}>
          <Menu size={22} />
        </button>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{getPageTitle()}</h2>
      </div>

      <div className="nav-actions" ref={dropdownRef}>
        <div style={{ position: 'relative' }}>
          <button className="nav-btn" onClick={() => setShowDropdown(!showDropdown)}>
            <Bell size={20} />
            {unreadCount > 0 && <span className="notification-badge"></span>}
          </button>

          {showDropdown && (
            <div className="notification-dropdown">
              <div className="notif-header">
                <h3>Notifications</h3>
                {unreadCount > 0 && <span onClick={async () => {
                  // Mark all as read sequentially
                  const unreadNotifs = notifications.filter(n => n.read_status === 0);
                  for (const n of unreadNotifs) {
                    await markAsRead(n.id);
                  }
                }}>Mark all read</span>}
              </div>
              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div className="notif-empty">No notifications yet</div>
                ) : (
                  notifications.map(notif => (
                    <div 
                      key={notif.id} 
                      className={`notif-item ${notif.read_status === 0 ? 'unread' : ''}`}
                      onClick={() => notif.read_status === 0 && markAsRead(notif.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div className="notif-title" style={{ color: notif.read_status === 0 ? 'white' : 'var(--text-muted)' }}>
                          {notif.title}
                        </div>
                        {notif.read_status === 0 && (
                          <Check size={12} style={{ color: 'var(--success)', cursor: 'pointer' }} />
                        )}
                      </div>
                      <div className="notif-msg">{notif.message}</div>
                      <span className="notif-time">
                        {new Date(notif.created_at || Date.now()).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div style={{ height: '32px', width: '1px', backgroundColor: 'var(--border-color)' }}></div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Logged in:</span>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>{user?.username}</span>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
