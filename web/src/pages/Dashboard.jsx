import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { promptAPI, plansAPI } from '../services/api';
import PromptInput from '../components/PromptInput';
import PlanCard from '../components/PlanCard';
import './Dashboard.css';

const EXAMPLE_PROMPTS = [
  "Create a t3.micro EC2 instance with Ubuntu 22.04, open ports 22 and 80",
  "Set up a VPC with CIDR 10.0.0.0/16 and two subnets",
  "Create an RDS MySQL database with db.t3.micro instance",
  "Set up a load balancer with two public subnets",
  "Create a security group that allows SSH and HTTPS traffic"
];

function Dashboard() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadPlans();
  }, []);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const response = await plansAPI.list({ limit: 20 });
      setPlans(response.data.plans);
    } catch (err) {
      console.error('Failed to load plans:', err);
      setError('Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  const handlePromptSubmit = async (prompt) => {
    try {
      setGenerating(true);
      setError(null);
      const response = await promptAPI.generate(prompt);
      
      // Navigate to the newly created plan
      navigate(`/plans/${response.data.plan_id}`);
    } catch (err) {
      console.error('Failed to generate plan:', err);
      setError(err.response?.data?.message || 'Failed to generate plan');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="container">
      <div className="dashboard">
        <div className="dashboard-header">
          <h1>AI Infrastructure Agent</h1>
          <p>Describe your infrastructure needs in natural language, and we'll create a safe, reviewable plan for you.</p>
        </div>

        <PromptInput 
          onSubmit={handlePromptSubmit}
          loading={generating}
          examples={EXAMPLE_PROMPTS}
        />

        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}

        <div className="plans-section">
          <div className="section-header">
            <h2>Recent Plans</h2>
            <button className="btn btn-secondary" onClick={loadPlans}>
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="loading-container">
              <div className="loading"></div>
              <p>Loading plans...</p>
            </div>
          ) : plans.length === 0 ? (
            <div className="empty-state">
              <p>No plans yet. Create your first one above!</p>
            </div>
          ) : (
            <div className="plans-grid">
              {plans.map(plan => (
                <PlanCard 
                  key={plan._id} 
                  plan={plan}
                  onClick={() => navigate(`/plans/${plan._id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;