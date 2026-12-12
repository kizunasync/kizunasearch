import asyncio
import json
import unittest
from pathlib import Path
from unittest.mock import Mock, AsyncMock

from kizunasearch import matches, search, search_async, search_page, search_page_async


class ClientTest(unittest.TestCase):
    def test_contract(self):
        data = json.loads((Path(__file__).parents[2] / "contracts/fixtures/clients/lexical.json").read_text())
        client = Mock()
        response = Mock(data=data["hits"])
        client.rpc.return_value.execute.return_value = response
        rows = search(client, "products", "café", field="name")
        client.rpc.assert_called_once_with(data["rpc"], data["args"])
        self.assertEqual(rows, data["hits"])
        self.assertEqual(list(matches(rows[0]["fields"]["name"], rows[0]["positions"]["name"])), ["café"])
        client.rpc.return_value.execute = AsyncMock(return_value=response)
        self.assertEqual(asyncio.run(search_async(client, "products", "café", field="name")), rows)

    def test_page(self):
        response = Mock(data={"hits": [], "next_cursor": "opaque"})
        client = Mock()
        client.rpc.return_value.execute.return_value = response
        page = {"facets": ["brand"], "limit": 4}
        result = search_page(client, "products", "earbuds", page=page)
        client.rpc.assert_called_once_with(
            "kizunasearch_products_page", {"q": "earbuds", "page": page}
        )
        self.assertEqual(result["next_cursor"], "opaque")
        client.rpc.return_value.execute = AsyncMock(return_value=response)
        request = search_page_async(client, "products", "", options={"mode": "browse"})
        self.assertEqual(asyncio.run(request), response.data)
        client.rpc.assert_called_with(
            "kizunasearch_products_page",
            {"q": "", "options": {"mode": "browse"}, "page": {}},
        )

    def test_invalid_input(self):
        client = Mock()
        with self.assertRaises(ValueError):
            search_page(client, "bad-table", "")
        with self.assertRaises(ValueError):
            search(client, "products", "🌻" * 81)
        with self.assertRaises(ValueError):
            list(matches("🎵 café", [[2, 4], [3, 1]]))
        client.rpc.assert_not_called()
