FROM node:22-alpine
WORKDIR /app
COPY schema ./schema
COPY shared ./shared
COPY services ./services
COPY gateway ./gateway
COPY frontend/src/styles.css ./frontend/src/styles.css
COPY startAll.ts ./startAll.ts
EXPOSE 4000 4001 4002 4003
CMD ["node", "--no-warnings", "--experimental-strip-types", "startAll.ts"]
