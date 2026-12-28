"""Build a new, isolated synthetic demo DB; never overwrite an existing file."""
import argparse
from pathlib import Path

from Backend.database import initialize_database
from Backend.schemas import SecurityEventCreate
from Backend.services import create_security_event


def create_demo(path: Path):
    path = path.resolve()
    # Exclusive creation prevents accidental overwrite, including a race.
    with path.open("x"):
        pass
    initialize_database(path)
    baseline = []
    for index in range(80):
        result = create_security_event(SecurityEventCreate(
            source_ip="192.0.2.1", event_type="successful_login",
            host=f"lab-{index % 2}", username=f"user-{index % 4}",
            message=f"Synthetic benign baseline observation {index}",
        ), path)
        baseline.append(result["event_id"])
    for _ in range(5):
        create_security_event(SecurityEventCreate(
            source_ip="198.51.100.20", event_type="failed_login",
            username="lab-admin", host="demo-server",
        ), path)
    for kind in ("port_scan", "malware_detected"):
        create_security_event(SecurityEventCreate(
            source_ip="203.0.113.10", event_type=kind, host="demo-server",
        ), path)
    return baseline


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, type=Path, help="A NEW file path; parent folder must exist")
    args = parser.parse_args()
    try:
        baseline = create_demo(args.database)
    except FileExistsError:
        parser.error("Refusing to overwrite an existing database. Choose a new path.")
    print(f"Created isolated synthetic demo: {args.database.resolve()}")
    print("No accounts or default passwords created. Bootstrap an admin using this database configuration.")
    print("Reviewed synthetic baseline IDs for the Anomaly lab:")
    print(",".join(map(str, baseline)))


if __name__ == "__main__":
    main()
