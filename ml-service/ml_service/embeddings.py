import logging

logger = logging.getLogger(__name__)

_model = None
EMBEDDING_DIM = 384
MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"


def get_embedding_model():
    global _model
    if _model is None:
        try:
            from sentence_transformers import SentenceTransformer
            logger.info(f"Loading embedding model: {MODEL_NAME}")
            _model = SentenceTransformer(MODEL_NAME)
            logger.info("Embedding model loaded successfully")
        except ImportError:
            logger.warning("sentence-transformers not installed, embeddings disabled")
            return None
        except Exception as e:
            logger.warning(f"Failed to load embedding model: {e}, embeddings disabled")
            return None
    return _model


def encode_text(text: str) -> list[float]:
    if not text or not text.strip():
        return [0.0] * EMBEDDING_DIM

    model = get_embedding_model()
    if model is None:
        return [0.0] * EMBEDDING_DIM

    try:
        vector = model.encode(text, show_progress_bar=False, normalize_embeddings=True)
        return vector.tolist()
    except Exception as e:
        logger.warning(f"Embedding encoding failed: {e}")
        return [0.0] * EMBEDDING_DIM


def encode_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return [[0.0] * EMBEDDING_DIM]

    model = get_embedding_model()
    if model is None:
        return [[0.0] * EMBEDDING_DIM for _ in texts]

    clean = [t if t and t.strip() else "" for t in texts]
    try:
        vectors = model.encode(clean, show_progress_bar=False, normalize_embeddings=True)
        return vectors.tolist()
    except Exception as e:
        logger.warning(f"Batch embedding failed: {e}")
        return [[0.0] * EMBEDDING_DIM for _ in texts]
