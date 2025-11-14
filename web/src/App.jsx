import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Cloud, FileText, Activity, Database } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import PlanReview from './pages/PlanReview';
import ExecutionLogs from './pages/ExecutionLogs';
import Resources from './pages/Resources';
import './App.css';

function Navigation() {
  const location = useLocation();
  
  const navItems = [
    { path: '/', label: 'Dashboard', icon: Cloud },
    { path: '/resources', label: 'Resources', icon: Database }
  ];
  
  return (
    <nav className="navbar">
      <div className="container">
        <div className="nav-content">
          <div className="nav-brand">
            <Cloud size={24} />
            <span>AI Infrastructure Agent</span>
          </div>
          <div className="nav-links">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link 
                  key={item.path} 
                  to={item.path} 
                  className={`nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <Navigation />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/plans/:id" element={<PlanReview />} />
            <Route path="/executions/:id" element={<ExecutionLogs />} />
            <Route path="/resources" element={<Resources />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;