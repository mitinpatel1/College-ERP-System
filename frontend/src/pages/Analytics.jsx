import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import { Sparkles, BarChart3, LineChart, ShieldAlert, Cpu } from 'lucide-react';

const Analytics = () => {
  const { user, token } = useAuth();
  const [chartData, setChartData] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  
  // Loading states
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');

  const fetchCharts = async () => {
    setLoadingCharts(true);
    try {
      const res = await fetch(`${API_URL}/analytics/charts-data`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChartData(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingCharts(false);
    }
  };

  const generateAiInsights = async () => {
    setLoadingAi(true);
    setAiError('');
    try {
      const res = await fetch(`${API_URL}/analytics/ai-insights`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setAiInsights(data);
      } else {
        setAiError(data.error || 'AI compiler failed.');
      }
    } catch (err) {
      console.error(err);
      setAiError('Connection failed.');
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchCharts();
    }
  }, [user, token]);

  // Clean renderer helper for simple markdown insights
  const renderFormattedInsights = (text) => {
    if (!text) return null;
    
    // Split by newlines and parse basic formatting
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      
      if (trimmed.startsWith('###')) {
        return <h3 key={idx} style={{ marginTop: '20px', marginBottom: '8px', color: 'white' }}>{trimmed.replace('###', '').trim()}</h3>;
      }
      if (trimmed.startsWith('##')) {
        return <h2 key={idx} style={{ marginTop: '24px', marginBottom: '12px', color: 'white' }}>{trimmed.replace('##', '').trim()}</h2>;
      }
      if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
        const content = trimmed.substring(1).trim();
        // Check for basic bold tags
        const formatted = parseBold(content);
        return <li key={idx} style={{ marginLeft: '20px', marginBottom: '6px', color: 'var(--text-muted)' }}>{formatted}</li>;
      }
      if (trimmed.startsWith('1.') || trimmed.startsWith('2.') || trimmed.startsWith('3.') || trimmed.startsWith('4.')) {
        const content = trimmed.substring(2).trim();
        const formatted = parseBold(content);
        return <p key={idx} style={{ marginLeft: '12px', marginBottom: '8px', color: 'var(--text-muted)' }}><strong>{trimmed.substring(0, 2)}</strong> {formatted}</p>;
      }
      if (trimmed.length === 0) return <br key={idx} />;
      
      return <p key={idx} style={{ marginBottom: '10px', color: 'var(--text-main)', lineHeight: '1.6' }}>{parseBold(trimmed)}</p>;
    });
  };

  // Helper to turn **text** into bold html tags
  const parseBold = (text) => {
    const parts = text.split('**');
    return parts.map((part, index) => {
      // odd indices are within **
      return index % 2 === 1 ? <strong key={index} style={{ color: 'white' }}>{part}</strong> : part;
    });
  };

  // Vibrant chart colors
  const COLORS = ['#6366F1', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444'];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>AI Business Analytics</h1>
          <p>Evaluate organizational financial timelines, inventory allocations, and run Generative AI strategic audits.</p>
        </div>
      </div>

      {/* AI Strategist Panel */}
      <div className="ai-insights-box">
        <div className="ai-header">
          <h2 style={{ fontSize: '1.2rem', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={20} style={{ color: 'var(--primary)' }} />
            <span>Generative AI Strategist</span>
          </h2>
          <button 
            className="btn btn-primary" 
            onClick={generateAiInsights} 
            disabled={loadingAi}
          >
            {loadingAi ? 'Analyzing ERP Data...' : 'Audit Business Metrics'}
          </button>
        </div>

        {loadingAi && (
          <div className="loader-container" style={{ minHeight: '180px' }}>
            <div className="loader"></div>
            <p style={{ color: 'var(--primary)', fontWeight: 600 }}>Gathering financial ledgers, staff records, and warehouse SKUs...</p>
          </div>
        )}

        {aiError && (
          <div className="badge badge-terminated" style={{ width: '100%', padding: '12px', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <ShieldAlert size={16} />
            <span>AI Compilation Error: {aiError}</span>
          </div>
        )}

        {!loadingAi && !aiInsights && !aiError && (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Click <strong>"Audit Business Metrics"</strong> to compile relational records and generate corporate strategic advice.
          </div>
        )}

        {!loadingAi && aiInsights && (
          <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <div className="ai-badge">
                <Cpu size={14} />
                <span>Powered by {aiInsights.provider}</span>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-dark)' }}>Audited at: {new Date().toLocaleTimeString()}</span>
            </div>
            <div className="ai-content">
              {renderFormattedInsights(aiInsights.insights)}
            </div>
          </div>
        )}
      </div>

      {/* Recharts Timelines */}
      {!loadingCharts && chartData ? (
        <>
          <div className="charts-grid">
            
            {/* Cashflow timeline */}
            <div className="card chart-card">
              <div className="chart-header">
                <h3 style={{ color: 'white', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem' }}>
                  <LineChart size={18} className="text-primary" />
                  <span>Financial Cashflow TIMELINE</span>
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>Monthly timeline for Sales, Procurement costs, and Payroll expenditure.</p>
              </div>

              <div style={{ flex: 1, minHeight: '280px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData.financialTimeline}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPurchases" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="month" stroke="var(--text-dark)" style={{ fontSize: '0.78rem' }} />
                    <YAxis stroke="var(--text-dark)" style={{ fontSize: '0.78rem' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'var(--border-color)', color: 'white' }} />
                    <Legend wrapperStyle={{ fontSize: '0.82rem', paddingTop: '10px' }} />
                    <Area type="monotone" dataKey="Sales" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                    <Area type="monotone" dataKey="Purchases" stroke="#8B5CF6" strokeWidth={2} fillOpacity={1} fill="url(#colorPurchases)" />
                    <Area type="monotone" dataKey="Payroll" stroke="#EF4444" strokeWidth={2} fillOpacity={0} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Warehouse stock allocations */}
            <div className="card chart-card">
              <div className="chart-header">
                <h3 style={{ color: 'white', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem' }}>
                  <BarChart3 size={18} className="text-secondary" />
                  <span>Category Distribution</span>
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>Item types currently logged inside catalog.</p>
              </div>

              <div style={{ flex: 1, minHeight: '280px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData.inventoryDistribution}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="category" stroke="var(--text-dark)" style={{ fontSize: '0.72rem' }} />
                    <YAxis stroke="var(--text-dark)" style={{ fontSize: '0.78rem' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'var(--border-color)', color: 'white' }} />
                    <Bar dataKey="stock" fill="#6366F1" radius={[4, 4, 0, 0]}>
                      {chartData.inventoryDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </>
      ) : (
        <div className="loader-container">
          <div className="loader"></div>
          <p>Compiling stats and timeline graphics...</p>
        </div>
      )}
    </div>
  );
};

export default Analytics;
