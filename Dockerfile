FROM node:22-alpine
WORKDIR /app
COPY . .
RUN mkdir -p /app/data && chown -R node:node /app
USER node
ENV PORT=3000 DB_PATH=/app/data/asha_records.db
EXPOSE 3000
HEALTHCHECK --interval=30s CMD node -e "fetch(\x27http://127.0.0.1:3000/api/health\x27).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]
