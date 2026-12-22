# 1단계: JAR 빌드
FROM public.ecr.aws/docker/library/eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
COPY src src
RUN chmod +x gradlew && ./gradlew --no-daemon bootJar

# 2단계: 실행용 이미지 (JRE 만 포함)
FROM public.ecr.aws/docker/library/eclipse-temurin:17-jre
WORKDIR /app
RUN useradd --uid 10001 --no-create-home genie && chown genie /app
COPY --from=build /src/build/libs/*.jar app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70", "-jar", "app.jar"]
