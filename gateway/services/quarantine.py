import json
import os

from dotenv import load_dotenv
from redis.asyncio import Redis

load_dotenv()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

redis_client = Redis.from_url(
    REDIS_URL,
    decode_responses=True,
)

QUARANTINE_QUEUE = "agentlock:quarantine"
PROCESSED_SET = "agentlock:quarantine:processed"


async def add_to_quarantine(request_data: dict):
    """
    Store a suspicious request only once.
    """

    request_id = request_data["request_id"]

    # Prevent duplicate quarantine entries
    is_new = await redis_client.sadd(
        PROCESSED_SET,
        request_id,
    )

    if not is_new:
        return {
            "status": "ALREADY_QUARANTINED",
            "message": "Request is already in quarantine.",
        }

    payload = json.dumps(request_data, default=str)

    try:
        await redis_client.rpush(
            QUARANTINE_QUEUE,
            payload,
        )
    except Exception:
        # Allow a retry if storing the request fails
        await redis_client.srem(PROCESSED_SET, request_id)
        raise

    return {
        "status": "QUARANTINED",
        "message": "Request stored for human approval.",
    }


async def get_quarantined_requests():
    """
    Retrieve requests waiting for human review.
    Does not remove or execute any request.
    """

    items = await redis_client.lrange(
        QUARANTINE_QUEUE,
        0,
        -1,
    )

    return [
        json.loads(item)
        for item in items
    ]
async def remove_from_quarantine(request_id: str):
    """
    Atomically remove a reviewed request from Redis.
    Preserve the processed set to prevent duplicate submissions.
    """

    script = """
    local items = redis.call('LRANGE', KEYS[1], 0, -1)
    local removed = 0

    for _, item in ipairs(items) do
        local success, payload = pcall(cjson.decode, item)

        if success and payload['request_id'] == ARGV[1] then
            removed = removed + redis.call(
                'LREM',
                KEYS[1],
                0,
                item
            )
        end
    end

    return removed
    """

    result = await redis_client.eval(
        script,
        1,
        QUARANTINE_QUEUE,
        request_id,
    )

    return int(result)