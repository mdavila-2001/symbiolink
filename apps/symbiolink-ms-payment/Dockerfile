# syntax=docker/dockerfile:1
# symbiolink-ms-payment (Spring Boot 4 / Java 27 with Gradle)
FROM eclipse-temurin:27-jdk-alpine AS build
WORKDIR /app
COPY gradle ./gradle
COPY gradlew build.gradle settings.gradle ./
RUN chmod +x gradlew && ./gradlew -q --no-daemon dependencies
COPY src ./src
RUN ./gradlew -q --no-daemon -x test bootJar

FROM eclipse-temurin:27-jre-alpine AS runtime
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app -H -s /sbin/nologin app
WORKDIR /app
COPY --from=build --chown=app:app /app/build/libs/symbiolink-ms-payment-*.jar /app/app.jar
USER app
EXPOSE 8083
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

