#!/usr/bin/env bash
# Levanta TODO el ambiente de Carta Digital en AWS con un solo comando:
# certificado, RDS Multi-AZ, balanceador, Auto Scaling en 2 zonas, secretos,
# la versión publicada y Jenkins. Si algo ya existe, lo reutiliza.
#
# Uso:
#   infra/levantar-todo.sh <ambiente> <tu-ip>/32 [commit]
#   ej: infra/levantar-todo.sh qa 201.246.198.123/32
#
# Opcional: CLOUDFLARE_API_TOKEN (permiso "Zone > DNS > Edit" sobre el dominio)
# para que el script cree el CNAME de validación de ACM y apunte el dominio al
# balanceador nuevo. Sin el token, el script muestra qué registro poner a mano.
#
# Códigos de salida: 2 parámetros · 3 falta validar el certificado en
# Cloudflare (agrega el CNAME mostrado y vuelve a ejecutar) · 4 el sitio no
# respondió con la versión esperada.
set -euo pipefail

AMB="${1:-}"; IP="${2:-}"; VERSION="${3:-88135a881e1669493660b45b43a369d470cc3d42}"
[[ "$AMB" =~ ^(dev|qa|prod)$ && "$IP" =~ ^[0-9.]+/32$ ]] || { echo "uso: $0 <dev|qa|prod> <tu-ip>/32 [commit]" >&2; exit 2; }
[[ "$VERSION" =~ ^[0-9a-f]{7,40}$ ]] || { echo "commit inválido: $VERSION" >&2; exit 2; }

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
export AWS_PAGER=""
cd "$(dirname "$0")/.."
DOMINIO="carta-${AMB}.cartadigitalserena.app"
ZONA="cartadigitalserena.app"
log() { echo "[levantar $(date +%H:%M:%S)] $*" >&2; }

# ---------------------------------------------------------------- Cloudflare
cf() { # metodo ruta [json]
  curl -sS -X "$1" "https://api.cloudflare.com/client/v4$2" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
    -H 'Content-Type: application/json' ${3:+--data "$3"}
}
cf_cname() { # nombre destino proxied
  local zid rid cuerpo
  zid=$(cf GET "/zones?name=$ZONA" | node -pe 'JSON.parse(require("fs").readFileSync(0)).result[0].id')
  rid=$(cf GET "/zones/$zid/dns_records?type=CNAME&name=$1" | node -pe 'const r=JSON.parse(require("fs").readFileSync(0)).result;r.length?r[0].id:""')
  cuerpo="{\"type\":\"CNAME\",\"name\":\"$1\",\"content\":\"$2\",\"proxied\":$3,\"ttl\":1}"
  if [ -n "$rid" ]; then cf PUT "/zones/$zid/dns_records/$rid" "$cuerpo" >/dev/null; else cf POST "/zones/$zid/dns_records" "$cuerpo" >/dev/null; fi
  log "Cloudflare: CNAME $1 -> $2 (proxy: $3)"
}

# ---------------------------------------------------------------- 1) certificado
CERT=$(aws acm list-certificates --certificate-statuses ISSUED PENDING_VALIDATION \
  --query "CertificateSummaryList[?DomainName=='$DOMINIO'].CertificateArn | [0]" --output text)
if [ "$CERT" = "None" ]; then
  CERT=$(aws acm request-certificate --domain-name "$DOMINIO" --validation-method DNS \
    --tags Key=Proyecto,Value=carta-digital --query CertificateArn --output text)
  log "certificado solicitado para $DOMINIO"; sleep 10
fi
ESTADO=$(aws acm describe-certificate --certificate-arn "$CERT" --query Certificate.Status --output text)
if [ "$ESTADO" != "ISSUED" ]; then
  read -r VN VV < <(aws acm describe-certificate --certificate-arn "$CERT" \
    --query 'Certificate.DomainValidationOptions[0].ResourceRecord.[Name,Value]' --output text)
  if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
    cf_cname "${VN%.}" "${VV%.}" false
    log "esperando la validación del certificado…"
    aws acm wait certificate-validated --certificate-arn "$CERT"
  else
    echo
    echo "FALTA un paso en Cloudflare (DNS > Add record), en modo DNS only (nube gris):"
    echo "  Tipo:    CNAME"
    echo "  Nombre:  ${VN%.}"
    echo "  Destino: ${VV%.}"
    echo "Agrégalo, espera 1-2 minutos y vuelve a ejecutar este mismo comando."
    exit 3
  fi
fi
log "certificado emitido"

# ---------------------------------------------------------------- 2) infraestructura
VERSION_INICIAL="$VERSION" bash infra/crear-infra.sh "$AMB" "$CERT"

# ---------------------------------------------------------------- 3) Jenkins
bash infra/crear-jenkins.sh "$IP"

# ---------------------------------------------------------------- 4) dominio -> balanceador
ALB_DNS=$(aws elbv2 describe-load-balancers --names "carta-$AMB" --query 'LoadBalancers[0].DNSName' --output text)
if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
  cf_cname "$DOMINIO" "$ALB_DNS" true
else
  log "en Cloudflare, el CNAME carta-$AMB debe apuntar a $ALB_DNS (proxy activado)"
fi

# ---------------------------------------------------------------- 5) verificación
TG=$(aws elbv2 describe-target-groups --names "carta-$AMB" --query 'TargetGroups[0].TargetGroupArn' --output text)
log "esperando que las 2 instancias estén sanas…"
for _ in $(seq 1 60); do
  SANAS=$(aws elbv2 describe-target-health --target-group-arn "$TG" --query "length(TargetHealthDescriptions[?TargetHealth.State=='healthy'])" --output text)
  [ "$SANAS" -ge 2 ] && break; sleep 15
done
CORTO="${VERSION:0:12}"
for _ in $(seq 1 20); do
  curl -fsS -m 10 "https://$DOMINIO/health" 2>/dev/null | grep -q "\"version\":\"$CORTO\"" && break; sleep 15
done
if curl -fsS -m 10 "https://$DOMINIO/health" | grep -q "\"version\":\"$CORTO\""; then
  JENKINS_IP=$(aws ec2 describe-instances --filters Name=tag:Name,Values=carta-jenkins Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
  echo
  echo "LISTO: https://$DOMINIO responde con la versión $CORTO ($SANAS instancias sanas)."
  echo "Jenkins: http://$JENKINS_IP:8080  (solo desde $IP)"
else
  log "el dominio todavía no responde con la versión $CORTO; revisa Cloudflare y vuelve a probar /health"
  exit 4
fi
