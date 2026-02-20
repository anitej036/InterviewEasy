from datetime import datetime, timedelta
from urllib.parse import urlencode


def generate_calendar_link(
    jd_title: str,
    candidate_name: str,
    scheduled_at: datetime,
    duration_minutes: int,
    hr_notes: str | None = None,
    meeting_link: str | None = None,
) -> str:
    end_time = scheduled_at + timedelta(minutes=duration_minutes)

    def fmt(dt: datetime) -> str:
        return dt.strftime("%Y%m%dT%H%M%SZ")

    details_parts = []
    if meeting_link:
        details_parts.append(f"Meeting Link: {meeting_link}")
    if hr_notes:
        details_parts.append(f"Notes: {hr_notes}")
    if not details_parts:
        details_parts.append("Interview scheduled via InterviewEasy")

    params = {
        "action": "TEMPLATE",
        "text": f"{jd_title} Interview - {candidate_name}",
        "dates": f"{fmt(scheduled_at)}/{fmt(end_time)}",
        "details": "\n".join(details_parts),
        "location": meeting_link or "Online",
    }
    return "https://calendar.google.com/calendar/render?" + urlencode(params)
