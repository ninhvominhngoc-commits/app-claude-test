#!/bin/bash
# Thử bố cục câu trả lời trên nhân WebKit: dựng trang tĩnh, bật máy chủ tệp + màn hình ảo + WebKitWebDriver, chạy wk.py, rồi tắt đúng những tiến trình vừa bật.
#   bash run.sh [các phần A,B,C,D,E]        (mặc định: chạy hết; xem đầu wk.py)
# Biến môi trường: ST_DIR (bộ hình dán), QA_LIB (thư mục node_modules nếu không nằm cạnh qa.cjs), HTML_FILE (bản dựng khác),
#   WK_ROOT (nơi để trang tĩnh và ảnh chụp, mặc định trong thư mục tạm), WK_BUILD="tên=tệp.html …" + WK_PAGES="tên:ok,tên:bad" (phần E),
#   WEB_PORT, DRV_PORT, WK_DISPLAY, WK_TIMEOUT (giây).
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=${WK_ROOT:-${TMPDIR:-/tmp}/sorbonne-wk}
export WK_SITE=$ROOT/site WK_OUT=$ROOT/out WEB_PORT=${WEB_PORT:-8765} DRV_PORT=${DRV_PORT:-4444}
mkdir -p "$WK_OUT"
command -v WebKitWebDriver > /dev/null || { echo "thiếu WebKitWebDriver: apt-get install -y --no-install-recommends webkit2gtk-driver libwebkit2gtk-4.1-0 xvfb"; exit 2; }
# shellcheck disable=SC2086
python3 "$HERE/build_site.py" $WK_BUILD || exit 2

python3 -m http.server "$WEB_PORT" --bind 127.0.0.1 --directory "$WK_SITE" > "$WK_OUT/http.log" 2>&1 &
HPID=$!
Xvfb ":${WK_DISPLAY:-97}" -screen 0 1400x1100x24 -nolisten tcp > "$WK_OUT/xvfb.log" 2>&1 &
XPID=$!
# hộp cát của WebKit cần bubblewrap, thường không chạy được trong container; trang thử là tệp của chính kho mã này nên tắt hộp cát ở đây là chấp nhận được
DISPLAY=":${WK_DISPLAY:-97}" WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 LIBGL_ALWAYS_SOFTWARE=1 NO_AT_BRIDGE=1 no_proxy=127.0.0.1,localhost NO_PROXY=127.0.0.1,localhost \
  WebKitWebDriver --port="$DRV_PORT" > "$WK_OUT/driver.log" 2>&1 &
DPID=$!
trap 'kill $DPID $XPID $HPID 2>/dev/null' EXIT

timeout "${WK_TIMEOUT:-900}" python3 "$HERE/wk.py" "$1" 2>&1 | tee "$WK_OUT/run.log"
CODE=${PIPESTATUS[0]}
echo "ảnh chụp và nhật ký: $WK_OUT"
exit "$CODE"
