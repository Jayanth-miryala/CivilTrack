"""
Rule-Based Duplicate Complaint Detection Service
No AI / Machine Learning: Uses Python difflib.SequenceMatcher, keyword matching,
and geographical coordinate proximity calculations.
"""

import math
from datetime import datetime, timedelta
from difflib import SequenceMatcher
from database import fetch_all

def calculate_distance_meters(lat1, lon1, lat2, lon2):
    """
    Computes approximate distance in meters between two coordinates using Haversine formula.
    Useful for detecting if two civic complaints are reported at the same street spot.
    """
    if lat1 is None or lon1 is None or lat2 is None or lon2 is None:
        return None

    # Earth radius in meters
    R = 6371000.0

    phi1 = math.radians(float(lat1))
    phi2 = math.radians(float(lat2))
    delta_phi = math.radians(float(lat2) - float(lat1))
    delta_lambda = math.radians(float(lon2) - float(lon1))

    a = (math.sin(delta_phi / 2.0) ** 2 +
         math.cos(phi1) * math.cos(phi2) * (math.sin(delta_lambda / 2.0) ** 2))
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

    return R * c

def compute_text_similarity(str1, str2):
    """
    Computes text similarity ratio between 0.0 and 1.0 using standard library difflib.
    """
    if not str1 or not str2:
        return 0.0
    return SequenceMatcher(None, str1.lower().strip(), str2.lower().strip()).ratio()

def compute_keyword_overlap(text1, text2):
    """
    Computes word intersection ratio between two text strings, ignoring short common stop words.
    """
    stop_words = {"the", "a", "an", "in", "on", "at", "to", "for", "of", "and", "is", "near", "opposite", "road", "street"}
    words1 = {w for w in text1.lower().split() if len(w) > 2 and w not in stop_words}
    words2 = {w for w in text2.lower().split() if len(w) > 2 and w not in stop_words}
    
    if not words1 or not words2:
        return 0.0
    
    overlap = words1.intersection(words2)
    return len(overlap) / min(len(words1), len(words2))

def find_potential_duplicates(category, title, description, location_text, latitude=None, longitude=None, exclude_id=None, days_lookback=30):
    """
    Finds potential duplicate complaints from the past 30 days matching category,
    location proximity, and textual similarity.
    Returns a list of matching complaints with similarity scores and explanations.
    """
    cutoff_date = datetime.now() - timedelta(days=days_lookback)

    # 1. Fetch recent open complaints in the same category
    query = """
        SELECT id, tracking_id, title, description, category, status, 
               location_text, latitude, longitude, created_at
        FROM complaints
        WHERE category = %s
          AND created_at >= %s
          AND status NOT IN ('Verified', 'Rejected')
    """
    params = [category, cutoff_date]
    if exclude_id:
        query += " AND id != %s"
        params.append(exclude_id)

    candidates = fetch_all(query, tuple(params))
    potential_duplicates = []

    # 2. Compare candidate complaints with the new complaint
    for cand in candidates:
        title_sim = compute_text_similarity(title, cand["title"])
        desc_sim = compute_text_similarity(description, cand["description"])
        keyword_sim = compute_keyword_overlap(title, cand["title"])
        loc_text_sim = compute_text_similarity(location_text, cand["location_text"])

        # Check geo-distance if both have coordinates
        distance_meters = None
        is_nearby = False
        if latitude is not None and longitude is not None and cand["latitude"] and cand["longitude"]:
            distance_meters = calculate_distance_meters(latitude, longitude, cand["latitude"], cand["longitude"])
            if distance_meters is not None and distance_meters <= 500:  # Within 500 meters
                is_nearby = True

        # Rule 1: Nearby location (< 500m) with high title keyword overlap or title similarity
        if is_nearby and (title_sim >= 0.40 or keyword_sim >= 0.35):
            score = round(min(0.95, max(title_sim, keyword_sim) + 0.30), 2)
            potential_duplicates.append({
                "complaint": cand,
                "similarity_score": score,
                "reason": f"Nearby location (~{int(distance_meters)}m) with matching issue keywords in title."
            })
            continue

        # Rule 2: Very high title or description text similarity
        if title_sim >= 0.70 or desc_sim >= 0.75:
            score = round(max(title_sim, desc_sim), 2)
            potential_duplicates.append({
                "complaint": cand,
                "similarity_score": score,
                "reason": f"High text similarity ({int(score * 100)}%) in complaint title/description."
            })
            continue

        # Rule 3: Matching location description and moderate title overlap
        if loc_text_sim >= 0.60 and (title_sim >= 0.50 or keyword_sim >= 0.40):
            score = round(min(0.85, (loc_text_sim + title_sim) / 2 + 0.15), 2)
            potential_duplicates.append({
                "complaint": cand,
                "similarity_score": score,
                "reason": f"Matching location description and similar issue keywords."
            })
            continue

    # Sort potential duplicates descending by score
    potential_duplicates.sort(key=lambda x: x["similarity_score"], reverse=True)
    return potential_duplicates
