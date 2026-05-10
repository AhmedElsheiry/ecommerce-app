FROM node:18 AS builder

WORKDIR /app

COPY package*.json .

RUN npm install



FROM node:18-alpine

RUN apk add --no-cache wget 

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules

COPY . .

EXPOSE 3000

CMD ["node", "src/index.js"]