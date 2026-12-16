import Foundation

public struct SearchRequest<Options: Encodable>: Encodable {
    public let q: String
    public let search_field: String?
    public let comparison: String?
    public let options: Options?

    public init(
        _ query: String,
        field: String? = nil,
        comparison: String? = nil,
        options: Options? = nil
    ) {
        q = query
        search_field = field
        self.comparison = comparison
        self.options = options
    }
}

public struct Hit<Fields: Decodable>: Decodable, Identifiable {
    public let id: String
    public let fields: Fields
    public let positions: [String: [[Int]]]
    public let score: Double
    public let distance_m: Double?
    public let missing: [String]?
}

extension SearchRequest: Sendable where Options: Sendable {}
extension Hit: Sendable where Fields: Sendable {}

public enum SearchError: Error {
    case invalidInput
}

func functionName(table: String, query: String) throws -> String {
    guard table.range(of: #"\A[a-z][a-z0-9_]{0,37}\z"#, options: .regularExpression) != nil,
          query.unicodeScalars.count <= 80 else {
        throw SearchError.invalidInput
    }
    return "kizunasearch_" + table
}

public func search<Fields: Decodable, Options: Encodable>(
    table: String,
    request: SearchRequest<Options>,
    rpc: (String, SearchRequest<Options>) async throws -> Data
) async throws -> [Hit<Fields>] {
    let name = try functionName(table: table, query: request.q)
    try Task.checkCancellation()
    let data = try await rpc(name, request)
    try Task.checkCancellation()
    return try JSONDecoder().decode([Hit<Fields>].self, from: data)
}
