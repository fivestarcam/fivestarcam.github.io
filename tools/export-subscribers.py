#!/usr/bin/env python3
"""Export the MeterForge "Get notified" list to a CSV (python3 standard library only).

Token: environment variable CLOUDFLARE_API_TOKEN, or the macOS Keychain item
`security add-generic-password -s meterforge-cloudflare -a "$USER" -w`.
Account: CLOUDFLARE_ACCOUNT_ID, or --account (default is the MeterForge account).

    python3 tools/export-subscribers.py [--out DIR_OR_FILE] [--all]

The repo is public, so the CSV is refused inside the repo unless --out is given.
"""
import argparse, csv, datetime, json, os, subprocess, sys, urllib.request, urllib.error

ACCOUNT_ID = "4b9a94ab1d548427d3302001f4930049"
DB_NAME = "meterforge-subscribers"
API = "https://api.cloudflare.com/client/v4"
QUERY = ("SELECT email, created_at, source FROM subscribers "
         "WHERE unsubscribed_at IS NULL ORDER BY created_at")
QUERY_ALL = "SELECT email, created_at, source, unsubscribed_at FROM subscribers ORDER BY created_at"


def get_token():
    tok = os.environ.get("CLOUDFLARE_API_TOKEN")
    if tok:
        return tok.strip()
    try:
        out = subprocess.run(["security", "find-generic-password", "-s", "meterforge-cloudflare", "-w"],
                             capture_output=True, text=True, check=True)
        return out.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        sys.exit("No token. Set CLOUDFLARE_API_TOKEN or store it in the Keychain:\n"
                 '  security add-generic-password -s meterforge-cloudflare -a "$USER" -w')


def call(token, method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Cloudflare API error {e.code} on {path}. Check the token has D1 permission.")
    except urllib.error.URLError as e:
        sys.exit(f"Network error: {e.reason}")


def find_db_id(token, account):
    res = call(token, "GET", f"/accounts/{account}/d1/database?name={DB_NAME}")
    for d in res.get("result") or []:
        if d.get("name") == DB_NAME:
            return d["uuid"]
    sys.exit(f"Database {DB_NAME} not found in this account.")


def parse_rows(response):
    """Rows from a D1 /query response: result[0].results is a list of dicts."""
    if not response.get("success", False):
        sys.exit("Query failed: " + "; ".join(e.get("message", "?") for e in response.get("errors", [])))
    return (response.get("result") or [{}])[0].get("results") or []


def safe_cell(v):
    """Stop spreadsheet formulas: a cell starting with = + - @ or a tab/CR gets a leading apostrophe."""
    v = "" if v is None else str(v)
    return "'" + v if v[:1] in ("=", "+", "-", "@", "\t", "\r") else v


def write_csv(rows, path, cols):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for r in rows:
            w.writerow([safe_cell(r.get(c)) for c in cols])


def inside_repo(path):
    repo = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    p = os.path.realpath(path)
    return p == repo or p.startswith(repo + os.sep)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", help="output directory or .csv file (required if you are inside the repo)")
    ap.add_argument("--all", action="store_true", help="include unsubscribed people (adds an unsubscribed_at column)")
    ap.add_argument("--account", default=os.environ.get("CLOUDFLARE_ACCOUNT_ID", ACCOUNT_ID))
    a = ap.parse_args()

    name = f"subscribers-{datetime.date.today().isoformat()}.csv"
    if a.out:
        out = os.path.join(a.out, name) if (os.path.isdir(a.out) or not a.out.endswith(".csv")) else a.out
    else:
        out = os.path.join(os.getcwd(), name)
    if not a.out and inside_repo(out):
        sys.exit("Refusing to write inside the (public) repo. Pass --out ~/Documents (or another folder outside it).")

    token = get_token()
    db = find_db_id(token, a.account)
    res = call(token, "POST", f"/accounts/{a.account}/d1/database/{db}/query",
               {"sql": QUERY_ALL if a.all else QUERY})
    rows = parse_rows(res)
    cols = ["email", "created_at", "source"] + (["unsubscribed_at"] if a.all else [])
    write_csv(rows, out, cols)
    print(f"Wrote {len(rows)} subscribers to {out}")


if __name__ == "__main__":
    main()
