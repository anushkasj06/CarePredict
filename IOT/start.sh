#!/bin/bash

# Health Monitor - Start Script
# Starts both backend and frontend

echo "================================================"
echo "  Health Monitor - Bluetooth Smart Setup"
echo "================================================"
echo ""

# Colors
BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Check port availability
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 1
    fi
    return 0
}

if ! check_port 5001; then
    print_warning "Port 5001 is already in use. Killing existing process..."
    lsof -ti:5001 | xargs kill -9 2>/dev/null
    sleep 2
fi

if ! check_port 3000; then
    print_warning "Port 3000 is already in use. Killing existing process..."
    lsof -ti:3000 | xargs kill -9 2>/dev/null
    sleep 2
fi

# Start backend
print_status "Starting backend server..."
cd backend
npm start > ../backend.log 2>&1 &
BACKEND_PID=$!
print_success "Backend started (PID: $BACKEND_PID)"

# Wait for backend to start
sleep 4

# Start frontend
print_status "Starting frontend..."
cd ../frontend
npm start > ../frontend.log 2>&1 &
FRONTEND_PID=$!
print_success "Frontend started (PID: $FRONTEND_PID)"

echo ""
echo "================================================"
echo "  Application Running"
echo "================================================"
echo ""
echo -e "${GREEN}✓ Backend:${NC}  http://localhost:5001"
echo -e "${GREEN}✓ Frontend:${NC} http://localhost:3000"
echo ""
echo "Opening browser in 3 seconds..."
echo ""

sleep 3

# Try to open browser (works on most systems)
if command -v open &> /dev/null; then
    open "http://localhost:3000"
elif command -v xdg-open &> /dev/null; then
    xdg-open "http://localhost:3000"
else
    echo "Please manually open http://localhost:3000 in your browser"
fi

echo ""
echo "Available commands:"
echo "  tail -f backend.log  (view backend logs)"
echo "  tail -f frontend.log (view frontend logs)"
echo ""
echo "Press Ctrl+C to stop the application"
echo ""

# Wait for processes
wait
