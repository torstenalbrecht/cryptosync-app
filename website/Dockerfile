# syntax=docker/dockerfile:1
# CryptoSync website. Build from the repository root:
#   docker build -f website/Dockerfile -t cryptosync-website .

FROM python:3.12-alpine AS build
WORKDIR /src
COPY website website
COPY res/branding/icon.svg res/branding/icon.svg
COPY res/android/res/android/mipmap-xxxhdpi/ic_launcher.png res/android/res/android/mipmap-xxxhdpi/ic_launcher.png
RUN python3 website/build.py

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY website/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/website/public /usr/share/nginx/html
# The base image already runs as this user (nginx); stated here so that it stays that way
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
