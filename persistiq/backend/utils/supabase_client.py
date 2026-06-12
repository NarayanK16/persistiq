"""
Supabase client initialization and helper utilities.
"""

import os
import socket
from functools import lru_cache
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")

# ── Force correct DNS for Supabase (bypass ISP DNS that returns wrong IPs) ─────
# ISP DNS returns 49.44.79.236 (blocked) instead of Cloudflare IP (104.18.x.x).
# We query Google DNS (8.8.8.8) directly via a raw UDP packet to get the real IP.
import socket
import struct

_SUPABASE_HOST = SUPABASE_URL.replace("https://", "").replace("http://", "").split("/")[0]
_original_getaddrinfo = socket.getaddrinfo
_cached_real_ip: str = ""


def _query_google_dns(hostname: str) -> str:
    """Send a raw DNS A-record query to 8.8.8.8 and return the first IPv4 address."""
    try:
        # Build minimal DNS query packet for A record
        name_parts = hostname.encode().split(b".")
        qname = b"".join(bytes([len(p)]) + p for p in name_parts) + b"\x00"
        packet = (
            b"\xab\xcd"  # transaction ID
            b"\x01\x00"  # flags: standard query
            b"\x00\x01"  # QDCOUNT = 1
            b"\x00\x00\x00\x00\x00\x00"  # ANCOUNT, NSCOUNT, ARCOUNT = 0
            + qname
            + b"\x00\x01"  # QTYPE = A
            + b"\x00\x01"  # QCLASS = IN
        )
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.settimeout(3)
        sock.sendto(packet, ("8.8.8.8", 53))
        response, _ = sock.recvfrom(512)
        sock.close()

        # Parse response: skip header (12 bytes) + question section, find answer
        i = 12
        # Skip question section (QNAME + QTYPE + QCLASS)
        while i < len(response) and response[i] != 0:
            i += response[i] + 1
        i += 5  # skip null byte + QTYPE + QCLASS

        # Parse first answer record
        while i < len(response) - 10:
            # Skip name (may be pointer 0xC0 0x??)
            if response[i] & 0xC0 == 0xC0:
                i += 2
            else:
                while i < len(response) and response[i] != 0:
                    i += response[i] + 1
                i += 1
            if i + 10 > len(response):
                break
            rtype  = struct.unpack("!H", response[i:i+2])[0]
            rdlen  = struct.unpack("!H", response[i+8:i+10])[0]
            i += 10
            if rtype == 1 and rdlen == 4 and i + 4 <= len(response):  # A record
                return ".".join(str(b) for b in response[i:i+4])
            i += rdlen
    except Exception:
        pass
    return ""


def _patched_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    global _cached_real_ip
    if host and _SUPABASE_HOST and _SUPABASE_HOST in str(host):
        if not _cached_real_ip:
            _cached_real_ip = _query_google_dns(_SUPABASE_HOST)
        if _cached_real_ip:
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (_cached_real_ip, port))]
    return _original_getaddrinfo(host, port, family, type, proto, flags)


socket.getaddrinfo = _patched_getaddrinfo
# ──────────────────────────────────────────────────────────────────────────────


@lru_cache(maxsize=1)
def get_supabase_admin() -> Client:
    """Service-role client — bypasses RLS, for admin operations."""
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.")
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)


@lru_cache(maxsize=1)
def get_supabase_anon() -> Client:
    """Anon client — respects RLS, for public/user operations."""
    if not SUPABASE_URL or not SUPABASE_ANON_KEY:
        raise RuntimeError("SUPABASE_URL and SUPABASE_ANON_KEY must be set.")
    return create_client(SUPABASE_URL, SUPABASE_ANON_KEY)


# ─── HELPER FUNCTIONS ───────────────────────────────────────────────────────────

async def get_user_profile(user_id: str) -> dict | None:
    client = get_supabase_admin()
    res = client.table("profiles").select("*").eq("id", user_id).single().execute()
    return res.data


async def check_user_approved(user_id: str) -> bool:
    profile = await get_user_profile(user_id)
    return profile.get("is_approved", False) if profile else False


async def get_all_profiles() -> list[dict]:
    client = get_supabase_admin()
    res = (
        client.table("profiles")
        .select("id, email, role, is_approved, full_name, created_at")
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []


async def toggle_user_approval(user_id: str, is_approved: bool) -> dict | None:
    client = get_supabase_admin()
    res = (
        client.table("profiles")
        .update({"is_approved": is_approved})
        .eq("id", user_id)
        .execute()
    )
    return res.data[0] if res.data else None


async def save_prediction(student_id: str, prediction_data: dict) -> dict | None:
    client = get_supabase_admin()
    payload = {
        "student_id": student_id,
        "risk_level": prediction_data.get("risk_level"),
        "risk_badge": prediction_data.get("risk_badge"),
        "dropout_probability": prediction_data.get("dropout_probability"),
        "engagement_score": prediction_data.get("engagement_score"),
        "model_used": prediction_data.get("model_used"),
        "interventions": prediction_data.get("interventions", []),
    }
    res = client.table("predictions").insert(payload).execute()
    return res.data[0] if res.data else None


async def get_all_students() -> list[dict]:
    client = get_supabase_admin()
    res = client.table("students").select("*").order("created_at", desc=True).execute()
    return res.data or []


async def get_recent_predictions(limit: int = 20) -> list[dict]:
    client = get_supabase_admin()
    res = (
        client.table("predictions")
        .select("*, students(name, age)")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []
