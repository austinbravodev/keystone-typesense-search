FROM node:18-slim AS base

# might need:
# RUN apt-get update -y && apt-get install -y openssl curl
RUN apt-get update -y && apt-get install -y openssl

USER node

WORKDIR /app

COPY --chown=node:node . .

ENV NODE_ENV production

RUN npm ci

CMD npm run indexLatest