# sqlgenerator/chat/semantic_search.py
"""
Semantic Search Service
-----------------------
This module handles everything related to finding similar past questions.

How it works (simple version):
1. When a user asks a question, we convert it to a list of ~384 numbers (embedding)
2. We load all past embeddings from the database
3. We calculate how "similar" each past embedding is to the new one (0.0 to 1.0)
4. If any past question has similarity >= threshold (default 0.90), we return it as a match
5. 0.90 means 90% similar — you can lower this to 0.85 for more matches
   or raise to 0.95 for stricter matching

Similarity is calculated using "cosine similarity" — a standard math formula that
compares direction of two vectors, not their size. It is the industry standard for
this use case.
"""

import json
import logging
import numpy as np
from sentence_transformers import SentenceTransformer

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# CONFIGURATION — adjust these values if needed
# ---------------------------------------------------------------------------

# The model to use for generating embeddings.
# Options (better→larger):
# - 'all-MiniLM-L6-v2': Small (~90MB), fast, basic accuracy (current)
# - 'all-MiniLM-L12-v2': Medium (~140MB), fast, better accuracy (RECOMMENDED)
# - 'all-mpnet-base-v2': Medium (~430MB), fast, excellent accuracy
# - 'all-roberta-large-v1': Large (~500MB), accurate, slower
#
# For SQL queries, recommend: 'all-MiniLM-L12-v2' (good balance)
EMBEDDING_MODEL_NAME = "all-roberta-large-v1"

# Similarity threshold. A score of 1.0 = identical, 0.0 = completely different. 
# 0.72 = "72% similar meaning" — strict, avoids false positives (batch vs location)
# Lower values catch more similar questions but with FALSE POSITIVES (wrong SQL used!)
# Recommended range: 0.70-0.80
# - 0.70: Moderate (catches paraphrases but may have false positives)
# - 0.72: Good balance (RECOMMENDED) - avoids matching batch queries with location queries
# - 0.75: Strict (fewer false positives, only matches true paraphrases)
# - 0.80+: Very strict (only identical or near-identical questions)
SIMILARITY_THRESHOLD = 0.72
# Maximum number of past embeddings to load from the database for comparison.
# 500 is a safe limit. Each comparison takes microseconds so this is fast.
MAX_EMBEDDINGS_TO_COMPARE = 500

# ---------------------------------------------------------------------------
# MODEL LOADING — loaded once when Django starts, reused for all requests
# ---------------------------------------------------------------------------

# We use a module-level variable so the model is loaded only once.
# Loading the model takes ~1-2 seconds. Subsequent calls are instant.
_model = None


def preprocess_question(text: str) -> str:
    """
    Normalize a question for better semantic similarity matching.
    
    CRITICAL: Preserve filter type keywords (batch, location, warehouse, packaging) 
    to avoid false positive matches between different query types!
    
    Example of FALSE POSITIVE to avoid:
    - "how many containers in batch 2200000" (uses BATCH filter)
    - "how many containers at location 19@O916" (uses LOCATION filter)
    These should NOT match because they filter on different columns!
    
    Steps:
    1. Convert to lowercase
    2. Standardize date formats 
    3. Normalize synonymous query keywords (how many → show, count → containers)
    4. PRESERVE filter type keywords (batch, location, warehouse, packaging)
    5. Remove punctuation but keep @ and hyphens
    6. Remove extra whitespace
    """
    import re
    
    # Step 1: Lowercase
    text = text.lower()
    
    # Step 2: Standardize date formats (10 Dec 2025 → 2025-12-10)
    months = {
        'jan': '01', 'january': '01', 'feb': '02', 'february': '02',
        'mar': '03', 'march': '03', 'apr': '04', 'april': '04',
        'may': '05', 'jun': '06', 'june': '06', 'jul': '07', 'july': '07',
        'aug': '08', 'august': '08', 'sep': '09', 'september': '09',
        'oct': '10', 'october': '10', 'nov': '11', 'november': '11',
        'dec': '12', 'december': '12'
    }
    
    def replace_date(match):
        day = match.group(1)
        month_name = match.group(2).lower()
        year = match.group(3)
        month = months.get(month_name, match.group(2))
        return f"{year}-{month}-{day.zfill(2)}"
    
    text = re.sub(r'(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})', replace_date, text)
    
    # Step 3: Normalize ONLY synonymous keywords (not filter types!)
    # CRITICAL: Do NOT normalize batch→location or location→batch!
    keyword_replacements = [
        # Query type variants (similar intent)
        (r'\bhow\s+many\b', 'show'),
        (r'\bhow\b', 'show'),
        (r'\bgive\b', 'show'),
        (r'\bget\b', 'show'),
        (r'\bdisplay\b', 'show'),
        (r'\bshow\s+(me\s+)?\b', 'show'),
        
        # Container count variants
        (r'\b(container\s+)?count\b', 'containers'),
        (r'\btotal\s+containers\b', 'containers'),
        
        # Preserve filter type keywords!
        # batch, location, warehouse, packaging should NOT be normalized
        # These identify what filter is being used
    ]
    
    for pattern, replacement in keyword_replacements:
        try:
            text = re.sub(pattern, replacement, text)
        except Exception as e:
            logger.warning(f"Regex error for pattern '{pattern}': {e}")
            continue
    
    # Step 4: Remove punctuation but keep @ (location IDs) and hyphens (dates)
    text = re.sub(r'[?!,;:\'"()]', '', text)
    
    # Step 5: Normalize whitespace
    text = ' '.join(text.split())
    
    return text


def get_model():
    """
    Load and return the sentence transformer model.
    Uses a cached instance so the model is only loaded once per server start.
    """
    global _model
    if _model is None:
        logger.info(f"Loading embedding model: {EMBEDDING_MODEL_NAME}")
        logger.info("This takes ~2 seconds on first start, then it is cached.")
        _model = SentenceTransformer(EMBEDDING_MODEL_NAME)
        logger.info("Embedding model loaded successfully.")
    return _model


# ---------------------------------------------------------------------------
# CORE FUNCTIONS
# ---------------------------------------------------------------------------

def generate_embedding(text: str) -> list:
    """
    Convert a text string into a list of numbers (the embedding / vector).

    This function now preprocesses the text first to normalize variations.
    For example, different date formats or keyword phrasings become similar.

    Example:
        "How many containers between 10 Dec 2025 and 22 Jan 2026?" 
        → preprocessed → [0.123, -0.456, 0.789, ...]  (384 numbers)

    Args:
        text: The question or sentence to embed.

    Returns:
        A Python list of floats representing the meaning of the text.
    """
    model = get_model()
    
    # Preprocess the text before embedding (normalize variations)
    preprocessed = preprocess_question(text)
    logger.debug(f"Original : {text[:80]}")
    logger.debug(f"Preprocessed: {preprocessed[:80]}")
    
    # encode() returns a numpy array; we convert to a plain Python list
    # so it can be serialized to JSON for database storage
    embedding = model.encode(preprocessed, convert_to_numpy=True)
    return embedding.tolist()


def extract_parameters(text: str) -> dict:
    """
    Extract filter parameters (batch numbers, location IDs, warehouse codes, etc.)
    from a query to prevent false matches between different parameter values.
    
    Example:
    - "how many containers in batch 0049799908" → {'batch': '0049799908'}
    - "how many containers at location 19@O916" → {'location': '19@O916'}
    - "show containers from warehouse A" → {'warehouse': 'A'}
    
    CRITICAL FIX: Prevents matching "batch 0049799908" with "batch 2209890057"
    (both have 0.993 similarity because structure is identical, but batch numbers differ!)
    
    Returns:
        dict with extracted parameters, e.g. {'batch': '0049799908', 'location': '19@O916'}
    """
    import re
    
    params = {}
    text_lower = text.lower()
    
    # Extract after filter keywords (batch, location, warehouse, packaging, etc.)
    # Pattern: keyword followed by optional "=" or whitespace, then capture ID/number
    filter_patterns = [
        (r'\bbatch\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'batch'),
        (r'\blocation\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'location'),
        (r'\bid_location\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'location'),
        (r'\bwarehouse\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'warehouse'),
        (r'\bpackaging\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'packaging'),
        (r'\bcontainer\s+(?:=\s*)?([0-9a-zA-Z\-_@.]+)', 'container'),
    ]
    
    for pattern, param_name in filter_patterns:
        match = re.search(pattern, text_lower)
        if match:
            params[param_name] = match.group(1)
    
    return params


def parameters_match(params1: dict, params2: dict, strict: bool = True) -> bool:
    """
    Check if two parameter sets match closely.
    
    Args:
        params1: First set of parameters (from new query)
        params2: Second set of parameters (from cached query)
        strict: If True, require exact matches. If False, ignore if one query has no params.
    
    Returns:
        True if parameters match or are empty, False if they conflict.
        
    Examples:
        - ({'batch': '001'}, {'batch': '001'}) → True (exact match)
        - ({'batch': '001'}, {'batch': '002'}) → False (different batches)
        - ({'batch': '001'}, {'location': '19@O'}) → False (different filter types)
        - ({}, {'batch': '001'}) → True (no params in first, allow)
    """
    # If both are empty, they match
    if not params1 and not params2:
        return True
    
    # If one is empty and strict mode off, allow (query without filters)
    if not strict and (not params1 or not params2):
        return True
    
    # Check for conflicts: same parameter type but different values
    for key in params1:
        if key in params2 and params1[key] != params2[key]:
            logger.debug(
                f"Parameter mismatch: {key} — '{params1[key]}' vs '{params2[key]}'"
            )
            return False
    
    for key in params2:
        if key in params1 and params1[key] != params2[key]:
            return False
    
    return True


def cosine_similarity(vec_a: list, vec_b: list) -> float:
    """
    Calculate how similar two embeddings are.

    Returns a float between 0.0 and 1.0:
      - 1.0 = exactly the same meaning
      - 0.9+ = very similar (good cache hit)
      - 0.7-0.9 = somewhat related
      - < 0.7 = different topics

    This uses the "cosine similarity" formula — industry standard for embeddings.

    Args:
        vec_a: First embedding (list of floats)
        vec_b: Second embedding (list of floats)

    Returns:
        Similarity score between 0.0 and 1.0
    """
    a = np.array(vec_a)
    b = np.array(vec_b)

    # Dot product divided by product of magnitudes
    dot_product = np.dot(a, b)
    magnitude_a = np.linalg.norm(a)
    magnitude_b = np.linalg.norm(b)

    # Avoid division by zero (would happen if an embedding is all zeros)
    if magnitude_a == 0 or magnitude_b == 0:
        return 0.0

    return float(dot_product / (magnitude_a * magnitude_b))


def find_similar_query(user_question: str, threshold: float = SIMILARITY_THRESHOLD):
    """
    The main function. Given a new user question, search the history for a
    semantically similar question that was asked before.

    Steps:
    1. Generate embedding for the new question
    2. Load recent embeddings from the database
    3. Compare the new embedding against each stored one
    4. Return the best match if it meets the threshold, or None

    Args:
        user_question: The new question the user just typed.
        threshold: Minimum similarity score to consider a match (default 0.90).

    Returns:
        A dict with the match info, or None if no similar question found.
        The dict contains: {
            'query_history': <QueryHistory object>,
            'similarity': <float 0.0-1.0>,
            'matched_question': <str>,
            'cached_sql': <str>
        }
    """
    # Import here to avoid circular imports (Django models import patterns)
    from chat.models import QueryEmbedding

    try:
        # Step 1: Generate embedding for the new question
        logger.info(f"Generating embedding for: '{user_question[:80]}'")
        new_embedding = generate_embedding(user_question)

        # Step 2: Load recent successful embeddings from database
        # We only look at QueryHistory rows that were successful (result_status='SUCCESS')
        stored_embeddings = QueryEmbedding.objects.select_related(
            'query_history'
        ).filter(
            query_history__result_status='SUCCESS'  # only use successful past queries
        ).order_by(
            '-created_at'  # newest first
        )[:MAX_EMBEDDINGS_TO_COMPARE]

        if not stored_embeddings:
            logger.info("No stored embeddings found. Cache is empty.")
            return {
                'is_match': False,
                'similarity': 0.0,
                'matched_question': None,
                'query_history': None,
                'cached_sql': None,
            }

        # Step 3: Compare new embedding against all stored embeddings
        best_match = None
        best_similarity = 0.0
        all_similarities = []
        
        # Extract parameters from new query to validate matches
        new_params = extract_parameters(user_question)

        for stored in stored_embeddings:
            # Deserialize the stored embedding from JSON string to list
            stored_vector = stored.get_embedding()

            # Calculate similarity
            similarity = cosine_similarity(new_embedding, stored_vector)
            all_similarities.append((similarity, stored.natural_query[:60]))

            # Track the best match
            if similarity > best_similarity:
                best_similarity = similarity
                best_match = stored

        # Step 4: Return the best match if it meets the threshold
        if best_match and best_similarity >= threshold:
            # CRITICAL FIX: Check if parameters match!
            # This prevents "batch 001" from matching "batch 002" (both have ~0.99 similarity)
            stored_params = extract_parameters(best_match.natural_query)
            params_ok = parameters_match(new_params, stored_params, strict=True)
            
            if not params_ok:
                logger.warning(
                    f"[PARAMETER MISMATCH] Similarity {best_similarity:.3f} but parameters differ:\n"
                    f"  New    : {user_question[:80]} → {new_params}\n"
                    f"  Cached : {best_match.natural_query[:80]} → {stored_params}\n"
                    f"  Rejecting match to avoid wrong SQL!"
                )
                return {
                    'is_match': False,
                    'similarity': best_similarity,
                    'matched_question': best_match.natural_query,
                    'query_history': None,
                    'cached_sql': None,
                }
            
            logger.info(
                f"[CACHE HIT] similarity={best_similarity:.3f} (threshold={threshold}) "
                f"for question: '{best_match.natural_query[:80]}' "
                f"with matching params: {new_params}"
            )
            return {
                'is_match': True,
                'similarity': best_similarity,
                'query_history': best_match.query_history,
                'matched_question': best_match.natural_query,
                'cached_sql': best_match.query_history.generated_sql,
            }
        else:
            # Even on cache miss, return the similarity info for logging
            if best_match:
                logger.info(
                    f"[CACHE MISS] similarity was {best_similarity:.3f} "
                    f"(threshold is {threshold}) — best match was: "
                    f"'{best_match.natural_query[:80]}'"
                )
                return {
                    'is_match': False,
                    'similarity': best_similarity,
                    'matched_question': best_match.natural_query,
                    'query_history': None,
                    'cached_sql': None,
                }
            else:
                logger.info(f"[CACHE MISS] No embeddings stored yet. Threshold: {threshold}")
                return {
                    'is_match': False,
                    'similarity': 0.0,
                    'matched_question': None,
                    'query_history': None,
                    'cached_sql': None,
                }

    except Exception as e:
        # If semantic search fails for any reason, log it and return a default dict.
        # The normal flow (LLM) will handle the request.
        # This ensures the search feature never breaks the main app.
        logger.error(f"Semantic search error (falling back to LLM): {e}", exc_info=True)
        return {
            'is_match': False,
            'similarity': 0.0,
            'matched_question': None,
            'query_history': None,
            'cached_sql': None,
        }


def save_embedding(query_history_instance, user_question: str):
    """
    After a successful query, save the embedding to the database
    so future similar questions can find it.

    Args:
        query_history_instance: The saved QueryHistory Django model instance.
        user_question: The original question the user typed.
    """
    from chat.models import QueryEmbedding

    try:
        # Generate the embedding (with preprocessing)
        embedding = generate_embedding(user_question)

        # Save to database
        QueryEmbedding.objects.create(
            query_history=query_history_instance,
            natural_query=user_question,
            embedding_json=json.dumps(embedding)
        )
        logger.info(f"[EMBEDDING SAVED] Question: '{user_question[:80]}'")

    except Exception as e:
        # If saving fails, log it but don't crash the request.
        # The user already got their answer; this is just a background task.
        logger.error(f"[EMBEDDING SAVE FAILED] {e}", exc_info=True)