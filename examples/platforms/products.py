from kizunasearch import search
from supabase import Client


def search_products(supabase: Client, query: str) -> list[tuple[str, str]]:
    term = query.strip()
    if not 1 <= len(term) <= 80:
        raise ValueError("Enter between 1 and 80 characters.")

    hits = search(supabase, "products", term, field="name")
    return [
        (hit["id"], hit["fields"].get("name") or hit["id"])
        for hit in hits
    ]
