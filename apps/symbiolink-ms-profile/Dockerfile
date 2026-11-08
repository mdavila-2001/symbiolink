# syntax=docker/dockerfile:1
# symbiolink-ms-profile (Spring Boot 4 / Java 27). The runtime image holds a JRE and the application jar only:
# no Maven, no sources, no tests and no keys: ms-profile trusts the identity headers the gateway injects, so it never
# verifies a JWT itself. Every credential arrives through the environment at run time (see infra/docker/docker-compose.yml).

FROM eclipse-temurin:27-jdk-alpine AS build
WORKDIR /app
COPY .mvn ./.mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src ./src
# The integration tests need Docker (Testcontainers); they run in CI and locally, not inside the image build.
RUN ./mvnw -B -q -DskipTests package

FROM eclipse-temurin:27-jre-alpine AS runtime
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app -H -s /sbin/nologin app
WORKDIR /app
COPY --from=build --chown=app:app /app/target/symbiolink-ms-profile-*.jar /app/app.jar
USER app
EXPOSE 8082
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
