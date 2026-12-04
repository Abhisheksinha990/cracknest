# One container for the whole app: builds the React site, then runs the
# Express API, which also serves the built site. Used by Render.

# 1) Build the website
FROM node:22-alpine AS site
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
# The site talks to the API on the same address
ENV VITE_API_URL=/api
RUN npm run build

# 2) Run the API and serve the site
FROM node:22-alpine
WORKDIR /app/backend
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=site /app/frontend/dist /app/frontend/dist
EXPOSE 5000
CMD ["node", "server.js"]
