FROM node:18-alpine
WORKDIR /app

# Copy root package files and server workspace
COPY package.json package-lock.json ./
COPY server ./server

# Install only the server workspace (production deps)
RUN npm ci --workspace=server --omit=dev

WORKDIR /app/server

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s \
  CMD wget --quiet --tries=1 --spider http://localhost:4000/health || exit 1

CMD ["node", "src/index.js"]
