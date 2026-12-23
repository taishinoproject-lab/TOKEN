"""並列に調べた複数のブランチの data/ の変更を、1つに合わせる。

使い方（統合用のブランチの、リポジトリの一番上で実行する）:
    python3 scripts/research/merge_data.py <基準> <ブランチ...>
    例: python3 scripts/research/merge_data.py main data/history-p1 data/history-p2

- 基準は、各ブランチを作ったときの共通の元（ふつうは main）。
- ID のある配列は ID ごと、項目ごとに合わせる（git merge は、配列の最後に足した行どうしで必ず衝突するため）。
- 同じ項目を違う値に変えていたら「衝突」と表示して、先に書いたブランチの値を残し、終了コード 1 で終わる。人が決めて直す。
- 終わったら npm run validate と npm run crawl:verify を必ず通す。data/ 以外の変更（crawl/snapshots など）は合わせない。
"""
import json
import subprocess
import sys

FILES = [
    "data/swords.json",
    "data/smiths.json",
    "data/exhibitions.json",
    "data/venues.json",
    "crawl/references/manifest.json",
]
MISSING = object()
conflicts = 0


def show(ref, path):
    r = subprocess.run(["git", "show", f"{ref}:{path}"], capture_output=True)
    if r.returncode != 0:
        sys.exit(f"{ref} に {path} がありません: {r.stderr.decode('utf-8', 'replace').strip()}")
    return json.loads(r.stdout.decode("utf-8"))


def conflict(path, cur, new):
    global conflicts
    conflicts += 1
    text = lambda v: "（なし）" if v is MISSING else json.dumps(v, ensure_ascii=False)[:200]
    print(f"衝突 {path}\n  残した値: {text(cur)}\n  捨てた値: {text(new)}")
    return cur


def has_ids(items):
    return all(isinstance(x, dict) and "id" in x for x in items)


def merge(base, cur, new, path):
    """base から new への変更を cur に足す。MISSING は「その項目がない」"""
    if new is base or new == base or new == cur:
        return cur
    if cur is base or cur == base:
        return new
    if isinstance(cur, dict) and isinstance(new, dict):
        b = base if isinstance(base, dict) else {}
        return merge_keys(b, cur, new, path + ".")
    if isinstance(cur, list) and isinstance(new, list):
        b = base if isinstance(base, list) else []
        if cur and new and has_ids(b) and has_ids(cur) and has_ids(new):
            by_id = lambda items: {x["id"]: x for x in items}
            return list(merge_keys(by_id(b), by_id(cur), by_id(new), path + "#").values())
        if new[: len(b)] == b and cur[: len(b)] == b:  # どちらも最後に足しただけ
            return cur + [x for x in new[len(b):] if x not in cur]
        if len(b) == len(cur) == len(new):
            return [merge(x, y, z, f"{path}[{i}]") for i, (x, y, z) in enumerate(zip(b, cur, new))]
    return conflict(path, cur, new)


def merge_keys(base, cur, new, path):
    out = {}
    # 並びは、いまの順を保ち、新しいものを最後に足す
    for k in [*cur, *(k for k in new if k not in cur)]:
        v = merge(base.get(k, MISSING), cur.get(k, MISSING), new.get(k, MISSING), path + k)
        if v is not MISSING:
            out[k] = v
    return out


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    base_ref, *branches = sys.argv[1:]
    for path in FILES:
        base = show(base_ref, path)
        cur = base
        for branch in branches:
            cur = merge(base, cur, show(branch, path), path)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(cur, ensure_ascii=False, indent=2) + "\n")
        size = f"{len(base)} → {len(cur)}件" if isinstance(cur, list) else ""
        print(path, size)
    print(f"衝突 {conflicts}件")
    sys.exit(1 if conflicts else 0)


if __name__ == "__main__":
    main()
