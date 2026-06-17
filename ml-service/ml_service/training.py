import httpx
from .model import build_dataframe, train_personal_memory, train_global_model


async def fetch_user_training_data(api_base_url: str, auth_token: str) -> list[dict]:
    url = f"{api_base_url}/api/task/history"
    headers = {"Authorization": f"Bearer {auth_token}"}
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(url, headers=headers)
        response.raise_for_status()
        return response.json()


async def train_user_from_api(api_base_url: str, auth_token: str, user_id: str | None) -> dict:
    tasks = await fetch_user_training_data(api_base_url, auth_token)
    if not tasks:
        return {"status": "no_data", "samples_used": 0, "mae": None, "mape": None}

    if user_id:
        return train_personal_memory(user_id, tasks)
    df = build_dataframe(tasks)
    return train_global_model(df)
