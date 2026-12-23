#!/bin/bash
# ------------------------------------------------------------
# EKS 측정: 복구 시간, 확장 시간, 배포 중 실패한 요청 수
#
#   bash k8s/measure.sh            세 가지 모두 3회씩
#   bash k8s/measure.sh recovery   하나만 (recovery / scale / rollout)
#   ROUNDS=1 bash k8s/measure.sh   횟수 변경
#
# genie 네임스페이스의 backend 만 건드리고, 끝나면(중단해도) 원래 개수로 되돌림
# ------------------------------------------------------------
set -euo pipefail

NS=genie
APP=genie-backend
ROUNDS=${ROUNDS:-3}
SCALE_TO=${SCALE_TO:-4}
TIMEOUT=300                       # 한 단계를 기다리는 최대 시간(초)
MODE=${1:-all}
OUT=${OUT:-$HOME/eks-measure-$(date +%Y%m%d-%H%M%S).csv}
TMP=$(mktemp -d)

case "$MODE" in all|recovery|scale|rollout) ;; *) echo "사용법: $0 [all|recovery|scale|rollout]" >&2; exit 1 ;; esac

now()     { date +%s.%N; }
elapsed() { awk -v a="$1" -v b="$(now)" 'BEGIN { printf "%.1f", b - a }'; }
median()  { sort -n | awk '{ v[NR] = $1 } END { print (NR % 2) ? v[(NR+1)/2] : (v[NR/2] + v[NR/2+1]) / 2 }'; }

# 삭제 중이 아니면서 Ready 인 Pod 수
READY_TPL='{{range .items}}{{if not .metadata.deletionTimestamp}}{{range .status.conditions}}{{if and (eq .type "Ready") (eq .status "True")}}x{{end}}{{end}}{{end}}{{end}}'
ready_pods() { local x; x=$(kubectl get pods -n $NS -l app=$APP -o go-template="$READY_TPL"); echo "${#x}"; }
all_pods()   { kubectl get pods -n $NS -l app=$APP -o name | wc -l; }

wait_ready() {
  local start=$SECONDS
  until [ "$(ready_pods)" -eq "$1" ]; do
    [ $((SECONDS - start)) -lt $TIMEOUT ] || { echo "시간 초과: Ready Pod 가 $1개가 되지 않음" >&2; exit 1; }
    sleep 0.3
  done
}

# 개수를 맞추고, 이전 Pod 가 완전히 사라질 때까지 기다림
settle() {
  local start=$SECONDS
  kubectl scale deployment/$APP -n $NS --replicas="$1" >/dev/null
  wait_ready "$1"
  until [ "$(all_pods)" -eq "$1" ]; do
    [ $((SECONDS - start)) -lt $TIMEOUT ] || { echo "시간 초과: 이전 Pod 가 정리되지 않음" >&2; exit 1; }
    sleep 1
  done
  sleep 3
}

# 백그라운드에서 로드 밸런서로 0.2초 간격 요청. 결과는 "시작시각 상태코드"
PROBE_PID=""
probe_start() {
  : > "$TMP/probe"
  ( while :; do
      t=$(now)
      code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$URL/api/books" || true)
      echo "$t ${code:-000}" >> "$TMP/probe"
      sleep 0.2
    done ) &
  PROBE_PID=$!
}
probe_stop() { [ -z "$PROBE_PID" ] || { kill "$PROBE_PID" 2>/dev/null || true; wait "$PROBE_PID" 2>/dev/null || true; }; PROBE_PID=""; }
# 출력: 전체요청 실패요청 (첫 실패 ~ 그 뒤 첫 성공까지의 초, 여러 구간이면 합계)
probe_result() {
  awk '{ n++ } $2 != 200 { f++; if (!d) { s = $1; d = 1 } } $2 == 200 && d { t += $1 - s; d = 0 } { last = $1 }
       END { if (d) t += last - s; printf "%d %d %.1f\n", n, f, t }' "$TMP/probe"
}

record() { echo "$1,$2,$3,$4,$5,$6" >> "$OUT"; }

ORIG=$(kubectl get deployment/$APP -n $NS -o jsonpath='{.spec.replicas}')
HOST=$(kubectl get service/web -n $NS -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
URL=${URL:-http://$HOST}

cleanup() {
  probe_stop
  kubectl scale deployment/$APP -n $NS --replicas="$ORIG" >/dev/null && echo "backend 를 원래대로 ${ORIG}개로 되돌림"
  rm -rf "$TMP"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

echo "클러스터: $(kubectl config current-context)"
echo "주소: $URL"
code=$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$URL/api/books" || true)
[ "$code" = 200 ] || { echo "앱이 정상 응답하지 않아 측정을 멈춤 (상태 코드 $code)" >&2; exit 1; }
echo "test,round,seconds,requests,failed,downtime_seconds" > "$OUT"

recovery() {
  echo; echo "[복구] backend 1개를 지우고 새 Pod 가 준비될 때까지"
  for i in $(seq "$ROUNDS"); do
    settle 1
    probe_start; sleep 1
    t=$(now)
    kubectl delete "$(kubectl get pods -n $NS -l app=$APP -o name)" -n $NS --wait=false >/dev/null
    wait_ready 1
    s=$(elapsed "$t"); sleep 5; probe_stop
    read -r n f d < <(probe_result)
    echo "  $i회: ${s}초, 서비스 중단 ${d}초 (요청 ${n}개 중 ${f}개 실패)"
    record recovery "$i" "$s" "$n" "$f" "$d"
  done
}

scale() {
  echo; echo "[확장] backend 1개 -> ${SCALE_TO}개가 모두 준비될 때까지"
  for i in $(seq "$ROUNDS"); do
    settle 1
    t=$(now)
    kubectl scale deployment/$APP -n $NS --replicas="$SCALE_TO" >/dev/null
    wait_ready "$SCALE_TO"
    s=$(elapsed "$t")
    echo "  $i회: ${s}초"
    record scale "$i" "$s" "" "" ""
  done
}

rollout() {
  echo; echo "[배포] backend 2개를 새 Pod 로 교체하는 동안 실패한 요청"
  for i in $(seq "$ROUNDS"); do
    settle 2
    probe_start; sleep 1
    t=$(now)
    kubectl rollout restart deployment/$APP -n $NS >/dev/null
    kubectl rollout status deployment/$APP -n $NS --timeout=${TIMEOUT}s >/dev/null
    s=$(elapsed "$t"); sleep 5; probe_stop
    read -r n f d < <(probe_result)
    echo "  $i회: ${s}초, 요청 ${n}개 중 ${f}개 실패"
    record rollout "$i" "$s" "$n" "$f" "$d"
  done
}

if [ "$MODE" = all ]; then recovery; scale; rollout; else "$MODE"; fi

echo; echo "=== 중간값 ==="
for name in recovery scale rollout; do
  grep -q "^$name," "$OUT" || continue
  line="$name: $(grep "^$name," "$OUT" | cut -d, -f3 | median)초"
  [ $name = scale ] || line="$line, 실패 요청 $(grep "^$name," "$OUT" | cut -d, -f5 | median)개, 중단 $(grep "^$name," "$OUT" | cut -d, -f6 | median)초"
  echo "$line"
done
echo "결과 파일: $OUT"
