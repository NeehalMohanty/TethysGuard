import pytest
from Backend.database import database_connection
from examples.create_demo import create_demo


def test_demo_is_repeatable_and_refuses_existing_database(tmp_path):
    path = tmp_path / "demo.db"
    baseline = create_demo(path)
    assert baseline == list(range(1, 81))
    with database_connection(path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM events").fetchone()[0] == 87
        assert conn.execute("SELECT COUNT(*) FROM alerts").fetchone()[0] >= 3
        assert conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM alert_events WHERE event_id <= 80").fetchone()[0] == 0
    original = path.read_bytes()
    with pytest.raises(FileExistsError):
        create_demo(path)
    assert path.read_bytes() == original
