import asyncio
import json
import os
import sys
from pathlib import Path

from kizunasearch import search, search_async, search_page, search_page_async
from products import search_products
from supabase import acreate_client, create_client


async def run():
    asynchronous = "--async" in sys.argv
    url, key = os.environ["KS_URL"], os.environ["KS_KEY"]
    client = await acreate_client(url, key) if asynchronous else create_client(url, key)
    rows, page = (search_async, search_page_async) if asynchronous else (search, search_page)
    results = []
    for case in json.loads(Path(os.environ["KS_CASES"]).read_text()):
        call = page if "page" in case else rows
        params = {k: case[k] for k in ("field", "comparison", "options", "page") if k in case}
        try:
            request = call(client, case["table"], case["q"], **params)
            results.append(await request if asynchronous else request)
        except Exception as exc:
            results.append({"rejected": True, "reason": type(exc).__name__})
    if not asynchronous:
        sample = search_products(client, "headpones")
        if sorted(key for key, _ in sample) != ["1", "2", "3", "8"]:
            raise AssertionError("The product example returned unexpected rows.")
    Path(os.environ["KS_RESULTS"]).write_text(json.dumps(results))


asyncio.run(run())
