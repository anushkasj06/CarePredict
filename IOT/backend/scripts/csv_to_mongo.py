#!/usr/bin/env python3
"""
csv_to_mongo.py  –  Migrate existing CSV watch data into MongoDB
=================================================================
Reads CSV files from the watch_data directory and inserts them into
per-metric MongoDB collections, tagged with the specified userId.

Usage:
    python csv_to_mongo.py --user-id <MONGODB_USER_OBJECT_ID> \
                           [--mongo-uri <URI>] \
                           [--data-dir <PATH_TO_watch_data>]

Collections created / used:
    watch_heart_rates
    watch_blood_pressures
    watch_stress_levels
    watch_battery_levels
    watch_steps

Each document stores:
    { userId, timestamp, date, time, <metric-specific fields> }
"""

import argparse
import csv
import os
import sys
from datetime import datetime

try:
    from pymongo import MongoClient
    from bson import ObjectId
except ImportError:
    print("ERROR: pymongo is required.  Install it with:  pip install pymongo")
    sys.exit(1)


# ── helpers ──────────────────────────────────────────────────────────

def parse_timestamp(raw: str):
    """Try common timestamp formats and return a datetime, or None."""
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S.%f",
                "%Y-%m-%dT%H:%M:%S.%fZ", "%Y/%m/%d %H:%M:%S"):
        try:
            return datetime.strptime(raw.strip(), fmt)
        except ValueError:
            continue
    return None


def read_csv(filepath: str, has_header: bool = True):
    """Return (headers, rows) from a CSV file."""
    if not os.path.isfile(filepath):
        return None, []
    with open(filepath, newline="", encoding="utf-8") as f:
        content = f.read().strip()
    if not content:
        return None, []
    lines = content.splitlines()
    if has_header:
        reader = csv.DictReader(lines)
        return reader.fieldnames, list(reader)
    else:
        # Assume standard columns based on filename
        return None, lines


# ── per-metric migration functions ──────────────────────────────────

def migrate_heart_rate(db, user_oid, data_dir):
    filepath = os.path.join(data_dir, "heart_rate.csv")
    if not os.path.isfile(filepath):
        print("[heart_rate] File not found – skipping")
        return

    with open(filepath, encoding="utf-8") as f:
        raw = f.read().strip()
    if not raw:
        print("[heart_rate] Empty file – skipping")
        return

    # heart_rate.csv may lack headers
    first_line = raw.splitlines()[0]
    if not first_line.startswith("Timestamp"):
        raw = "Timestamp,Date,Time,BPM\n" + raw

    reader = csv.DictReader(raw.splitlines())
    docs = []
    for row in reader:
        ts = parse_timestamp(row.get("Timestamp", ""))
        bpm = row.get("BPM", "0")
        try:
            bpm_val = int(float(bpm))
        except (ValueError, TypeError):
            continue
        if bpm_val <= 0:
            continue
        docs.append({
            "userId": user_oid,
            "timestamp": ts or datetime.utcnow(),
            "date": row.get("Date", ""),
            "time": row.get("Time", ""),
            "bpm": bpm_val
        })

    if docs:
        result = db.watch_heart_rates.insert_many(docs)
        print(f"[heart_rate]  Inserted {len(result.inserted_ids)} documents for user {user_oid}")
    else:
        print("[heart_rate]  No valid rows to insert")


def migrate_blood_pressure(db, user_oid, data_dir):
    filepath = os.path.join(data_dir, "blood_pressure.csv")
    headers, rows = read_csv(filepath)
    if rows is None or len(rows) == 0:
        print("[blood_pressure] No data – skipping")
        return

    docs = []
    for row in rows:
        ts = parse_timestamp(row.get("Timestamp", ""))
        try:
            sys_val = int(float(row.get("Systolic", "0")))
            dia_val = int(float(row.get("Diastolic", "0")))
        except (ValueError, TypeError):
            continue
        if sys_val <= 0 and dia_val <= 0:
            continue
        docs.append({
            "userId": user_oid,
            "timestamp": ts or datetime.utcnow(),
            "date": row.get("Date", ""),
            "time": row.get("Time", ""),
            "systolic": sys_val,
            "diastolic": dia_val
        })

    if docs:
        result = db.watch_blood_pressures.insert_many(docs)
        print(f"[blood_pressure]  Inserted {len(result.inserted_ids)} documents for user {user_oid}")
    else:
        print("[blood_pressure]  No valid rows to insert")


def migrate_stress(db, user_oid, data_dir):
    filepath = os.path.join(data_dir, "stress.csv")
    headers, rows = read_csv(filepath)
    if rows is None or len(rows) == 0:
        print("[stress] No data – skipping")
        return

    docs = []
    for row in rows:
        ts = parse_timestamp(row.get("Timestamp", ""))
        try:
            level = int(float(row.get("StressLevel", "0")))
        except (ValueError, TypeError):
            continue
        docs.append({
            "userId": user_oid,
            "timestamp": ts or datetime.utcnow(),
            "date": row.get("Date", ""),
            "time": row.get("Time", ""),
            "stressLevel": level
        })

    if docs:
        result = db.watch_stress_levels.insert_many(docs)
        print(f"[stress]  Inserted {len(result.inserted_ids)} documents for user {user_oid}")
    else:
        print("[stress]  No valid rows to insert")


def migrate_battery(db, user_oid, data_dir):
    filepath = os.path.join(data_dir, "battery.csv")
    headers, rows = read_csv(filepath)
    if rows is None or len(rows) == 0:
        print("[battery] No data – skipping")
        return

    docs = []
    for row in rows:
        ts = parse_timestamp(row.get("Timestamp", ""))
        try:
            level = int(float(row.get("Level_Percent", row.get(" Level_Percent", "0")).strip()))
        except (ValueError, TypeError):
            continue
        docs.append({
            "userId": user_oid,
            "timestamp": ts or datetime.utcnow(),
            "date": row.get("Date", row.get(" Date", "")).strip(),
            "time": row.get("Time", row.get(" Time", "")).strip(),
            "levelPercent": level
        })

    if docs:
        result = db.watch_battery_levels.insert_many(docs)
        print(f"[battery]  Inserted {len(result.inserted_ids)} documents for user {user_oid}")
    else:
        print("[battery]  No valid rows to insert")


def migrate_steps(db, user_oid, data_dir):
    filepath = os.path.join(data_dir, "steps.csv")
    headers, rows = read_csv(filepath)
    if rows is None or len(rows) == 0:
        print("[steps] No data – skipping")
        return

    docs = []
    for row in rows:
        ts = parse_timestamp(row.get("Timestamp", ""))
        try:
            steps_val = int(float(row.get("Steps", "0")))
        except (ValueError, TypeError):
            continue
        if steps_val <= 0:
            continue
        docs.append({
            "userId": user_oid,
            "timestamp": ts or datetime.utcnow(),
            "date": row.get("Date", ""),
            "time": row.get("Time", ""),
            "steps": steps_val
        })

    if docs:
        result = db.watch_steps.insert_many(docs)
        print(f"[steps]  Inserted {len(result.inserted_ids)} documents for user {user_oid}")
    else:
        print("[steps]  No valid rows to insert")


# ── main ─────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Migrate CSV watch data into MongoDB per-user collections")
    parser.add_argument("--user-id", required=True, help="MongoDB ObjectId of the user to tag the data with")
    parser.add_argument("--mongo-uri", default=None,
                        help="MongoDB connection URI (defaults to MONGODB_URI env var)")
    parser.add_argument("--data-dir", default=None,
                        help="Path to watch_data directory (defaults to ../watch/watch_data relative to this script)")
    parser.add_argument("--drop-existing", action="store_true",
                        help="Drop existing documents for this user before inserting (clean migration)")
    args = parser.parse_args()

    # Resolve MongoDB URI
    mongo_uri = args.mongo_uri or os.environ.get("MONGODB_URI")
    if not mongo_uri:
        print("ERROR: Provide --mongo-uri or set MONGODB_URI in environment / .env")
        sys.exit(1)

    # Resolve data directory
    if args.data_dir:
        data_dir = args.data_dir
    else:
        script_dir = os.path.dirname(os.path.abspath(__file__))
        data_dir = os.path.join(script_dir, "..", "watch", "watch_data")
    data_dir = os.path.abspath(data_dir)

    if not os.path.isdir(data_dir):
        print(f"ERROR: Data directory does not exist: {data_dir}")
        sys.exit(1)

    user_oid = ObjectId(args.user_id)
    print(f"╔═══════════════════════════════════════════════════════╗")
    print(f"║  CSV → MongoDB Migration                             ║")
    print(f"╠═══════════════════════════════════════════════════════╣")
    print(f"║  User ID   : {user_oid}")
    print(f"║  Data Dir  : {data_dir}")
    print(f"║  Mongo URI : {mongo_uri[:40]}...")
    print(f"╚═══════════════════════════════════════════════════════╝")

    client = MongoClient(mongo_uri)
    db = client.get_default_database()  # uses the DB name from the URI
    print(f"[MongoDB] Connected to database: {db.name}\n")

    if args.drop_existing:
        print(f"[!] Dropping existing data for user {user_oid} ...")
        for coll_name in ("watch_heart_rates", "watch_blood_pressures",
                          "watch_stress_levels", "watch_battery_levels", "watch_steps"):
            result = db[coll_name].delete_many({"userId": user_oid})
            print(f"    {coll_name}: removed {result.deleted_count} documents")
        print()

    migrate_heart_rate(db, user_oid, data_dir)
    migrate_blood_pressure(db, user_oid, data_dir)
    migrate_stress(db, user_oid, data_dir)
    migrate_battery(db, user_oid, data_dir)
    migrate_steps(db, user_oid, data_dir)

    # Print summary
    print(f"\n{'='*55}")
    print("Migration Summary (documents per collection):")
    for coll_name in ("watch_heart_rates", "watch_blood_pressures",
                      "watch_stress_levels", "watch_battery_levels", "watch_steps"):
        count = db[coll_name].count_documents({"userId": user_oid})
        print(f"  {coll_name}: {count}")

    # Also print user info
    user_doc = db.users.find_one({"_id": user_oid}, {"name": 1, "email": 1})
    if user_doc:
        print(f"\n  User: {user_doc.get('name', 'N/A')} ({user_doc.get('email', 'N/A')})")
    else:
        print(f"\n  (User document not found in 'users' collection — data still tagged with provided ID)")

    print(f"{'='*55}")
    print("Done!")
    client.close()


if __name__ == "__main__":
    main()
