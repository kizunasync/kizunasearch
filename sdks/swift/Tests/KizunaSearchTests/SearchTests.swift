import XCTest
@testable import KizunaSearch

final class SearchTests: XCTestCase {
    struct Product: Decodable {
        let name: String
    }

    func testSearchDecodesVisibleColumns() async throws {
        let request = SearchRequest<[String: String]>("bag", field: "name")
        let rows: [Hit<Product>] = try await search(table: "products", request: request) { name, params in
            XCTAssertEqual(name, "kizunasearch_products")
            XCTAssertEqual(params.search_field, "name")
            return Data(#"[{"id":"7","fields":{"name":"Bag"},"score":1,"positions":{"name":[[0,3]]}}]"#.utf8)
        }
        XCTAssertEqual(rows.first?.fields.name, "Bag")
        XCTAssertEqual(rows.first?.id, "7")
        XCTAssertEqual(rows.first?.positions["name"], [[0, 3]])
        XCTAssertNil(rows.first?.missing)
    }

    func testPartialHitsAndFullToleranceRangesSurviveDecoding() throws {
        let json = Data(#"""
        {
            "hits": [
                {"id":"1","fields":{"name":"Wireless"},"score":1,"positions":{"name":[[6,1],[7,1]]},"missing":["zzz"]},
                {"id":"2","fields":{"name":"Speaker"},"score":0.5,"positions":{"name":[[0,1]]},"missing":[]}
            ],
            "total":2, "groups":2, "facets":{}, "count_scope":"matches"
        }
        """#.utf8)
        let page = try JSONDecoder().decode(SearchPage<Product>.self, from: json)
        XCTAssertEqual(page.hits[0].positions["name"], [[6, 1], [7, 1]])
        XCTAssertEqual(page.hits[0].missing, ["zzz"])
        XCTAssertEqual(page.hits[1].missing, [])
    }

    func testCancelledCallerDiscardsTheReply() async throws {
        let task = Task {
            let request = SearchRequest<[String: String]>("bag")
            let rows: [Hit<Product>] = try await search(table: "products", request: request) { _, _ in
                withUnsafeCurrentTask { $0?.cancel() }
                return Data("[]".utf8)
            }
            return rows
        }
        do {
            _ = try await task.value
            XCTFail("An obsolete query must not replace the results.")
        } catch is CancellationError {}
    }

    func testTransportFailureReachesTheCaller() async throws {
        let request = SearchRequest<[String: String]>("bag")
        do {
            let _: [Hit<Product>] = try await search(table: "products", request: request) { _, _ in
                throw URLError(.notConnectedToInternet)
            }
            XCTFail("Transport errors should reach the search screen.")
        } catch let error as URLError {
            XCTAssertEqual(error.code, .notConnectedToInternet)
        }
    }

    func testPagePreservesCursorAndFacetValues() throws {
        let data = Data("""
        {
            "hits": [],
            "total": 2,
            "groups": 1,
            "count_scope": "matches",
            "facets": {
                "brand": {
                    "truncated": false,
                    "values": [{"value": "Audio", "count": 2}]
                }
            },
            "next_cursor": "opaque"
        }
        """.utf8)
        let page = try JSONDecoder().decode(SearchPage<Product>.self, from: data)
        XCTAssertEqual(page.countScope, "matches")
        XCTAssertEqual(page.nextCursor, "opaque")
        XCTAssertEqual(page.facets["brand"]?.values.first?.value, "Audio")
        XCTAssertEqual(page.facets["brand"]?.values.first?.count, 2)
    }

    func testRequestLimits() throws {
        XCTAssertThrowsError(try functionName(table: "bad\n", query: "a"))
        XCTAssertThrowsError(try functionName(table: "products", query: String(repeating: "🌻", count: 81)))
        XCTAssertEqual(try functionName(table: "products", query: "🌻"), "kizunasearch_products")
    }
}
