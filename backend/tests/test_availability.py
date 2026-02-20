from datetime import datetime
from app.api.v1.interviews import has_conflict


def test_no_conflict_different_days():
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 2, 10, 0)
    proposed_end = datetime(2026, 3, 2, 11, 0)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is False


def test_conflict_overlap():
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 1, 10, 30)
    proposed_end = datetime(2026, 3, 1, 11, 30)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is True


def test_conflict_exact_overlap():
    t = datetime(2026, 3, 1, 10, 0)
    end = datetime(2026, 3, 1, 11, 0)
    assert has_conflict(t, end, t, end) is True


def test_adjacent_no_conflict():
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 1, 11, 0)
    proposed_end = datetime(2026, 3, 1, 12, 0)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is False
