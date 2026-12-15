#!/usr/bin/env bash
#
# DeskcommCRM — a porta de entrada.
#
# Diferente do install.sh, este script roda no SEU computador (macOS, Linux ou
# WSL), antes de existir servidor. Ele responde a única pergunta que trava quem
# está começando — "o que eu preciso ter antes de instalar isso?" — e entrega o
# comando certo para o caso de cada um.
#
# Uso:
#   bash comecar.sh
#   curl -fsSL https://raw.githubusercontent.com/adplaymedia/deskcomm/main/hostgator-setup-kit/comecar.sh | bash
#
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/adplaymedia/deskcomm.git}"
# Link de afiliado Hostinger da edição AdPlay. Mesma URL e mesmo rótulo
# do README: uma promessa só, num lugar só — duas redações da mesma oferta viram
# duas ofertas.
VPS_URL="https://www.hostg.xyz/aff_c?offer_id=1461&aff_id=241766&url_id=7242&aff_sub=wavideo"
COMUNIDADE_URL="https://github.com/adplaymedia/deskcomm/issues"

# ── Aparência ───────────────────────────────────────────────────────────────
# Gêmeas das do install.sh (que por sua vez é standalone porque roda antes do
# clone). Este aqui roda antes AINDA — pode chegar pela rede sozinho, sem repo
# e sem o irmão ao lado. Se mexer numa, mexa na outra.
if   [ -n "${NO_COLOR:-}" ];    then COLOR=0
elif [ -n "${FORCE_COLOR:-}" ]; then COLOR=1
elif [ -t 1 ];                  then COLOR=1
else                                 COLOR=0
fi
paint() { local code="$1"; shift; if [ "$COLOR" = 1 ]; then printf '\033[%sm%s\033[0m\n' "$code" "$*"; else printf '%s\n' "$*"; fi; }
c_grn() { paint 32 "$*"; }
c_ylw() { paint 33 "$*"; }
c_dim() { paint 2  "$*"; }
die()   { paint 31 "✖ $*"; exit 1; }

LOGO_COLS=71
banner() {
  local cols linha ch
  cols="$(tput cols 2>/dev/null || echo 80)"
  case "$cols" in ''|*[!0-9]*) cols=80;; esac
  printf '\n'
  if [ "$COLOR" != 1 ] || [ "$cols" -lt $((LOGO_COLS + 2)) ]; then
    paint 1 "  DESKCOMM"
  else
    [ -t 1 ] && printf '\033[2J\033[H'
    while IFS= read -r linha; do
      linha="${linha//█/$'\033[32m'█$'\033[0m'}"
      for ch in ═ ╗ ║ ╝ ╚ ╔; do linha="${linha//$ch/$'\033[2m'$ch$'\033[0m'}"; done
      printf '  %s\n' "$linha"
    done <<'LOGO'
██████╗ ███████╗███████╗██╗  ██╗ ██████╗ ██████╗ ███╗   ███╗███╗   ███╗
██╔══██╗██╔════╝██╔════╝██║ ██╔╝██╔════╝██╔═══██╗████╗ ████║████╗ ████║
██║  ██║█████╗  ███████╗█████╔╝ ██║     ██║   ██║██╔████╔██║██╔████╔██║
██║  ██║██╔══╝  ╚════██║██╔═██╗ ██║     ██║   ██║██║╚██╔╝██║██║╚██╔╝██║
██████╔╝███████╗███████║██║  ██╗╚██████╗╚██████╔╝██║ ╚═╝ ██║██║ ╚═╝ ██║
╚═════╝ ╚══════╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═════╝ ╚═╝     ╚═╝╚═╝     ╚═╝
LOGO
  fi
  printf '\n'
  c_dim "  WhatsApp AI agents inside your CRM. App interface: Indonesian."
  c_dim "  Open source. Runs on your server. Your data stays yours."
}

# ── Entrada do teclado ──────────────────────────────────────────────────────
# Este script existe para ser chamado por `curl -fsSL … | bash`, e nesse modo o
# stdin do processo É O PIPE (o texto do próprio script), não o teclado: um
# `read` comum consumiria o código-fonte como se fosse resposta, ou veria EOF na
# primeira pergunta. Reatar em /dev/tty é o que faz o menu existir nesse
# caminho; sem terminal nenhum (CI, cron), não há o que perguntar.
TTY_IN=""
if [ -t 0 ]; then TTY_IN="/dev/stdin"
elif [ -r /dev/tty ] && { : < /dev/tty; } 2>/dev/null; then TTY_IN="/dev/tty"
fi

# Devolve != 0 quando a ENTRADA ACABOU, que é diferente de "respondeu vazio"
# (Enter, que vale o default). Confundir os dois prendia o script: alimentado
# por um pipe que termina antes das perguntas — `curl … | bash` de quem só
# responde a primeira —, o processo NÃO terminava (medido: teto de 20s estourado,
# com o menu parado na tela e nada indicando que só um Ctrl-C sai dali). Com a
# distinção, o mesmo caso encerra em 0 imprimindo os dois caminhos.
#
# O mecanismo exato ficou em aberto: o consumo de CPU na espera é ~0 (perfil de
# bloqueio), mas a leitura do código sugeriria reentrada no mesmo ramo. Os dois
# sinais discordam e não vale fechar a questão aqui — o comportamento que
# importa (não termina × termina) está medido nas duas versões.
perguntar() {  # perguntar <variável> <texto> [default]
  local var="$1" texto="$2" padrao="${3:-}" resposta=""
  if [ -z "$TTY_IN" ]; then printf -v "$var" '%s' "$padrao"; return 0; fi
  printf '%s' "$texto"
  if ! read -r resposta < "$TTY_IN"; then printf '\n'; return 1; fi
  printf -v "$var" '%s' "${resposta:-$padrao}"
}

# Abre uma URL no navegador — só onde existe navegador. Numa sessão SSH (o caso
# de quem já está dentro do servidor) não há: aí o link fica na tela e pronto,
# que é melhor do que um erro de comando não encontrado no meio da conversa.
tem_navegador() {
  if command -v open >/dev/null 2>&1 && [ "$(uname -s)" = "Darwin" ]; then return 0; fi
  if command -v xdg-open >/dev/null 2>&1 && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then return 0; fi
  return 1
}
abrir() {
  tem_navegador || return 0
  local sim=""
  # EOF aqui não é motivo para abrir nada: na dúvida, não age.
  perguntar sim "  Open this in your browser now? (Y/n) " "Y" || return 0
  case "$sim" in [Nn]*) return 0;; esac
  if [ "$(uname -s)" = "Darwin" ]; then open "$1" >/dev/null 2>&1 || true
  else xdg-open "$1" >/dev/null 2>&1 || true; fi
  c_grn "  Opened in your browser. Return here when you are ready."
}

# ── O que contratar ─────────────────────────────────────────────────────────
# Os números não são chute: saem de docs/runbooks/waha-hostgator.md, que é o
# ambiente onde o CRM é operado de verdade. Nomear o PLANO é o que mais importa
# aqui — "2 vCPU / 4 GB" ainda deixa a pessoa escolhendo entre seis caixinhas no
# site, e escolher errado é descobrir o problema semanas depois, com o WhatsApp
# caindo por falta de memória.
mostrar_requisitos() {
  cat <<REQ

  Run your CRM and WhatsApp around the clock. You need:

    • Hostinger KVM 2 or higher, with 2 vCPU and 8 GB RAM
      Minimum: 2 vCPU and 4 GB RAM. Extra memory helps build this edition.
    • Ubuntu 22.04 LTS or 24.04 LTS, without a preinstalled app
    • An available datacenter close to your customers

  Garry's Hostinger affiliate link. Purchases may earn Garry a commission:

       ${VPS_URL}

  English Hostinger installation guide:

       https://github.com/adplaymedia/deskcomm/blob/main/docs/deploy-hostinger/README.md

REQ
  c_dim "  The CRM is MIT licensed and can run on another suitable VPS."
  c_dim "  Use the AdPlay fork to keep the Indonesian interface."
  printf '\n'
}

comando_de_instalacao() {
  cat <<CMD

  On your VPS, run:

       git clone ${REPO_URL} deskcommcrm
       cd deskcommcrm
       DESKCOMM_BUILD_LOCAL=1 bash hostgator-setup-kit/install.sh

  The installer configures Docker, the database, HTTPS, and your owner account.
  This edition builds from AdPlay source to include Indonesian. For English
  guidance through the installation, follow START-HERE.md with Claude Code or Codex.

CMD
}

# ── Fluxo ───────────────────────────────────────────────────────────────────
banner

if [ -z "$TTY_IN" ]; then
  # Sem teclado (pipe puro, CI): não dá para conduzir ninguém. Entrega os dois
  # caminhos de uma vez, em vez de escolher um por conta própria.
  c_ylw "  No interactive terminal. Here are the requirements and installation commands."
  mostrar_requisitos
  comando_de_instalacao
  exit 0
fi

while :; do
  cat <<MENU

  Where will your CRM run?

    1) I do not have a VPS yet
    2) I have a VPS and am using my laptop
    3) I am already connected to the VPS

MENU
  # Enter cai no 1 de propósito: quem já tem servidor costuma chegar ao produto
  # pelo README com o SSH aberto e ir direto ao install.sh. Quem chega por AQUI
  # — um vídeo, a comunidade, um link solto — é, na maioria, quem ainda não tem.
  if ! perguntar escolha "  Choose 1, 2, or 3 (Enter = 1): " "1"; then
    c_ylw "  Input ended. Here are the requirements and installation commands."
    mostrar_requisitos
    comando_de_instalacao
    exit 0
  fi

  case "$escolha" in
    1)
      mostrar_requisitos
      abrir "$VPS_URL"
      c_dim "  When your VPS is ready, run this command again and"
      c_dim "  choose option 2 for the next step."
      ;;
    2)
      cat <<SSH

  Connect using the IP from hPanel and your root password.
  Hostinger uses the default SSH port, 22:

       ssh root@YOUR_VPS_IP

  For another provider, use its SSH port: ssh -p PORT root@YOUR_VPS_IP.
  Hostinger also provides a browser terminal in hPanel.

SSH
      comando_de_instalacao
      break
      ;;
    3)
      if [ -f "$(dirname "$0")/install.sh" ]; then
        # Confirmação explícita porque este é o único ramo que MUDA a máquina, e
        # o engano é fácil: quem clonou o repo no próprio notebook para ler o
        # código está a uma tecla de instalar a stack inteira nele. Mostrar o
        # hostname é o que faz a pessoa perceber onde ela está de verdade.
        printf '\n'
        c_ylw "  This installs the CRM on THIS machine: $(hostname 2>/dev/null || echo 'this computer')."
        c_ylw "  If this is your personal computer rather than the VPS, answer n."
        # EOF aqui cai no ramo de NÃO instalar: este é o único ponto do script
        # que muda a máquina, e "não consegui perguntar" nunca vira um sim.
        perguntar ok "  Continue? (y/N) " "N" || ok="N"
        case "$ok" in
          [SsYy]*)
            c_grn "  Installer found. Starting."
            printf '\n'
            exec env DESKCOMM_BUILD_LOCAL=1 bash "$(dirname "$0")/install.sh"
            ;;
        esac
        c_dim "  Nothing installed. Choose 1 or 2 for the other options."
        continue
      fi
      c_ylw "  You are on the VPS, but the project has not been downloaded yet."
      comando_de_instalacao
      break
      ;;
    *)
      c_ylw "  Unknown choice '${escolha}'. Enter 1, 2, or 3."
      ;;
  esac
done

cat <<FIM
  --- Need help? ---

  Report an installation issue in the AdPlay repository:

       ${COMUNIDADE_URL}

FIM
