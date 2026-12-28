# Upstream's Dockerfile (ImmichFrame/Dockerfile) with the build context at the package
# root, so that patches/ can be applied to the source before it is compiled.

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS base-api

COPY ImmichFrame /source
COPY patches /patches
WORKDIR /source
# git apply fails when a patch no longer applies cleanly, which stops the build.
RUN for patch in /patches/*.patch; do git apply "$patch" || exit 1; done
WORKDIR /source/ImmichFrame.WebApi

ARG TARGETARCH
ARG VERSION
ENV APP_VERSION=$VERSION

RUN dotnet restore

FROM base-api AS publish-api

ARG TARGETARCH
ARG VERSION
ENV APP_VERSION=$VERSION

RUN dotnet publish --runtime linux-${TARGETARCH} --self-contained false -p:AssemblyVersion=$VERSION -o /app

FROM node:22-bookworm-slim AS build-node

USER node
WORKDIR /app
COPY --chown=node:node ImmichFrame/immichFrame.Web/package*.json ./
RUN npm ci
COPY --chown=node:node ImmichFrame/immichFrame.Web ./
RUN npm run build && npm prune --omit=dev

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS final

WORKDIR /app

ARG VERSION
ENV APP_VERSION=$VERSION

COPY --from=publish-api /app ./
COPY --from=build-node /app/build ./wwwroot

ARG APP_UID=1000
RUN mkdir -p /app/Config && chown -R $APP_UID:0 /app/Config && chmod -R g+w /app/Config

USER $APP_UID

ENTRYPOINT ["dotnet", "ImmichFrame.WebApi.dll"]
