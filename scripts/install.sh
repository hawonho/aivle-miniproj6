#!/bin/bash
# ------------------------------------------------------------
# AfterInstall 단계에서 실행됩니다.
# 이 시점에 CodeDeploy는 새 JAR을 /opt/genielibrary/release/ 에 복사해 둔 상태입니다.
# ------------------------------------------------------------

# 명령이 하나라도 실패하면 즉시 멈춤 → 배포 실패로 표시됨
set -e

# ===== 0. 자주 쓰는 경로를 변수로 =====
APP_DIR="/opt/genielibrary"              # 앱 폴더 (사용자 데이터가 만든 곳)
RELEASE_DIR="/opt/genielibrary/release"  # CodeDeploy가 JAR을 넣은 곳 (appspec destination)
DATA_DIR="/var/lib/genielibrary"         # application-prod.yaml 이 쓰는 데이터 폴더
ENV_FILE="/opt/genielibrary/app.env"     # systemd가 읽는 환경 변수 파일


# ===== 1. 실행할 JAR 찾기 =====
echo "[1] release 폴더의 파일 목록"
ls -l "$RELEASE_DIR"

TARGET_JAR=""
for FILE in "$RELEASE_DIR"/*.jar; do
  # 이름이 -plain.jar 로 끝나면 실행 불가능한 JAR이므로 건너뜀
  if [[ "$FILE" == *-plain.jar ]]; then
    echo "    건너뜀: $FILE"
    continue
  fi
  TARGET_JAR="$FILE"
done

if [ -z "$TARGET_JAR" ]; then
  echo "    실행할 JAR을 찾지 못했습니다" >&2
  exit 1
fi
echo "    사용할 JAR: $TARGET_JAR"


# ===== 2. app.jar 로 복사 =====
echo "[2] $TARGET_JAR -> $APP_DIR/app.jar"
cp "$TARGET_JAR" "$APP_DIR/app.jar"
chown genie:genie "$APP_DIR/app.jar"   # 소유자를 genie 로
chmod 644 "$APP_DIR/app.jar"           # 소유자는 읽기/쓰기, 나머지는 읽기만


# ===== 3. 데이터 폴더 만들기 =====
# 추후 RDS, S3로 전환 이후 삭제
echo "[3] 데이터 폴더 준비"
mkdir -p "$DATA_DIR/data/profiles"     # H2 DB 파일, 프로필 이미지
mkdir -p "$DATA_DIR/uploads/covers"    # 표지 이미지
chown -R genie:genie "$DATA_DIR"       # 하위 폴더까지 전부 genie 소유로


# ===== 4. 환경 변수 파일(app.env) 만들기 =====
echo "[4] 환경 변수 파일 확인"
if [ -f "$ENV_FILE" ]; then
  echo "    이미 있으므로 그대로 둠"
else
  echo "    없으므로 새로 만듦"
  RANDOM_PASSWORD=$(openssl rand -hex 24)
  echo "DB_USERNAME=genie"               >  "$ENV_FILE"   # > : 새로 쓰기
  echo "DB_PASSWORD=$RANDOM_PASSWORD"    >> "$ENV_FILE"   # >> : 이어 쓰기
fi
chown root:root "$ENV_FILE"
chmod 600 "$ENV_FILE"                  # root 만 읽고 쓸 수 있게 (비밀번호가 들어 있으므로)


# ===== 5. JWT 실행 스크립트 설치 =====
echo "[5] JWT 실행 스크립트 설치"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

install -o root -g root -m 755 \
  "$SCRIPT_DIR/run-app.sh" \
  "$APP_DIR/run-app.sh"

# 스크립트 문법 검사
bash -n "$APP_DIR/run-app.sh"


# ===== 6. JWT systemd 설정 =====
echo "[6] JWT systemd 설정"

mkdir -p /etc/systemd/system/genielibrary.service.d

cat > /etc/systemd/system/genielibrary.service.d/jwt.conf <<'EOF'
[Unit]
Wants=network-online.target
After=network-online.target

[Service]
ExecStart=
ExecStart=/opt/genielibrary/run-app.sh
EOF

systemctl daemon-reload


echo "[완료] install.sh"