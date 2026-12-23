#!/bin/bash
set -euo pipefail

SERVICE_NAME="genielibrary"
HEALTH_URL="http://localhost:8080/books"
MAX_RETRIES=30
WAIT_SECONDS=5

echo "[ValidateService] 서비스 검증 시작"

for ((i=1; i<=MAX_RETRIES; i++)); do

    echo "[$i/$MAX_RETRIES] 서비스 상태 확인 중..."

    if systemctl is-active --quiet "$SERVICE_NAME"; then

        HTTP_CODE=$(curl -s \
            --connect-timeout 2 \
            --max-time 3 \
            -o /dev/null \
            -w "%{http_code}" \
            "$HEALTH_URL") || HTTP_CODE="000"

        if [ "$HTTP_CODE" = "200" ]; then
            echo "[성공] Spring Boot 정상 작동"
            echo "[성공] HTTP 200 응답 확인"
            exit 0
        fi

        echo "HTTP 응답 코드: $HTTP_CODE"

    else
        echo "Spring Boot 서비스 시작 대기 중..."
    fi

    sleep "$WAIT_SECONDS"
done

echo "[실패] 서비스 검증 실패" >&2

systemctl status "$SERVICE_NAME" --no-pager || true

exit 1