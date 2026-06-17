import json
import os
import re
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool
from sklearn.model_selection import cross_val_score
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error
from sklearn.decomposition import PCA
from .embeddings import encode_text, encode_texts, EMBEDDING_DIM

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "saved_models")
os.makedirs(MODEL_DIR, exist_ok=True)

GLOBAL_MODEL_PATH = os.path.join(MODEL_DIR, "global_model.cbm")
PCA_MODEL_PATH = os.path.join(MODEL_DIR, "pca_model.npy")
PCA_MEAN_PATH = os.path.join(MODEL_DIR, "pca_mean.npy")
PERSONAL_MEMORY_DIR = os.path.join(MODEL_DIR, "personalization")
os.makedirs(PERSONAL_MEMORY_DIR, exist_ok=True)

PERSONAL_MEMORY_MIN_SAMPLES = 1
PERSONAL_MAX_EXAMPLES = 250
PERSONAL_SIMILARITY_THRESHOLD = 0.82
PERSONAL_EXACT_MAX_WEIGHT = 0.85
PERSONAL_SIMILAR_MAX_WEIGHT = 0.6
PERSONAL_CALIBRATION_MAX_WEIGHT = 0.25
PCA_COMPONENTS = 50

CATEGORICAL_FEATURES = ["category", "priority", "day_of_week"]
NUMERICAL_FEATURES = [
    "has_deadline",
    "days_until_deadline",
    "hour_of_day",
    "title_word_count",
    "desc_word_count",
    "title_char_len",
    "desc_char_len",
    "has_number",
    "mentioned_minutes",
    "has_time_mention",
    "intent_read_score",
    "intent_study_score",
    "intent_create_score",
    "has_article_object",
    "has_code_object",
    "read_article_flag",
    "study_article_flag",
    "create_article_flag",
    "create_code_flag",
]
EMBEDDING_FEATURES = [f"pca_{i}" for i in range(PCA_COMPONENTS)]
ALL_FEATURES = CATEGORICAL_FEATURES + NUMERICAL_FEATURES + EMBEDDING_FEATURES
CAT_FEATURE_INDICES = [0, 1, 2]

_pca_model = None
_pca_mean = None
_title_prior_cache = None

KNOWN_CATEGORIES = {"work", "study", "personal", "shopping", "other"}
KNOWN_PRIORITIES = {"low", "medium", "high"}
MIN_ESTIMATE_MINUTES = 1
MAX_ESTIMATE_MINUTES = 30000

QUICK_INTENT_KEYWORDS = {
    "inbox": {"входящ", "почт", "email", "e-mail", "письм", "уведомлен"},
    "payment": {"оплат", "счет", "билет", "квитанц", "штраф", "налог"},
    "backup_notes": {"заметк", "резервн", "бэкап", "backup", "копирован", "архив"},
    "small_shopping": {"канцеляр", "лекарств", "аптек", "докупить", "продукт", "заказ", "покуп"},
    "wellness_quick": {"медитац", "дыхатель", "пробежк", "растяжк", "зарядк", "йог"},
    "messages_calls": {"звон", "созвон", "сообщен", "чат", "написать", "ответить"},
}

READ_ACTION_STEMS = {
    "прочит", "читать", "просмотр", "ознаком", "review", "skim",
}
STUDY_ACTION_STEMS = {
    "изуч", "разоб", "исслед", "анализ", "проанализ", "погруз",
}
CREATE_ACTION_STEMS = {
    "напис", "созда", "разраб", "подготов", "состав", "оформ", "реализ", "спроект",
}
ARTICLE_OBJECT_STEMS = {
    "стать", "article", "обзор", "эссе", "реферат", "доклад", "текст",
}
CODE_OBJECT_STEMS = {
    "код", "модул", "сервис", "api", "скрипт", "функц", "программ", "backend", "frontend",
}


def _normalize_title_key(title: str) -> str:
    if not title:
        return ""
    t = title.lower()
    t = re.sub(r"\([^)]*\)", " ", t)
    t = re.sub(r"\b(?:примерно\s+)?\d+(?:[.,]\d+)?\s*(?:час(?:а|ов)?|ч\.?|мин(?:ут(?:ы|а)?)?|мин\.?|м\.?)\b", " ", t)
    t = re.sub(r"[^a-zа-я0-9\s-]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        return ""

    stop = {
        "для", "по", "на", "к", "до", "в", "во", "и", "или", "с", "со", "из", "от", "под", "при",
        "this", "that", "for", "to", "with", "and", "in", "on", "by", "from",
    }
    toks = [tok for tok in t.split() if tok not in stop]
    if not toks:
        return ""
    return " ".join(toks[:8])


def _safe_user_id(user_id: str) -> str:
    return str(user_id).replace(":", "_").replace("/", "_").replace("\\", "_")


def _personalization_path(user_id: str) -> str:
    return os.path.join(PERSONAL_MEMORY_DIR, f"user_{_safe_user_id(user_id)}.json")


def _load_personalization(user_id: str | None) -> dict | None:
    if not user_id:
        return None
    path = _personalization_path(user_id)
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _save_personalization(user_id: str, payload: dict) -> None:
    path = _personalization_path(user_id)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)


def reset_personal_memory(user_id: str) -> bool:
    path = _personalization_path(user_id)
    if os.path.exists(path):
        os.remove(path)
        return True
    return False


def _blend(base_value: float, personalized_value: float, weight: float) -> float:
    w = _clamp(float(weight), 0.0, 1.0)
    return (1.0 - w) * float(base_value) + w * float(personalized_value)


def _embedding_similarity(left: list[float], right: list[float]) -> float:
    if not left or not right:
        return 0.0
    a = np.array(left, dtype=np.float32)
    b = np.array(right, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom <= 0:
        return 0.0
    return float(np.dot(a, b) / denom)


def _median_ratio_stats(values: list[float]) -> dict | None:
    clean = [float(v) for v in values if np.isfinite(v) and v > 0]
    if not clean:
        return None
    return {
        "count": len(clean),
        "median_ratio": float(np.median(clean)),
    }


def _cap_personalized_target(base_pred: float, target: float, mode: str) -> float:
    base = max(1.0, float(base_pred))
    tgt = max(1.0, float(target))
    if mode == "exact":
        return _clamp(tgt, base * 0.45, base * 2.2)
    if mode == "similar":
        return _clamp(tgt, base * 0.6, base * 1.7)
    return _clamp(tgt, base * 0.75, base * 1.35)


def _build_personalization_payload(user_id: str, tasks: list[dict]) -> dict:
    valid_rows = []
    texts = []
    for raw_task in tasks:
        try:
            actual = float(raw_task.get("actualTime", raw_task.get("actual_minutes", 0)))
        except Exception:
            continue
        if actual <= 0:
            continue

        features, _ = _normalize_predict_features({
            "category": raw_task.get("category", "other"),
            "priority": raw_task.get("priority", "medium"),
            "title": raw_task.get("title", ""),
            "description": raw_task.get("description", ""),
            "has_deadline": raw_task.get("deadline") or raw_task.get("has_deadline", False),
            "days_until_deadline": raw_task.get("days_until_deadline", 0),
            "day_of_week": raw_task.get("day_of_week", 0),
            "hour_of_day": raw_task.get("hour_of_day", 12),
        })
        valid_rows.append((features, actual))
        combined = f"{features.get('title', '')}. {features.get('description', '')}".strip(". ")
        texts.append(combined)

    embeddings = encode_texts(texts) if texts else []
    global_model = _load_global_model()

    exact_buckets: dict[str, list[float]] = {}
    category_ratios: dict[str, list[float]] = {}
    overall_ratios: list[float] = []
    examples: list[dict] = []

    for (features, actual), emb in zip(valid_rows, embeddings):
        category = str(features.get("category", "other")).lower()
        title_key = _normalize_title_key(str(features.get("title", "")))

        if title_key:
            exact_key = f"{category}::{title_key}"
            exact_buckets.setdefault(exact_key, []).append(float(actual))

        examples.append({
            "category": category,
            "title_key": title_key,
            "actual_minutes": float(actual),
            "embedding": [round(float(v), 6) for v in emb],
        })

        if global_model is not None:
            task_df = _features_to_df(features)
            global_pred = float(_predict_minutes(global_model, task_df)[0])
            ratio = _clamp(float(actual) / max(global_pred, 1.0), 0.4, 2.5)
            category_ratios.setdefault(category, []).append(ratio)
            overall_ratios.append(ratio)

    exact_stats = {}
    for key, values in exact_buckets.items():
        exact_stats[key] = {
            "count": len(values),
            "median_minutes": float(np.median(values)),
            "last_minutes": float(values[-1]),
        }

    category_stats = {}
    for category, values in category_ratios.items():
        stats = _median_ratio_stats(values)
        if stats is not None:
            category_stats[category] = stats

    payload = {
        "user_id": str(user_id),
        "samples_used": len(valid_rows),
        "exact": exact_stats,
        "category": category_stats,
        "overall": _median_ratio_stats(overall_ratios),
        "examples": examples[-PERSONAL_MAX_EXAMPLES:],
    }
    return payload


def _apply_personalization(user_id: str | None, features: dict, base_pred: float) -> tuple[float, dict | None]:
    if not user_id:
        return float(base_pred), None

    personalization = _load_personalization(user_id)
    if not personalization:
        return float(base_pred), None

    category = str(features.get("category", "other")).lower()
    title_key = _normalize_title_key(str(features.get("title", "")))

    if title_key:
        exact_key = f"{category}::{title_key}"
        exact_match = personalization.get("exact", {}).get(exact_key)
        if exact_match:
            count = int(exact_match.get("count", 0))
            target = _cap_personalized_target(base_pred, float(exact_match.get("median_minutes", base_pred)), "exact")
            weight = _clamp(0.35 + 0.1 * min(count, 5), 0.35, PERSONAL_EXACT_MAX_WEIGHT)
            adjusted = _blend(base_pred, target, weight)
            return float(adjusted), {
                "source": "exact",
                "count": count,
                "weight": float(weight),
            }

    combined = f"{features.get('title', '')}. {features.get('description', '')}".strip(". ")
    emb = encode_text(combined)
    neighbors = []
    for item in personalization.get("examples", []):
        if str(item.get("category", "other")).lower() != category:
            continue
        sim = _embedding_similarity(emb, item.get("embedding", []))
        if title_key and title_key == str(item.get("title_key", "")):
            sim = max(sim, 0.995)
        if sim < PERSONAL_SIMILARITY_THRESHOLD:
            continue
        neighbors.append((sim, float(item.get("actual_minutes", 0))))

    if neighbors:
        neighbors.sort(key=lambda row: row[0], reverse=True)
        top_neighbors = neighbors[:5]
        weighted_sum = 0.0
        total_weight = 0.0
        sim_sum = 0.0
        for sim, minutes in top_neighbors:
            neighbor_weight = sim ** 4
            weighted_sum += neighbor_weight * minutes
            total_weight += neighbor_weight
            sim_sum += sim
        if total_weight > 0:
            target = weighted_sum / total_weight
            avg_sim = sim_sum / len(top_neighbors)
            target = _cap_personalized_target(base_pred, target, "similar")
            weight = 0.2 + max(0.0, avg_sim - PERSONAL_SIMILARITY_THRESHOLD) * 1.6 + 0.04 * (len(top_neighbors) - 1)
            weight = _clamp(weight, 0.2, PERSONAL_SIMILAR_MAX_WEIGHT)
            adjusted = _blend(base_pred, target, weight)
            return float(adjusted), {
                "source": "similar",
                "count": len(top_neighbors),
                "weight": float(weight),
                "avg_similarity": round(float(avg_sim), 3),
            }

    ratio_stats = personalization.get("category", {}).get(category)
    if ratio_stats is None:
        ratio_stats = personalization.get("overall")
    if ratio_stats:
        count = int(ratio_stats.get("count", 0))
        if count >= 3:
            ratio = float(ratio_stats.get("median_ratio", 1.0))
            target = _cap_personalized_target(base_pred, float(base_pred) * ratio, "calibration")
            weight = _clamp(0.08 + 0.02 * min(count, 8), 0.08, PERSONAL_CALIBRATION_MAX_WEIGHT)
            adjusted = _blend(base_pred, target, weight)
            return float(adjusted), {
                "source": "calibration",
                "count": count,
                "weight": float(weight),
                "ratio": round(ratio, 3),
            }

    return float(base_pred), None


def _get_title_prior() -> dict:
    global _title_prior_cache
    if _title_prior_cache is not None:
        return _title_prior_cache

    try:
        from .seed_data import get_seed_tasks

        tasks = get_seed_tasks()
        buckets = {}
        for row in tasks:
            cat = str(row.get("category", "other")).lower()
            key = _normalize_title_key(str(row.get("title", "")))
            if not key:
                continue

            actual = row.get("actualTime", row.get("actual_minutes", 0))
            try:
                minutes = float(actual)
            except Exception:
                continue
            if minutes <= 0:
                continue

            buckets.setdefault((cat, key), []).append(minutes)

        prior = {}
        for k, vals in buckets.items():
            if len(vals) >= 4:
                prior[k] = float(np.median(vals))

        _title_prior_cache = prior
    except Exception:
        _title_prior_cache = {}

    return _title_prior_cache


def _lookup_title_prior(category: str, title: str) -> float | None:
    key = _normalize_title_key(title)
    if not key:
        return None
    priors = _get_title_prior()
    return priors.get((str(category).lower(), key))


def _detect_quick_intent(title: str, desc: str) -> str | None:
    text = f"{title} {desc}".lower().strip()
    if not text:
        return None

    best_intent = None
    best_score = 0
    for intent, kws in QUICK_INTENT_KEYWORDS.items():
        score = sum(1 for kw in kws if kw in text)
        if score > best_score:
            best_score = score
            best_intent = intent

    if best_score <= 0:
        return None
    return best_intent


def _is_suspicious_time_mention(features: dict, mentioned_minutes: float) -> bool:
    if mentioned_minutes < 45:
        return False

    category = str(features.get("category", "other")).lower()
    priority = str(features.get("priority", "medium")).lower()
    days = float(_safe_float(features.get("days_until_deadline", 0), 0.0))
    if priority == "high" and category in {"work", "study"}:
        return False

    if category in {"work", "study"} and priority != "low":
        return False

    if category == "work" and days > 3:
        return False

    title = str(features.get("title", ""))
    desc = str(features.get("description", ""))
    intent = _detect_quick_intent(title, desc)
    if intent is None:
        return False

    title_words = len(title.split())
    desc_words = len(desc.split())
    if title_words > 12 or desc_words > 40:
        return False

    return True


def _count_stem_hits(text: str, stems: set[str]) -> int:
    if not text:
        return 0
    return int(sum(1 for stem in stems if stem in text))


def _apply_mention_context_blend(features: dict, raw_pred: float, mentioned_minutes: float) -> float:
    if mentioned_minutes <= 0:
        return float(raw_pred)

    title = str(features.get("title", ""))
    desc = str(features.get("description", ""))
    category = str(features.get("category", "other")).lower()
    priority = str(features.get("priority", "medium")).lower()

    intent = _detect_quick_intent(title, desc)
    if intent is None:
        return float(raw_pred)

    prior = _lookup_title_prior(category, title)
    if prior is None:
        return float(raw_pred)

    prior_f = float(prior)
    if prior_f <= 0 or prior_f > 120:
        return float(raw_pred)

    ratio = float(mentioned_minutes) / max(prior_f, 1.0)
    out = float(raw_pred)

    if ratio >= 1.6 and priority in {"low", "medium"}:
        out = 0.68 * out + 0.32 * prior_f
        cap = max(prior_f * 1.65, prior_f + 12.0)
        if category in {"work", "study"}:
            cap += 8.0
        out = min(out, cap)

    return float(out)


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _round_for_output(minutes: float) -> int:
    m = max(1.0, float(minutes))
    if m < 20:
        return int(round(m))
    if m < 60:
        return int(max(5, round(m / 5.0) * 5))
    return int(max(10, round(m / 10.0) * 10))


def _safe_int(value, default: int) -> int:
    try:
        return int(value)
    except Exception:
        return default


def _safe_float(value, default: float) -> float:
    try:
        return float(value)
    except Exception:
        return default


def _clean_text(value: str, max_len: int = 2000) -> str:
    if not value:
        return ""
    text = str(value).replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > max_len:
        return text[:max_len]
    return text


def _normalize_predict_features(features: dict) -> tuple[dict, list[str]]:
    warnings = []

    title = _clean_text(str(features.get("title", "")), max_len=512)
    description = _clean_text(str(features.get("description", "")), max_len=2000)

    category_raw = str(features.get("category", "other")).strip().lower()
    priority_raw = str(features.get("priority", "medium")).strip().lower()

    category = category_raw if category_raw in KNOWN_CATEGORIES else "other"
    priority = priority_raw if priority_raw in KNOWN_PRIORITIES else "medium"

    if category_raw != category:
        warnings.append("unknown_category_mapped_to_other")
    if priority_raw != priority:
        warnings.append("unknown_priority_mapped_to_medium")

    day_of_week = _safe_int(features.get("day_of_week", 0), 0)
    hour_of_day = _safe_int(features.get("hour_of_day", 12), 12)
    days_until_deadline = _safe_float(features.get("days_until_deadline", 0), 0.0)

    day_of_week = int(_clamp(day_of_week, 0, 6))
    hour_of_day = int(_clamp(hour_of_day, 0, 23))
    days_until_deadline = _clamp(days_until_deadline, 0, 3650)

    if not title and not description:
        warnings.append("empty_text")
    if len(title) + len(description) > 1800:
        warnings.append("long_text_input")

    normalized = {
        "category": category,
        "priority": priority,
        "title": title,
        "description": description,
        "title_length": len(title),
        "description_length": len(description),
        "has_deadline": bool(features.get("has_deadline", False)),
        "days_until_deadline": days_until_deadline,
        "day_of_week": day_of_week,
        "hour_of_day": hour_of_day,
    }
    return normalized, warnings


def _prediction_interval(raw_minutes: float, confidence_score: float, mention_minutes: float, ood: bool) -> tuple[int, int]:
    spread = 0.55 - (0.4 * confidence_score)
    if mention_minutes > 0:
        spread = min(spread, 0.15)
    if ood:
        spread = min(0.7, spread + 0.15)
    spread = _clamp(spread, 0.12, 0.7)

    lo = _clamp(raw_minutes * (1.0 - spread), MIN_ESTIMATE_MINUTES, MAX_ESTIMATE_MINUTES)
    hi = _clamp(raw_minutes * (1.0 + spread), MIN_ESTIMATE_MINUTES, MAX_ESTIMATE_MINUTES)

    if mention_minutes > 0:
        mention_lo = mention_minutes * 0.85
        mention_hi = mention_minutes * 1.15
        lo = max(lo, mention_lo)
        hi = min(hi, mention_hi)
        if lo > hi:
            lo, hi = mention_lo, mention_hi

    lo_out = _round_for_output(lo)
    hi_out = _round_for_output(hi)
    if lo_out > hi_out:
        lo_out, hi_out = hi_out, lo_out
    return lo_out, hi_out


def _confidence_label(score: float) -> str:
    if score >= 0.75:
        return "high"
    if score >= 0.5:
        return "medium"
    return "low"


def _estimate_confidence(
    model_ver: str,
    features: dict,
    mentioned_minutes: float,
    ood: bool,
    used_fallback: bool,
) -> float:
    base = {
        "personal+global": 0.78,
        "personal": 0.72,
        "global": 0.62,
        "fallback": 0.35,
    }.get(model_ver, 0.5)

    words = len(f"{features.get('title', '')} {features.get('description', '')}".split())
    if mentioned_minutes > 0:
        base += 0.12
    if words >= 8:
        base += 0.05
    elif words <= 2:
        base -= 0.08

    if used_fallback:
        base -= 0.1
    if ood:
        base -= 0.25

    return float(_clamp(base, 0.05, 0.98))


def _detect_ood(features: dict, raw_pred: float, mentioned_minutes: float, warnings: list[str]) -> bool:
    score = 0.0
    text = f"{features.get('title', '')} {features.get('description', '')}".strip()
    words = len(text.split())

    if "unknown_category_mapped_to_other" in warnings or "unknown_priority_mapped_to_medium" in warnings:
        score += 0.25
    if not text:
        score += 0.3
    elif words <= 1 and mentioned_minutes <= 0:
        score += 0.25
    if len(text) > 1200:
        score += 0.2
    if raw_pred > 10000 and words < 5:
        score += 0.25
    if _safe_float(features.get("days_until_deadline", 0), 0) > 365:
        score += 0.15

    return score >= 0.45


def _apply_quick_task_rules(features: dict, pred: float, mentioned_minutes: float) -> float:
    title = str(features.get("title", "")).lower()
    desc = str(features.get("description", "")).lower()
    text = f"{title} {desc}".strip()
    if not text:
        return float(pred)

    category = str(features.get("category", "other")).lower()
    priority = str(features.get("priority", "medium")).lower()
    days = float(_safe_float(features.get("days_until_deadline", 0), 0.0))

    quick_groups = [
        ({"входящ", "почт", "email", "e-mail", "письм"}, {"low": 25, "medium": 35, "high": 45}, {"work", "other", "personal"}),
        ({"оплат", "счет", "билет", "билеты"}, {"low": 22, "medium": 32, "high": 42}, {"work", "other", "personal", "shopping"}),
        ({"заметк", "резервн", "бэкап", "backup", "копирован"}, {"low": 20, "medium": 30, "high": 40}, {"work", "other", "personal"}),
        ({"канцеляр", "лекарств", "аптек", "докупить", "продукт", "заказ"}, {"low": 28, "medium": 38, "high": 48}, {"shopping", "personal"}),
        ({"медитац", "дыхатель", "пробежк", "растяжк"}, {"low": 20, "medium": 30, "high": 40}, {"personal"}),
    ]

    cap = None
    for kws, caps, allowed_categories in quick_groups:
        if category in allowed_categories and any(k in text for k in kws):
            cand = float(caps.get(priority, 35))
            cap = cand if cap is None else min(cap, cand)

    if cap is None:
        return float(pred)

    if float(pred) > 85:
        return float(pred)

    if priority == "high" and category in {"work", "study"}:
        return float(pred)

    title_words = len(title.split())
    desc_words = len(desc.split())
    if title_words > 8 or desc_words > 28:
        return float(pred)

    words = len(text.split())
    if category in {"shopping", "personal", "other"}:
        cap -= 2
    if words <= 8:
        cap -= 2
    if desc_words <= 5:
        cap -= 1
    if days > 7:
        cap += 4
    if mentioned_minutes >= 45 and priority == "low":
        cap = min(cap, 38)
        if title_words <= 7 and desc_words <= 14:
            cap = min(cap, 34)

    cap = float(_clamp(cap, 14, 60))
    out = float(min(float(pred), cap))

    if priority == "low" and mentioned_minutes <= 0 and out <= 80:
        shrink = 0.92
        if category in {"shopping", "personal", "other"}:
            shrink = 0.88
        out = max(12.0, out * shrink)

    return float(out)


def _apply_action_object_rules(features: dict, pred: float, mentioned_minutes: float) -> float:
    title = str(features.get("title", ""))
    desc = str(features.get("description", ""))
    text = f"{title} {desc}".lower().strip()
    if not text:
        return float(pred)

    category = str(features.get("category", "other")).lower()
    priority = str(features.get("priority", "medium")).lower()

    read_score = _count_stem_hits(text, READ_ACTION_STEMS)
    study_score = _count_stem_hits(text, STUDY_ACTION_STEMS)
    create_score = _count_stem_hits(text, CREATE_ACTION_STEMS)
    has_article = any(stem in text for stem in ARTICLE_OBJECT_STEMS)
    has_code = any(stem in text for stem in CODE_OBJECT_STEMS)

    out = float(pred)

    title_words = len(title.split())
    desc_words = len(desc.split())

    if has_article:
        if create_score > 0 and (read_score + study_score == 0):
            lower = {"low": 100.0, "medium": 140.0, "high": 190.0}.get(priority, 130.0)
            if category == "study":
                lower += 20.0
            if title_words <= 4 and desc_words <= 10:
                lower += 10.0
            out = max(out, lower)

        if read_score > 0 and study_score == 0 and create_score == 0:
            if title_words <= 4 and desc_words <= 12:
                target = {"low": 22.0, "medium": 26.0, "high": 34.0}.get(priority, 26.0)
                if category == "study":
                    target += 2.0
                out = 0.25 * out + 0.75 * target

                strict_cap = target + 6.0
                if title_words <= 3 and desc_words == 0:
                    strict_cap = target + 2.0
                if ("науч" in text) or ("research" in text):
                    strict_cap += 10.0

                out = min(out, strict_cap)
            else:
                upper = {"low": 45.0, "medium": 60.0, "high": 80.0}.get(priority, 60.0)
                if category == "study":
                    upper += 5.0
                if ("науч" in text) or ("research" in text) or ("длин" in text):
                    upper += 20.0
                out = min(out, upper)

        if study_score > 0 and create_score == 0:
            upper = {"low": 135.0, "medium": 190.0, "high": 255.0}.get(priority, 190.0)
            if study_score > 0:
                upper += 35.0
            if category == "study":
                upper += 25.0
            out = min(out, upper)

    if has_code and create_score > 0 and (read_score == 0):
        lower = {"low": 90.0, "medium": 130.0, "high": 170.0}.get(priority, 120.0)
        out = max(out, lower)

    if mentioned_minutes > 0 and has_article and create_score > 0 and mentioned_minutes < 80:
        out = max(out, 90.0)

    if mentioned_minutes > 0 and has_article and read_score > 0 and study_score == 0 and create_score == 0:
        mention_cap = 55.0
        if title_words <= 4 and desc_words <= 12:
            mention_cap = 42.0
        out = min(out, mention_cap)

    return float(out)


def extract_time_minutes(text: str) -> float:
    if not text:
        return 0.0

    t = text.lower().strip()
    total = 0.0
    found = False

    for m in re.finditer(r'(\d+(?:[.,]\d+)?)\s*(?:часов|часа|ч\.?)\b', t):
        val = float(m.group(1).replace(',', '.'))
        total += val * 60
        found = True

    for m in re.finditer(r'(\d+(?:[.,]\d+)?)\s*(?:минут|минуты|мин\.?|м\.?)\b', t):
        val = float(m.group(1).replace(',', '.'))
        total += val
        found = True

    if not found:
        written_hours = {
            'полчаса': 30, 'пол часа': 30,
            'час': 60, 'два часа': 120, 'три часа': 180,
            'четыре часа': 240, 'пять часов': 300,
            'шесть часов': 360, 'восемь часов': 480,
            'десять часов': 600, 'двенадцать часов': 720,
        }
        for phrase, mins in sorted(written_hours.items(), key=lambda x: -len(x[0])):
            if phrase in t:
                idx = t.find(phrase)
                before_ok = idx == 0 or t[idx - 1] in ' ,.-'
                if before_ok:
                    total += mins
                    found = True
                    break

    return total if found else 0.0


def _text_features(title: str, desc: str) -> dict:
    title_words = title.split() if title else []
    desc_words = desc.split() if desc else []
    combined = f"{title} {desc}".strip()
    combined_l = combined.lower()
    has_num = 1 if re.search(r'\d', combined) else 0
    mentioned = extract_time_minutes(combined)

    read_score = _count_stem_hits(combined_l, READ_ACTION_STEMS)
    study_score = _count_stem_hits(combined_l, STUDY_ACTION_STEMS)
    create_score = _count_stem_hits(combined_l, CREATE_ACTION_STEMS)

    has_article_object = 1 if any(stem in combined_l for stem in ARTICLE_OBJECT_STEMS) else 0
    has_code_object = 1 if any(stem in combined_l for stem in CODE_OBJECT_STEMS) else 0

    read_article_flag = 1 if (has_article_object and read_score > 0) else 0
    study_article_flag = 1 if (has_article_object and study_score > 0) else 0
    create_article_flag = 1 if (has_article_object and create_score > 0) else 0
    create_code_flag = 1 if (has_code_object and create_score > 0) else 0

    return {
        "title_word_count": float(len(title_words)),
        "desc_word_count": float(len(desc_words)),
        "title_char_len": float(len(title)),
        "desc_char_len": float(len(desc)),
        "has_number": float(has_num),
        "mentioned_minutes": float(mentioned),
        "has_time_mention": float(1 if mentioned > 0 else 0),
        "intent_read_score": float(read_score),
        "intent_study_score": float(study_score),
        "intent_create_score": float(create_score),
        "has_article_object": float(has_article_object),
        "has_code_object": float(has_code_object),
        "read_article_flag": float(read_article_flag),
        "study_article_flag": float(study_article_flag),
        "create_article_flag": float(create_article_flag),
        "create_code_flag": float(create_code_flag),
    }


def _save_pca(pca: PCA):
    np.save(PCA_MODEL_PATH, pca.components_.astype(np.float32))
    np.save(PCA_MEAN_PATH, pca.mean_.astype(np.float32))


def _load_pca():
    global _pca_model, _pca_mean
    if _pca_model is not None:
        return _pca_model, _pca_mean
    if not os.path.exists(PCA_MODEL_PATH):
        return None, None
    _pca_model = np.load(PCA_MODEL_PATH)
    _pca_mean = np.load(PCA_MEAN_PATH)
    return _pca_model, _pca_mean


def _reduce_embeddings(embeddings: list[list[float]]) -> list[list[float]]:
    pca_comp, pca_mean = _load_pca()
    if pca_comp is None:
        return [[0.0] * PCA_COMPONENTS for _ in embeddings]
    arr = np.array(embeddings, dtype=np.float32)
    reduced = (arr - pca_mean) @ pca_comp.T
    return reduced.tolist()


def _fit_pca(embeddings: list[list[float]]) -> list[list[float]]:
    arr = np.array(embeddings, dtype=np.float32)
    pca = PCA(n_components=PCA_COMPONENTS, random_state=42)
    reduced = pca.fit_transform(arr)
    _save_pca(pca)
    global _pca_model, _pca_mean
    _pca_model = pca.components_.astype(np.float32)
    _pca_mean = pca.mean_.astype(np.float32)
    return reduced.tolist()


def build_dataframe(tasks: list[dict], fit_pca: bool = True) -> pd.DataFrame:
    rows = []
    texts = []
    for t in tasks:
        title = t.get("title", "")
        desc = t.get("description", "")
        combined = f"{title}. {desc}" if desc else title
        texts.append(combined)
        actual = float(t.get("actualTime", t.get("actual_minutes", 0)))
        tf = _text_features(title, desc)
        rows.append({
            "category": t.get("category", "other"),
            "priority": t.get("priority", "medium"),
            "raw_title": title,
            "raw_description": desc,
            "has_deadline": float(int(bool(t.get("deadline") or t.get("has_deadline")))),
            "days_until_deadline": float(t.get("days_until_deadline", 0)),
            "day_of_week": str(int(t.get("day_of_week", 0))),
            "hour_of_day": float(t.get("hour_of_day", 12)),
            "actual_minutes": actual,
            "log_target": np.log1p(actual),
            **tf,
        })

    raw_embeddings = encode_texts(texts)
    reduced = _fit_pca(raw_embeddings) if fit_pca else _reduce_embeddings(raw_embeddings)

    for i, emb in enumerate(reduced):
        for j, val in enumerate(emb):
            rows[i][f"pca_{j}"] = float(val)

    df = pd.DataFrame(rows)
    df["category"] = df["category"].astype(str)
    df["priority"] = df["priority"].astype(str)
    df["day_of_week"] = df["day_of_week"].astype(str)
    for col in NUMERICAL_FEATURES + EMBEDDING_FEATURES:
        if col in df.columns:
            df[col] = df[col].astype(float)
    return df


def _fit_catboost(df: pd.DataFrame) -> CatBoostRegressor:
    use_gpu = os.getenv("ML_USE_GPU", "0") == "1"
    iterations = int(os.getenv("ML_ITERATIONS", "2000"))
    depth = int(os.getenv("ML_DEPTH", "7"))
    learning_rate = float(os.getenv("ML_LR", "0.03"))
    l2_leaf_reg = float(os.getenv("ML_L2", "3"))
    min_data_in_leaf = int(os.getenv("ML_MIN_LEAF", "10"))
    early_stopping_rounds = int(os.getenv("ML_EARLY_STOP", "150"))
    loss_function = os.getenv("ML_LOSS", "RMSE")

    params = dict(
        iterations=iterations,
        depth=depth,
        learning_rate=learning_rate,
        cat_features=CAT_FEATURE_INDICES,
        loss_function=loss_function,
        verbose=0,
        random_seed=42,
        early_stopping_rounds=early_stopping_rounds,
        l2_leaf_reg=l2_leaf_reg,
        min_data_in_leaf=min_data_in_leaf,
    )
    if use_gpu:
        params["task_type"] = "GPU"
        params["devices"] = "0"

    model = CatBoostRegressor(**params)
    try:
        model.fit(df[ALL_FEATURES], df["log_target"])
    except Exception:
        if not use_gpu:
            raise
        params.pop("task_type", None)
        params.pop("devices", None)
        model = CatBoostRegressor(**params)
        model.fit(df[ALL_FEATURES], df["log_target"])
    return model


def _predict_minutes(model: CatBoostRegressor, df: pd.DataFrame) -> np.ndarray:
    pool = Pool(data=df[ALL_FEATURES], cat_features=CAT_FEATURE_INDICES)
    log_preds = model.predict(pool)
    preds = np.expm1(log_preds)

    mentioned = df["mentioned_minutes"].values if "mentioned_minutes" in df.columns else np.zeros(len(preds))
    for i in range(len(preds)):
        if mentioned[i] > 0:
            preds[i] = max(preds[i], mentioned[i] * 0.85)
            preds[i] = min(preds[i], mentioned[i] * 1.15)

    return preds


def train_global_model(df: pd.DataFrame) -> dict:
    if len(df) < 5:
        return {"status": "insufficient_data", "samples_used": len(df), "mae": None, "mape": None}

    model = _fit_catboost(df)
    model.save_model(GLOBAL_MODEL_PATH)
    return _evaluate(model, df)


def train_personal_memory(user_id: str, tasks: list[dict]) -> dict:
    payload = _build_personalization_payload(user_id, tasks)
    samples_used = int(payload.get("samples_used", 0))
    if samples_used < PERSONAL_MEMORY_MIN_SAMPLES:
        return {"status": "insufficient_data", "samples_used": samples_used, "mae": None, "mape": None}

    _save_personalization(user_id, payload)
    return {
        "status": "trained",
        "samples_used": samples_used,
        "mae": None,
        "mape": None,
        "cv_mae": None,
    }


def _evaluate(model: CatBoostRegressor, df: pd.DataFrame) -> dict:
    X = df[ALL_FEATURES]
    y = df["actual_minutes"]

    preds = _predict_minutes(model, df)
    mae = mean_absolute_error(y, preds)
    mape_val = mean_absolute_percentage_error(y, preds) * 100
    mape = round(mape_val, 1) if (np.isfinite(mape_val) and mape_val < 1000) else None

    cv_mae = None
    if len(df) >= 10:
        cv_scores = cross_val_score(
            CatBoostRegressor(
                iterations=500, depth=7, learning_rate=0.03,
                cat_features=CAT_FEATURE_INDICES, loss_function="RMSE",
                verbose=0, random_seed=42, l2_leaf_reg=3, min_data_in_leaf=10,
            ),
            X, df["log_target"], cv=min(5, len(df) // 2), scoring="neg_mean_absolute_error",
        )
        cv_mae = round(-cv_scores.mean(), 1)

    return {
        "status": "trained",
        "samples_used": len(df),
        "mae": round(mae, 1),
        "mape": mape,
        "cv_mae": cv_mae,
    }


def predict_single(features: dict, user_id: str | None = None) -> dict:
    features, input_warnings = _normalize_predict_features(features)

    global_model = _load_global_model()

    df = _features_to_df(features)

    used_fallback = False

    personalization_meta = None

    if global_model:
        raw_pred = float(_predict_minutes(global_model, df)[0])
        raw_pred, personalization_meta = _apply_personalization(user_id, features, raw_pred)
    else:
        personalization = _load_personalization(user_id) if user_id else None
        if personalization:
            fallback_base = float(_fallback_estimate(features))
            raw_pred, personalization_meta = _apply_personalization(user_id, features, fallback_base)
            used_fallback = True
        else:
            used_fallback = True
            estimated = _fallback_estimate(features)
            mention_mins = extract_time_minutes(f"{features.get('title', '')} {features.get('description', '')}")
            model_ver = "fallback"
            confidence_score = _estimate_confidence(model_ver, features, mention_mins, ood=False, used_fallback=True)
            lo, hi = _prediction_interval(float(estimated), confidence_score, mention_mins, ood=False)
            return {
                "estimated_minutes": int(estimated),
                "confidence": round(confidence_score, 2),
                "confidence_score": round(confidence_score, 2),
                "confidence_label": _confidence_label(confidence_score),
                "lower_bound_minutes": int(lo),
                "upper_bound_minutes": int(hi),
                "out_of_distribution": True if "empty_text" in input_warnings else False,
                "mention_detected": bool(mention_mins > 0),
                "used_fallback": True,
                "warnings": input_warnings,
                "model_version": model_ver,
            }

    mentioned = df["mentioned_minutes"].values[0] if "mentioned_minutes" in df.columns else 0
    if mentioned > 0:
        raw_pred = _apply_mention_context_blend(features, float(raw_pred), float(mentioned))

        if _is_suspicious_time_mention(features, float(mentioned)):
            if float(raw_pred) <= 90:
                prior = _lookup_title_prior(str(features.get("category", "other")), str(features.get("title", "")))
                if prior is not None and float(prior) <= 90:
                    raw_pred = 0.72 * float(raw_pred) + 0.28 * float(prior)
                    quick_cap = max(float(prior) * 1.75, float(prior) + 14.0)
                    if float(prior) <= 50 and str(features.get("priority", "medium")).lower() == "low":
                        quick_cap = min(quick_cap, float(prior) * 1.5 + 8.0)
                else:
                    raw_pred = 0.85 * float(raw_pred) + 0.15 * float(mentioned)
                    quick_cap = 40.0 if str(features.get("priority", "medium")).lower() == "low" else 55.0

                if str(features.get("category", "other")).lower() in {"work", "study"}:
                    quick_cap += 8.0
                raw_pred = min(float(raw_pred), quick_cap)
            else:
                raw_pred = max(raw_pred, mentioned * 0.85)
                raw_pred = min(raw_pred, mentioned * 1.15)
        else:
            raw_pred = max(raw_pred, mentioned * 0.85)
            raw_pred = min(raw_pred, mentioned * 1.15)
    else:
        prior = _lookup_title_prior(str(features.get("category", "other")), str(features.get("title", "")))
        if prior is not None:
            prior_w = 0.4
            if float(prior) <= 45 and str(features.get("priority", "medium")).lower() == "low":
                prior_w = 0.25
            elif float(prior) <= 70 and str(features.get("priority", "medium")).lower() == "low":
                prior_w = 0.30
            elif float(prior) >= 900:
                prior_w = 0.5
            raw_pred = (1.0 - prior_w) * float(raw_pred) + prior_w * float(prior)

    raw_pred = _apply_quick_task_rules(features, raw_pred, float(mentioned))
    raw_pred = _apply_action_object_rules(features, raw_pred, float(mentioned))

    raw_pred = _clamp(raw_pred, MIN_ESTIMATE_MINUTES, MAX_ESTIMATE_MINUTES)

    estimated = _round_for_output(raw_pred)

    if global_model and personalization_meta is not None:
        model_ver = "global+personal_memory"
    elif global_model:
        model_ver = "global"
    elif personalization_meta is not None:
        model_ver = "fallback+personal_memory"
    else:
        model_ver = "fallback"

    if personalization_meta is not None:
        source = str(personalization_meta.get("source", "personalization"))
        count = int(personalization_meta.get("count", 0))
        input_warnings = input_warnings + [f"personalization:{source}:{count}"]

    ood = _detect_ood(features, raw_pred, float(mentioned), input_warnings)
    if ood:
        input_warnings = input_warnings + ["out_of_distribution_input"]

    confidence_score = _estimate_confidence(
        model_ver=model_ver,
        features=features,
        mentioned_minutes=float(mentioned),
        ood=ood,
        used_fallback=used_fallback,
    )
    lo, hi = _prediction_interval(raw_pred, confidence_score, float(mentioned), ood)

    return {
        "estimated_minutes": int(estimated),
        "confidence": round(confidence_score, 2),
        "confidence_score": round(confidence_score, 2),
        "confidence_label": _confidence_label(confidence_score),
        "lower_bound_minutes": int(lo),
        "upper_bound_minutes": int(hi),
        "out_of_distribution": bool(ood),
        "mention_detected": bool(mentioned > 0),
        "used_fallback": bool(used_fallback),
        "warnings": input_warnings,
        "model_version": model_ver,
    }


def _features_to_df(features: dict) -> pd.DataFrame:
    title = features.get("title", "")
    description = features.get("description", "")
    combined = f"{title}. {description}" if description else title
    raw_emb = encode_text(combined)
    reduced = _reduce_embeddings([raw_emb])[0]

    tf = _text_features(title, description)

    row = {
        "category": str(features.get("category", "other")),
        "priority": str(features.get("priority", "medium")),
        "has_deadline": float(int(features.get("has_deadline", False))),
        "days_until_deadline": float(features.get("days_until_deadline", 0)),
        "day_of_week": str(int(features.get("day_of_week", 0))),
        "hour_of_day": float(features.get("hour_of_day", 12)),
        **tf,
    }
    for i, val in enumerate(reduced):
        row[f"pca_{i}"] = float(val)

    df = pd.DataFrame([row])
    for col in NUMERICAL_FEATURES + EMBEDDING_FEATURES:
        if col in df.columns:
            df[col] = df[col].astype(float)
    return df


def _load_global_model():
    if not os.path.exists(GLOBAL_MODEL_PATH):
        return None
    m = CatBoostRegressor()
    m.load_model(GLOBAL_MODEL_PATH)
    return m


def _fallback_estimate(features: dict) -> int:
    base = 30
    category_multipliers = {"work": 1.3, "study": 1.5, "personal": 0.8, "shopping": 0.6, "other": 1.0}
    priority_multipliers = {"high": 1.2, "medium": 1.0, "low": 0.8}

    cat = features.get("category", "other")
    pri = features.get("priority", "medium")
    base = round(base * category_multipliers.get(cat, 1.0) * priority_multipliers.get(pri, 1.0))

    if features.get("has_deadline"):
        days = features.get("days_until_deadline", 7)
        if days <= 1:
            base = round(base * 0.7)
        elif days >= 7:
            base = round(base * 1.3)

    title = features.get("title", "")
    desc = features.get("description", "")
    combined = f"{title} {desc}".strip()
    mentioned = extract_time_minutes(combined)
    if mentioned > 0:
        return _round_for_output(mentioned)

    if len(title) > 50:
        base = round(base * 1.2)
    elif len(title) > 20:
        base = round(base * 1.1)
    if len(desc) > 200:
        base = round(base * 1.3)
    elif len(desc) > 50:
        base = round(base * 1.1)

    return _round_for_output(base)
