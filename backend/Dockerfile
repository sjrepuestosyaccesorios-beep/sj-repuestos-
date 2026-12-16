FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production TZ=America/Bogota
COPY package*.json ./
RUN npm ci --omit=dev
COPY db ./db
COPY src ./src
EXPOSE 4000
CMD ["node", "src/index.js"]
