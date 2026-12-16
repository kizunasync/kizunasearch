import Foundation
import KizunaSearch
import Supabase
import SwiftUI
import XCTest

private struct Example: Decodable {
    let table: String
    let q: String
    let field: String?
    let comparison: String?
    let options: [String: AnyJSON]?
    let page: [String: AnyJSON]?
}

private typealias Fields = [String: AnyJSON]

private func encodeHit(_ hit: Hit<Fields>) -> [String: Any] {
    [
        "id": hit.id,
        "fields": hit.fields.mapValues(\.value),
        "positions": hit.positions,
        "score": hit.score,
        "distance_m": hit.distance_m as Any,
        "missing": hit.missing as Any,
    ]
}

final class LiveTests: XCTestCase {
    func testRealQueries() async throws {
        let env = ProcessInfo.processInfo.environment
        let input = try Data(contentsOf: URL(fileURLWithPath: XCTUnwrap(env["KS_CASES"])))
        let cases = try JSONDecoder().decode([Example].self, from: input)
        let client = makeClient(
            url: try XCTUnwrap(URL(string: XCTUnwrap(env["KS_URL"]))),
            publishableKey: try XCTUnwrap(env["KS_KEY"])
        )
        await MainActor.run {
            let view = NSHostingView(rootView: Products(supabase: client))
            view.frame = NSRect(x: 0, y: 0, width: 390, height: 640)
            view.layoutSubtreeIfNeeded()
            XCTAssertGreaterThan(view.fittingSize.height, 0)
        }
        var results = [Any]()
        for item in cases {
            do {
                if let page = item.page {
                    let result = try await client.searchPage(
                        in: item.table, query: item.q, field: item.field,
                        comparison: item.comparison, options: item.options, page: page, as: Fields.self
                    )
                    let facets = result.facets.mapValues { facet in
                        [
                            "truncated": facet.truncated,
                            "values": facet.values.map { ["value": $0.value.value, "count": $0.count] as [String: Any] },
                        ] as [String: Any]
                    }
                    results.append([
                        "hits": result.hits.map(encodeHit),
                        "total": result.total,
                        "groups": result.groups,
                        "facets": facets,
                        "count_scope": result.countScope,
                        "next_cursor": result.nextCursor as Any,
                    ] as [String: Any])
                } else {
                    let hits = try await client.searchRows(
                        in: item.table, query: item.q, field: item.field,
                        comparison: item.comparison, options: item.options, as: Fields.self
                    )
                    results.append(hits.map(encodeHit))
                }
            } catch {
                results.append(["rejected": true, "reason": String(describing: type(of: error))] as [String: Any])
            }
        }
        let rows = try await products(matching: "headpones", using: client)
        XCTAssertEqual(rows.map(\.id).sorted(), ["1", "2", "3", "8"])
        let page = try await productPage(using: client, query: "headphones")
        XCTAssertEqual(page.hits.map(\.id).sorted(), ["1", "2", "3", "8"])
        XCTAssertNil(page.nextCursor)

        let output = try JSONSerialization.data(withJSONObject: results)
        try output.write(to: URL(fileURLWithPath: XCTUnwrap(env["KS_RESULTS"])))
    }
}
