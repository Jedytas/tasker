import json
import os
from functools import lru_cache
from typing import Any


DATASET_PATH = os.path.join(os.path.dirname(__file__), "datasets", "seed_tasks_50000.json")


FALLBACK_SEED_TASKS = [
    {
        "category": "work",
        "priority": "medium",
        "title": "подготовить короткий отчет",
        "description": "сверить метрики за неделю",
        "has_deadline": True,
        "days_until_deadline": 2,
        "day_of_week": 2,
        "hour_of_day": 10,
        "actualTime": 90,
    },
    {
        "category": "study",
        "priority": "high",
        "title": "подготовиться к экзамену",
        "description": "повторить 4 темы",
        "has_deadline": True,
        "days_until_deadline": 5,
        "day_of_week": 3,
        "hour_of_day": 18,
        "actualTime": 300,
    },
    {
        "category": "shopping",
        "priority": "low",
        "title": "купить продукты",
        "description": "список на ужин",
        "has_deadline": False,
        "days_until_deadline": 0,
        "day_of_week": 5,
        "hour_of_day": 17,
        "actualTime": 35,
    },
    {
        "category": "personal",
        "priority": "medium",
        "title": "тренировка в зале",
        "description": "силовая плюс кардио",
        "has_deadline": False,
        "days_until_deadline": 0,
        "day_of_week": 1,
        "hour_of_day": 20,
        "actualTime": 80,
    },
    {
        "category": "other",
        "priority": "medium",
        "title": "оформить документы",
        "description": "подать заявление и проверить статус",
        "has_deadline": True,
        "days_until_deadline": 7,
        "day_of_week": 4,
        "hour_of_day": 13,
        "actualTime": 120,
    },
]


def _is_valid_row(row: Any) -> bool:
    if not isinstance(row, dict):
        return False
    required = {
        "category",
        "priority",
        "title",
        "description",
        "has_deadline",
        "days_until_deadline",
        "day_of_week",
        "hour_of_day",
        "actualTime",
    }
    return required.issubset(set(row.keys()))


@lru_cache(maxsize=1)
def get_seed_tasks() -> list[dict[str, Any]]:
    if os.path.exists(DATASET_PATH):
        try:
            with open(DATASET_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, list) and data and all(_is_valid_row(item) for item in data[:100]):
                return data
        except Exception:
            pass
    return FALLBACK_SEED_TASKS


SEED_TASKS = FALLBACK_SEED_TASKS
