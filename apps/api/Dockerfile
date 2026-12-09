# Versión y digest fijos para builds reproducibles; Dependabot propone las actualizaciones menores.
FROM mcr.microsoft.com/dotnet/sdk:10.0.405@sha256:aff8e56307cc2389d1b07d60a2d9512402361d445be6e24630e1edf89ae50bcd AS build
WORKDIR /src
COPY apps/api/ ./
RUN dotnet restore OpenIRP.slnx
RUN dotnet publish OpenIRP.Api -c Release --no-restore -o /out /p:UseAppHost=false

FROM build AS development
ENTRYPOINT ["dotnet","watch","--project","OpenIRP.Api","run","--no-launch-profile"]

FROM build AS migrator
RUN dotnet tool install --tool-path /tools dotnet-ef --version 10.0.5
ENV PATH="/tools:${PATH}"
COPY infra/app/migrate.sh /migrate.sh
ENTRYPOINT ["sh","/migrate.sh"]

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16@sha256:e4f02c02f087efd118ac2d279306df7ef2c686945dd9e42e53a5666564830cd7 AS runtime
WORKDIR /app
COPY --from=build /out ./
RUN mkdir -p /var/openirp/evidence/objects /var/openirp/evidence/staging /var/openirp/keys && chown -R $APP_UID:$APP_UID /var/openirp && chmod -R 700 /var/openirp
USER $APP_UID
ENTRYPOINT ["dotnet","OpenIRP.Api.dll"]
