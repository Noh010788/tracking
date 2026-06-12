# KöKKOK Issue Tracker — Odoo 18
FROM node:20-alpine

# ໂຟນເດີໃນ container
WORKDIR /app

# ຕິດຕັ້ງ dependencies (cache layer)
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

# Copy source code
COPY server.js ./
COPY export-dashboard.js ./
COPY tab-management.js ./
COPY auth-session.js ./
COPY src ./src
COPY public ./public

# ສ້າງ uploads folder
RUN mkdir -p /app/uploads

ENV NODE_ENV=production
ENV PORT=3005
EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3005)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
