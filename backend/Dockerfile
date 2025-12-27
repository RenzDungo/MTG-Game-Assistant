# ---- Base image ----
FROM node:20-alpine

# ---- Set working directory ----
WORKDIR /app

# ---- Install dependencies first (better caching) ----
COPY package*.json ./
RUN npm install

# ---- Copy source code ----
COPY . .

# ---- Build TypeScript ----
RUN npm run build

# ---- Expose your server port ----
EXPOSE 5100

# ---- Run compiled JS ----
CMD ["node", "dist/server.js"]
