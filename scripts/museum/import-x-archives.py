#!/usr/bin/env python3
"""Import member X archive ZIPs into the local private archive_research schema.

The script is dry-run by default. It never connects to a remote database and
does not publish or approve imported material. Set PGPASSWORD to the local
Supabase database password, then pass --apply to write to localhost:54322.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import zipfile
from zoneinfo import ZoneInfo


DEFAULT_ARCHIVE_DIR = pathlib.Path.home() / "wasuta-archive" / "x-zips"
LOCAL_DATABASE_URL = "postgresql://postgres@127.0.0.1:54322/postgres"
JAPAN_TZ = ZoneInfo("Asia/Tokyo")
EXPECTED_ACCOUNTS = {
    "tws_nanase": "x-tws_nanase",
    "tws_miri": "x-tws_miri",
    "tws_ririka": "x-tws_ririka",
    "tws_ruka": "x-tws_ruka",
    "tws_hazuki": "x-tws_hazuki",
}
VOLATILE_POST_FIELDS = {
    "_full_text_from_note_tweet",
    "_collected_at",
    "_method",
    "_query",
    "_account_user_id",
    "_type",
    "public_metrics",
    "edit_controls",
}


def parse_timestamp(value: object, *, label: str) -> dt.datetime:
    if not isinstance(value, str) or not value:
        raise ValueError(f"missing timestamp: {label}")
    normalized = value.replace("Z", "+00:00")
    try:
        parsed = dt.datetime.fromisoformat(normalized)
    except ValueError as exc:
        raise ValueError(f"invalid timestamp in {label}") from exc
    if parsed.tzinfo is None:
        raise ValueError(f"timestamp has no timezone: {label}")
    return parsed.astimezone(dt.timezone.utc)


def json_compact(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def sha256_hex(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def query_local_accounts() -> dict[str, dict[str, str]]:
    sql = """
      select a.account_key, a.owner_label, a.official_status,
             coalesce(a.member_id::text, ''),
             coalesce(max(i.identifier) filter (where i.identifier_kind = 'handle'), '')
      from archive_research.accounts a
      left join archive_research.account_identifiers i using (account_key)
      where a.platform = 'X'
      group by a.account_key, a.owner_label, a.official_status, a.member_id
      order by a.account_key
    """
    result = subprocess.run(
        ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-At", "-F", "\t", LOCAL_DATABASE_URL, "-c", sql],
        check=True,
        capture_output=True,
        text=True,
    )
    accounts: dict[str, dict[str, str]] = {}
    for row in result.stdout.splitlines():
        fields = row.split("\t")
        if len(fields) != 5:
            raise RuntimeError("local account query returned an unexpected row")
        account_key, owner, official_status, member_id, handle = fields
        accounts[account_key] = {
            "owner": owner,
            "official_status": official_status,
            "member_id": member_id,
            "handle": handle,
        }
    return accounts


def sql_payload(archive_dir: pathlib.Path) -> tuple[pathlib.Path, list[dict[str, object]]]:
    archives = sorted(archive_dir.glob("*.zip"))
    if len(archives) != len(EXPECTED_ACCOUNTS):
        raise ValueError(f"expected {len(EXPECTED_ACCOUNTS)} ZIPs; found {len(archives)}")

    account_rows = query_local_accounts()
    expected_keys = set(EXPECTED_ACCOUNTS.values())
    if not expected_keys.issubset(account_rows):
        raise ValueError("one or more X accounts are missing from local archive_research.accounts")

    temp = tempfile.NamedTemporaryFile(prefix="wasuta-x-import-", suffix=".sql", dir="/private/tmp", delete=False)
    temp_path = pathlib.Path(temp.name)
    os.chmod(temp_path, 0o600)
    summaries: list[dict[str, object]] = []
    all_ids: dict[str, str] = {}
    account_user_ids: dict[str, str] = {}

    try:
        with io.TextIOWrapper(temp, encoding="utf-8", newline="") as output:
            output.write("BEGIN;\n")
            output.write("SET LOCAL synchronous_commit = off;\n")
            output.write(
                """CREATE TEMP TABLE x_archive_import_stage (
                  account_key text not null,
                  archive_handle text not null,
                  archive_name text not null,
                  archive_sha256 text not null,
                  post_id text not null,
                  published_at timestamptz not null,
                  published_on date not null,
                  observed_at timestamptz not null,
                  content_hash text not null,
                  content_status text not null,
                  payload jsonb not null
                ) ON COMMIT DROP;
"""
            )
            output.write(
                "\\copy x_archive_import_stage (account_key, archive_handle, archive_name, archive_sha256, post_id, published_at, published_on, observed_at, content_hash, content_status, payload) FROM STDIN WITH (FORMAT csv)\n"
            )
            writer = csv.writer(output, lineterminator="\n")

            for archive in archives:
                handle = archive.stem.removeprefix("tws_")
                archive_folder = archive.stem
                account_key = EXPECTED_ACCOUNTS.get(archive_folder)
                if account_key is None:
                    raise ValueError(f"unexpected archive name: {archive.name}")
                account = account_rows[account_key]
                if account["handle"] != archive_folder:
                    raise ValueError(f"archive handle does not match local account ledger: {archive.name}")
                if account["official_status"] != "supported":
                    raise ValueError(f"account is not supported by the local account ledger: {archive.name}")

                archive_hash = hashlib.sha256()
                with archive.open("rb") as archive_stream:
                    for chunk in iter(lambda: archive_stream.read(1024 * 1024), b""):
                        archive_hash.update(chunk)
                archive_digest = archive_hash.hexdigest()
                file_rows = 0
                min_post: dt.datetime | None = None
                max_post: dt.datetime | None = None
                ids: set[str] = set()
                author_ids: set[str] = set()
                collected_ids: set[str] = set()
                monthly_counts: dict[str, int] = {}
                invalid_lines: list[tuple[str, int]] = []

                with zipfile.ZipFile(archive) as zipped:
                    bad_member = zipped.testzip()
                    if bad_member is not None:
                        raise ValueError(f"ZIP CRC check failed: {archive.name}")
                    members = [m for m in zipped.infolist() if not m.is_dir()]
                    if not members:
                        raise ValueError(f"ZIP has no files: {archive.name}")
                    manifest_name = f"{archive_folder}/manifest.json"
                    if manifest_name not in zipped.namelist():
                        raise ValueError(f"archive manifest is missing: {archive.name}")
                    manifest = json.loads(zipped.read(manifest_name))
                    if (
                        manifest.get("handle") != archive_folder
                        or manifest.get("status") != "completed"
                        or not isinstance(manifest.get("account_user_id"), str)
                    ):
                        raise ValueError(f"archive manifest does not identify a completed account export: {archive.name}")
                    for member in members:
                        path = pathlib.PurePosixPath(member.filename)
                        if path.is_absolute() or ".." in path.parts or path.parts[0] != archive_folder:
                            raise ValueError(f"unsafe or mismatched ZIP member path in {archive.name}")
                        if member.filename == manifest_name:
                            continue
                        if path.suffix != ".jsonl" or len(path.parts) != 2:
                            raise ValueError(f"unexpected non-monthly JSONL member in {archive.name}")
                        try:
                            month = dt.datetime.strptime(path.stem, "%Y-%m")
                        except ValueError as exc:
                            raise ValueError(f"unexpected month filename in {archive.name}") from exc
                        with zipped.open(member) as stream:
                            for line_number, raw_line in enumerate(stream, 1):
                                if not raw_line.strip():
                                    invalid_lines.append((member.filename, line_number))
                                    continue
                                try:
                                    payload = json.loads(raw_line)
                                except (UnicodeDecodeError, json.JSONDecodeError):
                                    invalid_lines.append((member.filename, line_number))
                                    continue
                                if not isinstance(payload, dict):
                                    invalid_lines.append((member.filename, line_number))
                                    continue
                                post_id = payload.get("id")
                                if not isinstance(post_id, str) or not post_id.isdigit():
                                    invalid_lines.append((member.filename, line_number))
                                    continue
                                if post_id in ids:
                                    raise ValueError(f"duplicate post ID inside {archive.name}")
                                if post_id in all_ids and all_ids[post_id] != account_key:
                                    raise ValueError("the same X post ID appears under multiple member accounts")
                                ids.add(post_id)
                                all_ids[post_id] = account_key
                                author_id = payload.get("author_id")
                                archive_author_id = payload.get("_account_user_id")
                                if author_id is not None:
                                    author_ids.add(str(author_id))
                                if archive_author_id is not None:
                                    collected_ids.add(str(archive_author_id))
                                if author_id is not None and archive_author_id is not None and str(author_id) != str(archive_author_id):
                                    raise ValueError(f"post author ID mismatch in {archive.name}")
                                published_at = parse_timestamp(payload.get("created_at"), label=member.filename)
                                local_published_at = published_at.astimezone(JAPAN_TZ)
                                if local_published_at.year != month.year or local_published_at.month != month.month:
                                    raise ValueError(f"post timestamp is outside its monthly file: {member.filename}")
                                observed_at = parse_timestamp(payload.get("_collected_at"), label=member.filename)
                                post_date = local_published_at.date()
                                month_key = month.strftime("%Y-%m")
                                text_value = payload.get("_full_text_from_note_tweet")
                                if text_value is True:
                                    note_tweet = payload.get("note_tweet")
                                    text_value = note_tweet.get("text") if isinstance(note_tweet, dict) else None
                                elif not isinstance(text_value, str):
                                    text_value = payload.get("text")
                                if text_value is not None and not isinstance(text_value, str):
                                    raise ValueError(f"post text has an unexpected type in {member.filename}")
                                canonical_payload = json_compact(payload)
                                content_projection = {
                                    key: value for key, value in payload.items() if key not in VOLATILE_POST_FIELDS
                                }
                                content_hash = sha256_hex(json_compact(content_projection).encode("utf-8"))
                                content_status = "body_observed" if text_value is not None else "metadata_only"
                                writer.writerow(
                                    [
                                        account_key,
                                        archive_folder,
                                        archive.name,
                                        archive_digest,
                                        post_id,
                                        published_at.isoformat(),
                                        post_date.isoformat(),
                                        observed_at.isoformat(),
                                        content_hash,
                                        content_status,
                                        canonical_payload,
                                    ]
                                )
                                file_rows += 1
                                monthly_counts[month_key] = monthly_counts.get(month_key, 0) + 1
                                min_post = published_at if min_post is None else min(min_post, published_at)
                                max_post = published_at if max_post is None else max(max_post, published_at)

                if invalid_lines:
                    sample = ", ".join(f"{name}:{line}" for name, line in invalid_lines[:8])
                    raise ValueError(
                        f"{archive.name} has {len(invalid_lines)} blank or invalid JSONL rows; no rows imported. "
                        f"Line locations (no content): {sample}"
                    )
                if file_rows == 0 or min_post is None or max_post is None:
                    raise ValueError(f"archive contains no post records: {archive.name}")
                if len(author_ids) > 1 or len(collected_ids) > 1:
                    raise ValueError(f"archive contains multiple author account IDs: {archive.name}")
                if author_ids and collected_ids and author_ids != collected_ids:
                    raise ValueError(f"archive account ID does not match post authors: {archive.name}")
                if author_ids != {manifest["account_user_id"]}:
                    raise ValueError(f"post author IDs do not match archive manifest: {archive.name}")
                author_id = next(iter(author_ids))
                if author_id in account_user_ids and account_user_ids[author_id] != account_key:
                    raise ValueError("the same immutable X user ID appears under multiple member accounts")
                account_user_ids[author_id] = account_key
                if file_rows != manifest.get("total"):
                    raise ValueError(f"JSONL row count does not match archive manifest: {archive.name}")
                manifest_months = manifest.get("by_month", {})
                if any(
                    not isinstance(manifest_months.get(month), dict)
                    or manifest_months[month].get("total") != count
                    for month, count in monthly_counts.items()
                ):
                    raise ValueError(f"monthly JSONL counts do not match archive manifest: {archive.name}")
                if parse_timestamp(manifest.get("first_created_at"), label=manifest_name) != min_post:
                    raise ValueError(f"first post timestamp does not match archive manifest: {archive.name}")
                if parse_timestamp(manifest.get("last_created_at"), label=manifest_name) != max_post:
                    raise ValueError(f"last post timestamp does not match archive manifest: {archive.name}")
                summaries.append(
                    {
                        "archive": archive.name,
                        "account_key": account_key,
                        "owner": account["owner"],
                        "rows": file_rows,
                        "first_post": min_post.isoformat(),
                        "last_post": max_post.isoformat(),
                        "manifest_status": manifest["status"],
                        "manifest_months_done": len(manifest.get("months_done", [])),
                        "post_author_id": next(iter(author_ids), None),
                        "zip_sha256": archive_digest,
                    }
                )

            output.write("\\.\n")
            output.write(
                """
                DO $$
                BEGIN
                  IF EXISTS (
                    SELECT 1
                    FROM x_archive_import_stage stage
                    JOIN archive_research.source_records existing
                      ON existing.platform = 'X'
                     AND existing.platform_post_id = stage.post_id
                    WHERE existing.account_key IS DISTINCT FROM stage.account_key
                  ) THEN
                    RAISE EXCEPTION 'X post ID already belongs to a different account';
                  END IF;
                  IF EXISTS (
                    SELECT 1
                    FROM x_archive_import_stage stage
                    LEFT JOIN archive_research.accounts account
                      ON account.account_key = stage.account_key
                     AND account.platform = 'X'
                     AND account.official_status = 'supported'
                    WHERE account.account_key IS NULL
                  ) THEN
                    RAISE EXCEPTION 'X archive account is missing or unsupported';
                  END IF;
                  IF EXISTS (
                    SELECT 1
                    FROM (
                      SELECT account_key, min(payload->>'author_id') AS author_id,
                             count(DISTINCT payload->>'author_id') AS author_count
                      FROM x_archive_import_stage
                      GROUP BY account_key
                    ) imported
                    JOIN archive_research.accounts account USING (account_key)
                    WHERE imported.author_count <> 1
                       OR (account.platform_user_id IS NOT NULL
                           AND account.platform_user_id IS DISTINCT FROM imported.author_id)
                  ) THEN
                    RAISE EXCEPTION 'X archive author ID conflicts with the local account ledger';
                  END IF;
                  IF EXISTS (
                    SELECT 1
                    FROM x_archive_import_stage stage
                    JOIN archive_research.accounts other
                      ON other.platform = 'X'
                     AND other.platform_user_id = stage.payload->>'author_id'
                     AND other.account_key <> stage.account_key
                  ) THEN
                    RAISE EXCEPTION 'X archive author ID belongs to another local account';
                  END IF;
                END $$;

                UPDATE archive_research.accounts account
                SET platform_user_id = imported.author_id
                FROM (
                  SELECT account_key, min(payload->>'author_id') AS author_id
                  FROM x_archive_import_stage
                  GROUP BY account_key
                  HAVING count(DISTINCT payload->>'author_id') = 1
                ) imported
                WHERE account.account_key = imported.account_key
                  AND account.platform_user_id IS NULL;

                INSERT INTO archive_research.source_records (
                  record_key, platform, platform_post_id, account_key, canonical_url,
                  title, public_source_id, review_status, availability, first_seen_at,
                  last_seen_at, content_suppressed
                )
                SELECT 'x:' || stage.post_id,
                       'X', stage.post_id, stage.account_key,
                       'https://x.com/' || stage.archive_handle || '/status/' || stage.post_id,
                       account.owner_label || ' X投稿 (' || stage.published_on::text || ')',
                       NULL, 'pending', 'unverified',
                       min(stage.observed_at), max(stage.observed_at), false
                FROM x_archive_import_stage stage
                JOIN archive_research.accounts account USING (account_key)
                GROUP BY stage.account_key, stage.archive_handle, stage.post_id,
                         stage.published_on, account.owner_label
                ON CONFLICT (record_key) DO UPDATE
                  SET first_seen_at = least(archive_research.source_records.first_seen_at, excluded.first_seen_at),
                      last_seen_at = greatest(archive_research.source_records.last_seen_at, excluded.last_seen_at);

                INSERT INTO archive_research.source_versions (
                  version_key, record_key, content_hash, text_content, published_at,
                  published_on, date_precision, original_publication_confirmed,
                  original_date_label, observed_at, content_status, usage_status,
                  public_metadata
                )
                SELECT 'x:' || stage.post_id || ':' || stage.content_hash,
                       'x:' || stage.post_id, stage.content_hash,
                       CASE
                         WHEN stage.content_status = 'metadata_only' THEN NULL
                         WHEN stage.payload->'_full_text_from_note_tweet' = 'true'::jsonb
                           THEN stage.payload->'note_tweet'->>'text'
                         WHEN jsonb_typeof(stage.payload->'_full_text_from_note_tweet') = 'string'
                           THEN stage.payload->>'_full_text_from_note_tweet'
                         ELSE stage.payload->>'text'
                       END,
                       stage.published_at, stage.published_on, 'instant', true,
                       stage.published_at::text, stage.observed_at,
                       stage.content_status, 'unknown',
                       stage.payload || jsonb_build_object(
                         '_museum_import', jsonb_build_object(
                           'archive_name', stage.archive_name,
                           'archive_sha256', stage.archive_sha256,
                           'imported_at', now()
                         )
                       )
                FROM x_archive_import_stage stage
                ON CONFLICT (record_key, content_hash) DO NOTHING;

                INSERT INTO archive_research.source_observations (
                  observation_key, version_key, observed_at, method, metrics, request_context
                )
                SELECT 'x:' || stage.post_id || ':obs:' || md5(
                         stage.account_key || ':' || stage.post_id || ':' || stage.observed_at::text || ':' ||
                         coalesce(stage.payload->>'_method', 'monthly_zip_archive')
                       ),
                       'x:' || stage.post_id || ':' || stage.content_hash,
                       stage.observed_at,
                       coalesce(stage.payload->>'_method', 'monthly_zip_archive'),
                       coalesce(nullif(stage.payload->'public_metrics', 'null'::jsonb), '{}'::jsonb),
                       jsonb_build_object(
                         'account_key', stage.account_key,
                         'archive_name', stage.archive_name,
                         'archive_sha256', stage.archive_sha256,
                         'collection_method', stage.payload->>'_method',
                         'query', stage.payload->>'_query',
                         'record_type', stage.payload->>'_type',
                         'account_user_id', stage.payload->>'_account_user_id'
                       )
                FROM x_archive_import_stage stage
                ON CONFLICT (observation_key) DO NOTHING;

                INSERT INTO archive_research.source_contributors (
                  record_key, contributor_key, member_id, label, role
                )
                SELECT DISTINCT 'x:' || stage.post_id, stage.account_key,
                       account.member_id, account.owner_label, 'author'
                FROM x_archive_import_stage stage
                JOIN archive_research.accounts account USING (account_key)
                ON CONFLICT (record_key, contributor_key, role) DO NOTHING;

                INSERT INTO archive_research.coverage_runs (
                  run_key, account_key, period_start, period_end, method, status,
                  received_count, next_cursor, known_total, limitations, attempted_at
                )
                SELECT 'x-zip-import:' || stage.account_key || ':' || left(stage.archive_sha256, 16),
                       stage.account_key, min(stage.published_at),
                       max(stage.published_at) + interval '1 microsecond',
                       'monthly_zip_archive', 'partial', count(*)::integer,
                       NULL, NULL,
                       'ZIP投稿ログから取得。JSONL構文とID重複を検査済み。アカウント全期間の完全性、削除・非公開投稿の網羅、旧アカウント・改名履歴は未確認。公開承認・転載許諾・本文や画像の展示可否も未確認。',
                       now()
                FROM x_archive_import_stage stage
                GROUP BY stage.account_key, stage.archive_sha256
                ON CONFLICT (run_key) DO UPDATE
                  SET received_count = excluded.received_count,
                      status = excluded.status,
                      limitations = excluded.limitations,
                      attempted_at = excluded.attempted_at;

                COMMIT;
                """
            )
    except Exception:
        temp_path.unlink(missing_ok=True)
        raise

    return temp_path, summaries


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive-dir", type=pathlib.Path, default=DEFAULT_ARCHIVE_DIR)
    parser.add_argument("--apply", action="store_true", help="write validated rows to local Supabase only")
    args = parser.parse_args()

    if not args.archive_dir.is_dir():
        parser.error(f"archive directory does not exist: {args.archive_dir}")
    if args.apply and not os.environ.get("PGPASSWORD"):
        parser.error("PGPASSWORD must be set for the local Supabase database")

    sql_path: pathlib.Path | None = None
    try:
        sql_path, summaries = sql_payload(args.archive_dir)
        total = sum(int(item["rows"]) for item in summaries)
        print("Validated X ZIP archives (post text and raw payloads are not printed):")
        for item in summaries:
            print(
                f"- {item['owner']}: {item['rows']:,} posts, {item['first_post'][:10]}–{item['last_post'][:10]}"
            )
        print(f"Total: {total:,} posts; JSONL errors: 0; cross-account ID collisions: 0")
        print("Import state: pending review, unverified availability, usage unknown, private local schema")
        if not args.apply:
            print("Dry run only. Re-run with --apply to import to localhost:54322.")
            return 0

        subprocess.run(
            ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-f", str(sql_path), LOCAL_DATABASE_URL],
            check=True,
        )
        print("Local archive_research import committed.")
        return 0
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError, zipfile.BadZipFile) as exc:
        print(f"Import failed: {exc}", file=sys.stderr)
        return 1
    finally:
        if sql_path is not None:
            sql_path.unlink(missing_ok=True)


if __name__ == "__main__":
    raise SystemExit(main())
