
#!/bin/bash
set -euo pipefail

echo "Loading JWT secret from AWS Secrets Manager..."

JWT_SECRET=$(aws secretsmanager get-secret-value \
  --secret-id genie/prod/jwt \
  --region ap-northeast-2 \
  --query SecretString \
  --output text | jq -er '.JWT_SECRET | strings | select(length > 0)')

KEY_LENGTH=$(printf '%s' "$JWT_SECRET" | base64 -d | wc -c)

if [ "$KEY_LENGTH" -ne 32 ]; then
    echo "ERROR: Invalid JWT secret length."
    exit 1
fi

export JWT_SECRET

echo "JWT secret loaded successfully."
echo "Starting Genie Library backend..."

exec /usr/bin/java -jar /opt/genielibrary/app.jar \
  --spring.profiles.active=prod
