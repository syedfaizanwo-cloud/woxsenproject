import os

from dotenv import load_dotenv
from redis.asyncio import Redis

load_dotenv()

redis_client = Redis.from_url(
    os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0"),
    decode_responses=True,
    socket_connect_timeout=2,
    socket_timeout=2,
)
