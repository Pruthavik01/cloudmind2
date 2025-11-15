# Build stage
FROM node:18-alpine AS builder
WORKDIR /app

# Copy root package files (for workspaces) and web workspace files
COPY package.json package-lock.json ./
COPY web ./web

# Install only the web workspace dependencies
RUN npm ci --workspace=web

# Build the web app
RUN npm run build --workspace=web

# Production stage
FROM nginx:alpine

# Copy custom nginx config (from web folder in root)
COPY web/nginx.conf /etc/nginx/conf.d/default.conf

# Copy built files from builder
COPY --from=builder /app/web/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s \
  CMD wget --quiet --tries=1 --spider http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
