from supabase import Client


def search_products(supabase: Client, query: str) -> list[tuple[str, str]]:
    term = query.strip()
    if not 1 <= len(term) <= 80:
        raise ValueError("Enter between 1 and 80 characters.")

    response = supabase.rpc(
        "kizunasearch_products",
        {"q": term, "search_field": "name"},
    ).execute()
    return [
        (hit["id"], hit["fields"].get("name") or hit["id"])
        for hit in response.data
    ]
