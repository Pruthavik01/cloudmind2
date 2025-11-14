# AI Infrastructure Agent - MERN Stack

A production-ready AI-powered infrastructure management system that converts natural language prompts into safe, reviewable AWS infrastructure plans.

## 🏗️ Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   React UI  │─────▶│  Express API │─────▶│   MongoDB   │
│  (Vite)     │◀─────│  (Node.js)   │      │   (Atlas)   │
└─────────────┘      └──────────────┘      └─────────────┘
       │                     │
       │              ┌──────┴──────┐
       │              │             │
       │         ┌────▼────┐   ┌───▼────┐
       │         │ Gemini  │   │  AWS   │
       │         │   AI    │   │  SDK   │
       │         └─────────┘   └────────┘
       │
  Socket.IO (Real-time logs)
```

## 📋 Prerequisites

- Node.js >= 18.0.0
- Docker & Docker Compose
- MongoDB Atlas account (or local MongoDB)
- Gemini API key
- AWS credentials (for real execution)

## 🚀 Quick Start

### 1. Clone and Setup

```bash
# Create project directory
mkdir ai-agent-mern && cd ai-agent-mern

# Initialize npm workspaces (use the root package.json provided)
npm install
```

### 2. Environment Configuration

Create `.env` file in root directory:

```bash
# Copy from .env.example
cp .env.example .env

# Edit .env with your credentials
nano .env
```

**Required environment variables:**
- `MONGODB_URI` - Your MongoDB connection string
- `GEMINI_API_KEY` - Get from https://makersuite.google.com/app/apikey
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` - Your AWS credentials
- `DRY_RUN=true` - Keep this true for safety!

### 3. Run with Docker

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- MongoDB: localhost:27017

### 4. Run Locally (without Docker)

```bash
# Terminal 1 - Start MongoDB
mongod

# Terminal 2 - Start backend
cd server
npm install
npm run dev

# Terminal 3 - Start frontend
cd web
npm install
npm run dev
```

## 📁 Complete File Structure

You've received most files. Here's what you still need to create:

### Frontend Components

**web/src/components/PromptInput.jsx:**
```jsx
import { useState } from 'react';
import { Send } from 'lucide-react';
import './PromptInput.css';

function PromptInput({ onSubmit, loading, examples }) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (prompt.trim() && !loading) {
      onSubmit(prompt);
    }
  };

  return (
    <div className="prompt-input-container card">
      <form onSubmit={handleSubmit}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your infrastructure needs... (e.g., 'Create a t3.micro EC2 with Ubuntu')"
          rows={4}
          disabled={loading}
          className="prompt-textarea"
        />
        <div className="prompt-actions">
          <div className="example-prompts">
            {examples?.slice(0, 3).map((ex, i) => (
              <button
                key={i}
                type="button"
                className="example-chip"
                onClick={() => setPrompt(ex)}
                disabled={loading}
              >
                {ex}
              </button>
            ))}
          </div>
          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={loading || !prompt.trim()}
          >
            {loading ? (
              <>
                <div className="loading" />
                Generating...
              </>
            ) : (
              <>
                <Send size={16} />
                Generate Plan
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PromptInput;
```

**web/src/components/PromptInput.css:**
```css
.prompt-input-container {
  margin-bottom: 32px;
}

.prompt-textarea {
  width: 100%;
  padding: 12px;
  border: 2px solid #e5e7eb;
  border-radius: 8px;
  font-size: 14px;
  resize: vertical;
  transition: border-color 0.2s;
}

.prompt-textarea:focus {
  outline: none;
  border-color: #4f46e5;
}

.prompt-textarea:disabled {
  background: #f9fafb;
  cursor: not-allowed;
}

.prompt-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  gap: 12px;
  flex-wrap: wrap;
}

.example-prompts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  flex: 1;
}

.example-chip {
  padding: 6px 12px;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
}

.example-chip:hover:not(:disabled) {
  background: #e5e7eb;
  border-color: #d1d5db;
}

.example-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

### Create remaining component files similarly:

1. **PlanCard.jsx** - Display plan summary cards
2. **LogsPanel.jsx** - Real-time execution logs display  
3. **ResourceTable.jsx** - Table of AWS resources
4. **PlanReview.jsx** (page) - Detailed plan review and approval
5. **ExecutionLogs.jsx** (page) - Live execution monitoring
6. **Resources.jsx** (page) - Resource browser

## 🎯 Sample Prompts to Test

1. "Create a t3.micro EC2 with Ubuntu 22.04, open ports 22 and 80"
2. "Set up a VPC with CIDR 10.0.0.0/16 and two subnets in different AZs"
3. "Create a security group allowing SSH from my IP and HTTP from anywhere"
4. "Launch an RDS MySQL database with 20GB storage"
5. "Set up an Application Load Balancer with target group"

## 🔐 AWS IAM Policy

Attach this policy to your IAM user for testing:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ec2:RunInstances",
        "ec2:TerminateInstances",
        "ec2:DescribeInstances",
        "ec2:CreateVpc",
        "ec2:CreateSubnet",
        "ec2:CreateSecurityGroup",
        "ec2:AuthorizeSecurityGroupIngress",
        "ec2:DescribeVpcs",
        "ec2:DescribeSubnets",
        "ec2:DescribeSecurityGroups",
        "rds:CreateDBInstance",
        "rds:DeleteDBInstance",
        "rds:DescribeDBInstances",
        "elasticloadbalancing:CreateLoadBalancer",
        "elasticloadbalancing:DescribeLoadBalancers"
      ],
      "Resource": "*"
    }
  ]
}
```

## 🛡️ Safety Features

- **DRY_RUN mode**: Default=true, simulates all AWS operations
- **Plan validation**: Schema validation before execution
- **Approval workflow**: All plans require explicit approval
- **Audit logs**: Complete execution history in MongoDB
- **Cost estimates**: LLM provides cost projections
- **Destructive action warnings**: Extra confirmation for deletions

## 📊 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/prompt` | POST | Generate infrastructure plan |
| `/api/plans` | GET | List all plans |
| `/api/plans/:id` | GET | Get plan details |
| `/api/plans/:id/approve` | POST | Approve and execute plan |
| `/api/plans/:id/cancel` | POST | Cancel execution |
| `/api/executions/:id/logs` | GET | Get execution logs |
| `/api/resources` | GET | List tracked resources |
| `/api/resources/:id` | GET | Get resource details |

## 🧪 Testing

```bash
# Backend tests
cd server
npm test

# Test API endpoint
curl -X POST http://localhost:4000/api/prompt \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Create a t3.micro EC2 with Ubuntu"}'
```

## 🐛 Troubleshooting

**MongoDB connection fails:**
- Check `MONGODB_URI` in .env
- Ensure MongoDB is running
- Check network connectivity to Atlas

**Gemini API errors:**
- Verify `GEMINI_API_KEY` is correct
- Check API quota limits
- Ensure billing is enabled

**AWS operations fail:**
- Verify AWS credentials
- Check IAM permissions
- Ensure correct `AWS_REGION`
- Confirm DRY_RUN setting

**Socket.IO not connecting:**
- Check CORS settings in server
- Verify frontend is connecting to correct backend URL
- Check browser console for errors

## 📝 Development Notes

### Adding New AWS Actions

1. Add action to allowed list in `planValidator.js`
2. Create schema in `actionSchemas`
3. Implement executor in `awsService.js`
4. Update LLM system prompt in `llmService.js`

### Implementing Authentication

The project has User model ready. To implement auth:

1. Create `server/src/routes/auth.js`
2. Add JWT middleware
3. Protect routes with auth middleware
4. Update frontend to handle auth state

## 🚢 Deployment

### Backend (Railway/Render/Heroku)

```bash
# Build command
npm install --workspaces

# Start command
npm run start --workspace=server
```

### Frontend (Vercel/Netlify)

```bash
# Build command
cd web && npm install && npm run build

# Output directory
web/dist
```

### Environment Variables

Set all variables from `.env.example` in your deployment platform.

## 📚 Learning Resources

- [AWS SDK v3 Docs](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/)
- [Gemini API Docs](https://ai.google.dev/docs)
- [MongoDB Mongoose](https://mongoosejs.com/docs/)
- [Socket.IO Docs](https://socket.io/docs/v4/)

## 🤝 Contributing

This is a student project template. Feel free to:
- Add more AWS services (S3, Lambda, etc.)
- Implement authentication
- Add cost tracking
- Create deployment templates
- Build a chatbot interface
- Add plan templates

## 📄 License

MIT License - Free for educational use

## ✨ Features Checklist

- [x] Natural language to JSON plan conversion
- [x] Plan validation with Joi schemas
- [x] MongoDB persistence
- [x] Real-time execution logs with Socket.IO
- [x] Resource state tracking
- [x] DRY_RUN safety mode
- [x] Docker compose setup
- [x] REST API with Express
- [x] React dashboard with Vite
- [ ] User authentication (optional)
- [ ] AI chatbot interface (assignment requirement)
- [ ] Advanced cost calculation
- [ ] Plan templates
- [ ] Terraform export

## 🎓 Assignment Submission

Include:
1. This README
2. All source code
3. `.env.example` file
4. Sample screenshots
5. Architecture diagram
6. Test results with sample prompts

**Important:** Never commit `.env` with real credentials!

---

Built with ❤️ for learning cloud infrastructure automation