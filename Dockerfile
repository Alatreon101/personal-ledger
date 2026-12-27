FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY frontend frontend
RUN npm run build && npm prune --omit=dev
COPY server server
USER node
CMD ["node", "server/app.js"]
