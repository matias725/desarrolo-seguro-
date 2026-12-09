#!/usr/bin/env bash
# Elimina la infraestructura de un ambiente de Carta Digital en AWS, para volver
# a crearla desde cero con infra/levantar-todo.sh.
#
# Uso:
#   infra/eliminar-infra.sh <ambiente> --confirmar [--con-jenkins] [--con-secretos]
#
#   --confirmar     obligatorio: sin él solo muestra lo que se borraría.
#   --con-jenkins   también termina el servidor Jenkins (se pierden sus ejecuciones).
#   --con-secretos  también borra los secretos de SSM (/carta/<ambiente>/*).
#
# Solo toca recursos con los nombres que crean los scripts del repo
# (carta-<ambiente>, carta-<ambiente>-alb/-app/-db y carta-jenkins). No toca
# ningún otro recurso de la cuenta.
#
# Se CONSERVAN siempre: el certificado de ACM (su validación en Cloudflare sigue
# sirviendo) y, salvo --con-secretos, las contraseñas en SSM (así la base nueva
# usa las mismas).
#
# Orden: Auto Scaling -> plantilla -> balanceador -> target group -> RDS ->
# grupo de subredes -> grupos de seguridad -> (Jenkins) -> (secretos).
set -euo pipefail

AMB="${1:-}"
shift || true
CONFIRMAR=0; JENKINS=0; SECRETOS=0
for a in "$@"; do
  case "$a" in
    --confirmar) CONFIRMAR=1 ;;
    --con-jenkins) JENKINS=1 ;;
    --con-secretos) SECRETOS=1 ;;
    *) echo "opción desconocida: $a" >&2; exit 2 ;;
  esac
done
[[ "$AMB" =~ ^(dev|qa|prod)$ ]] || { echo "uso: $0 <dev|qa|prod> --confirmar [--con-jenkins] [--con-secretos]" >&2; exit 2; }

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
export AWS_PAGER=""
P="carta-${AMB}"
log() { echo "[eliminar $(date +%H:%M:%S)] $*" >&2; }
existe() { [ -n "$1" ] && [ "$1" != "None" ]; }

VPC=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
ASG=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names "$P" --query 'AutoScalingGroups[0].AutoScalingGroupName' --output text)
LT=$(aws ec2 describe-launch-templates --filters Name=launch-template-name,Values="$P" --query 'LaunchTemplates[0].LaunchTemplateId' --output text)
ALB=$(aws elbv2 describe-load-balancers --names "$P" --query 'LoadBalancers[0].LoadBalancerArn' --output text 2>/dev/null || echo None)
TG=$(aws elbv2 describe-target-groups --names "$P" --query 'TargetGroups[0].TargetGroupArn' --output text 2>/dev/null || echo None)
RDS=$(aws rds describe-db-instances --db-instance-identifier "$P-db" --query 'DBInstances[0].DBInstanceIdentifier' --output text 2>/dev/null || echo None)
SUBNETS_DB=$(aws rds describe-db-subnet-groups --db-subnet-group-name "$P-db" --query 'DBSubnetGroups[0].DBSubnetGroupName' --output text 2>/dev/null || echo None)
sg_id() { aws ec2 describe-security-groups --filters Name=vpc-id,Values="$VPC" Name=group-name,Values="$1" --query 'SecurityGroups[0].GroupId' --output text; }
SG_DB=$(sg_id "$P-db"); SG_APP=$(sg_id "$P-app"); SG_ALB=$(sg_id "$P-alb")
JK=$(aws ec2 describe-instances --filters Name=tag:Name,Values=carta-jenkins Name=instance-state-name,Values=pending,running,stopping,stopped --query 'Reservations[].Instances[].InstanceId' --output text)
SG_JK=$(sg_id carta-jenkins)

echo "Recursos del ambiente '$AMB' que se eliminarían:"
for par in "Auto Scaling:$ASG" "Plantilla de lanzamiento:$LT" "Balanceador:${ALB##*/}" "Target group:${TG##*/}" \
           "RDS (Multi-AZ):$RDS" "Grupo de subredes RDS:$SUBNETS_DB" "SG $P-db:$SG_DB" "SG $P-app:$SG_APP" "SG $P-alb:$SG_ALB"; do
  n="${par%%:*}"; v="${par#*:}"; existe "$v" && echo "  - $n: $v" || echo "  - $n: (no existe)"
done
[ "$JENKINS" = 1 ] && echo "  - Jenkins: ${JK:-(no existe)} y SG carta-jenkins: $SG_JK"
[ "$SECRETOS" = 1 ] && echo "  - Secretos SSM /carta/$AMB/*"
echo "Se conservan: certificado de ACM$( [ "$SECRETOS" = 0 ] && echo ', secretos de SSM')$( [ "$JENKINS" = 0 ] && echo ', Jenkins')."
if [ "$CONFIRMAR" != 1 ]; then
  echo; echo "Nada se borró. Para borrar de verdad agrega --confirmar."; exit 0
fi

# 1) Auto Scaling (termina las instancias de la app)
if existe "$ASG"; then
  log "eliminando Auto Scaling $P y sus instancias…"
  aws autoscaling delete-auto-scaling-group --auto-scaling-group-name "$P" --force-delete
  while [ "$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names "$P" --query 'length(AutoScalingGroups)' --output text)" != "0" ]; do sleep 10; done
  log "Auto Scaling eliminado"
fi
# 2) Plantilla
existe "$LT" && aws ec2 delete-launch-template --launch-template-id "$LT" >/dev/null && log "plantilla $P eliminada"
# 3) Balanceador (borra también sus oyentes)
if existe "$ALB"; then
  aws elbv2 delete-load-balancer --load-balancer-arn "$ALB"
  aws elbv2 wait load-balancers-deleted --load-balancer-arns "$ALB"
  log "balanceador $P eliminado"
fi
# 4) Target group
if existe "$TG"; then
  for _ in $(seq 1 12); do aws elbv2 delete-target-group --target-group-arn "$TG" 2>/dev/null && break; sleep 10; done
  log "target group $P eliminado"
fi
# 5) RDS
if existe "$RDS"; then
  log "eliminando RDS $P-db (tarda ~10 minutos)…"
  aws rds delete-db-instance --db-instance-identifier "$P-db" --skip-final-snapshot --delete-automated-backups >/dev/null
  aws rds wait db-instance-deleted --db-instance-identifier "$P-db"
  log "RDS eliminada"
fi
# 6) Grupo de subredes de la RDS
existe "$SUBNETS_DB" && aws rds delete-db-subnet-group --db-subnet-group-name "$P-db" && log "grupo de subredes $P-db eliminado"
# 7) Jenkins (antes de los SG: no depende de ellos, pero así el tiempo de espera se solapa)
if [ "$JENKINS" = 1 ] && [ -n "$JK" ]; then
  aws ec2 terminate-instances --instance-ids $JK >/dev/null
  aws ec2 wait instance-terminated --instance-ids $JK
  log "Jenkins terminado"
fi
# 8) Grupos de seguridad (las interfaces de red del ALB/RDS pueden tardar en liberarse)
borrar_sg() {
  existe "$1" || return 0
  for _ in $(seq 1 30); do
    aws ec2 delete-security-group --group-id "$1" 2>/dev/null && { log "grupo de seguridad $2 eliminado"; return 0; }
    sleep 10
  done
  log "AVISO: no se pudo borrar $2 ($1); reintenta en unos minutos"; return 1
}
borrar_sg "$SG_DB" "$P-db" || true; borrar_sg "$SG_APP" "$P-app" || true; borrar_sg "$SG_ALB" "$P-alb" || true
[ "$JENKINS" = 1 ] && { borrar_sg "$SG_JK" carta-jenkins || true; }
# 9) Secretos
if [ "$SECRETOS" = 1 ]; then
  NOMBRES=$(aws ssm get-parameters-by-path --path "/carta/$AMB" --query 'Parameters[].Name' --output text)
  [ -n "$NOMBRES" ] && aws ssm delete-parameters --names $NOMBRES >/dev/null && log "secretos /carta/$AMB/* eliminados"
fi
log "listo: ambiente $AMB eliminado. Para recrearlo: infra/levantar-todo.sh $AMB <tu-ip>/32"
