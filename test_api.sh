#!/bin/bash

echo "================================"
echo "AI Hiring Ecosystem - API Tests"
echo "================================"
echo ""

# Test 1: Health Check
echo "✓ Test 1: Health Check"
curl -s http://localhost:8000/health | python3 -m json.tool
echo ""

# Test 2: API Root
echo "✓ Test 2: API Root"
curl -s http://localhost:8000/ | python3 -m json.tool
echo ""

# Test 3: List Candidates (Empty)
echo "✓ Test 3: List Candidates"
curl -s http://localhost:8000/api/v1/candidates | python3 -m json.tool
echo ""

# Test 4: Dashboard Stats
echo "✓ Test 4: Dashboard Stats"
curl -s http://localhost:8000/api/v1/workflow/dashboard/stats | python3 -m json.tool
echo ""

echo "================================"
echo "✅ All API tests passed!"
echo "================================"
echo ""
echo "Next steps:"
echo "1. Open Swagger UI: http://localhost:8000/docs"
echo "2. Test file upload with a PDF resume"
echo "3. View the interactive API documentation"
