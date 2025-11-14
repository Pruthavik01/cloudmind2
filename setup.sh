#!/bin/bash

# AI Infrastructure Agent - Quick Setup Script
# This script helps you set up the project quickly

set -e

echo "🚀 AI Infrastructure Agent - Setup"
echo "=================================="
echo ""

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js >= 18.0.0"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version must be >= 18.0.0 (current: $(node -v))"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check if .env exists
if [ ! -f .env ]; then
    echo ""
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ Created .env file"
    echo "⚠️  Please edit .env and add your credentials:"
    echo "   - MONGODB_URI"
    echo "   - GEMINI_API_KEY"
    echo "   - AWS credentials (if you want real execution)"
    echo ""
    read -p "Press Enter to continue after editing .env..."
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install
echo "✅ Root dependencies installed"

cd server
npm install
echo "✅ Server dependencies installed"
cd ..

cd web
npm install
echo "✅ Web dependencies installed"
cd ..

# Create logs directory
mkdir -p server/logs
echo "✅ Created logs directory"

# Setup complete
echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Make sure MongoDB is running (or use MongoDB Atlas)"
echo "2. Edit .env with your credentials"
echo "3. Run 'docker-compose up' to start all services"
echo "   OR"
echo "   Run 'npm run dev' to start in development mode"
echo ""
echo "Endpoints:"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:4000"
echo ""
echo "Happy coding! 🚀"