# KöKKOK Issue Tracker — Odoo 18
FROM node:20-alpine

# ໂຟນເດີໃນ container
WORKDIR /app

# ຕິດຕັ້ງ dependencies (cache layer)
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

# Copy source code
COPY server.js ./
COPY public ./public

# ສ້າງ uploads folder
RUN mkdir -p /app/uploads

ENV NODE_ENV=production
ENV PORT=3005
EXPOSE 3005

CMD ["node", "server.js"]
