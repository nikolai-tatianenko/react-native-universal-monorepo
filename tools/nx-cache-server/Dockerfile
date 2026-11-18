FROM node:22-alpine
WORKDIR /app
COPY src ./src
ENV PORT=3333 NX_CACHE_STORAGE_DIR=/data
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
EXPOSE 3333
USER node
CMD ["node", "src/main.ts"]
