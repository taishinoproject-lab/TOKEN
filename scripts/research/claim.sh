#!/bin/bash
# 同じ館・展覧会を、並列で調べている2つの班が別々のIDで登録しないための、早い者勝ちの帳面。
# 使い方:
#   scripts/research/claim.sh <班> venue "館名"
#   scripts/research/claim.sh <班> exhibition "館名／題名／開始日"
#   scripts/research/claim.sh list          … いまの一覧
#   scripts/research/claim.sh reset         … 調査を始める前に、帳面を空にする
# 先に登録した班があれば、その班を表示して終了コード 1。帳面は .git の中にあり、同じリポジトリの worktree で共有される（コミットされない）。
set -u
dir="$(git rev-parse --path-format=absolute --git-common-dir)/research" || exit 2
book="$dir/claims.tsv"
mkdir -p "$dir" && touch "$book"

case "${1:-}" in
  list) cat "$book"; exit 0 ;;
  reset) : > "$book"; echo "帳面を空にしました"; exit 0 ;;
esac
if [ $# -ne 3 ] || { [ "$2" != venue ] && [ "$2" != exhibition ]; }; then
  sed -n '2,8p' "$0"; exit 2
fi

# 表記の揺れ（空白・かぎかっこ）をそろえる。tr -d は1バイトずつ消して日本語を壊すので、1文字ずつ sed で消す
name=$(printf '%s' "$3" | sed -e 's/[[:blank:]]//g' -e 's/　//g' -e 's/「//g' -e 's/」//g' -e 's/『//g' -e 's/』//g')
key="$2:$name"

# 同時に書き込まないための鍵（mkdir は1つの班だけが成功する）
tries=0
until mkdir "$dir/lock" 2>/dev/null; do
  tries=$((tries + 1))
  [ "$tries" -gt 50 ] && { echo "鍵が外れません。ほかに動いている班がなければ $dir/lock を消してください"; exit 2; }
  sleep 0.2
done
trap 'rmdir "$dir/lock"' EXIT

owner=$(KEY="$key" awk -F '\t' '$1 == ENVIRON["KEY"] { print $2; exit }' "$book")
if [ -z "$owner" ]; then
  printf '%s\t%s\n' "$key" "$1" >> "$book"
  echo "OK: $1 が登録する"
elif [ "$owner" = "$1" ]; then
  echo "OK: すでに $1 の担当"
else
  echo "→ $owner の班が登録済み。自分では登録せず、足したい内容を報告に書く"
  exit 1
fi
