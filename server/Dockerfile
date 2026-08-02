# Use official Node.js 20 LTS Alpine image
FROM node:20-alpine

WORKDIR /app

# Native build tools (bcrypt) + wget for healthcheck
RUN apk add --no-cache python3 make g++ wget

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application code
COPY . .

# Entrypoint: wait for MongoDB, optional seed, then start
RUN chmod +x docker-entrypoint.sh

EXPOSE 4000

ENV NODE_ENV=production

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
