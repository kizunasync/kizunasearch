import Supabase

public struct Facet: Decodable, Sendable {
    public struct Bucket: Decodable, Sendable {
        public let value: AnyJSON
        public let count: Int
    }

    public let truncated: Bool
    public let values: [Bucket]
}

public struct SearchPage<Fields: Decodable>: Decodable {
    public let hits: [Hit<Fields>]
    public let total: Int
    public let groups: Int
    public let facets: [String: Facet]
    public let countScope: String
    public let nextCursor: String?

    enum CodingKeys: String, CodingKey {
        case hits, total, groups, facets
        case countScope = "count_scope"
        case nextCursor = "next_cursor"
    }
}

extension SearchPage: Sendable where Fields: Sendable {}

public extension SupabaseClient {
    func searchRows<Fields: Decodable>(
        in table: String,
        query: String,
        field: String? = nil,
        comparison: String? = nil,
        options: [String: AnyJSON]? = nil,
        as: Fields.Type
    ) async throws -> [Hit<Fields>] {
        try await searchResult(
            table: table,
            query: query,
            field: field,
            comparison: comparison,
            options: options,
            page: nil
        )
    }

    func searchPage<Fields: Decodable>(
        in table: String,
        query: String,
        field: String? = nil,
        comparison: String? = nil,
        options: [String: AnyJSON]? = nil,
        page: [String: AnyJSON] = [:],
        as: Fields.Type
    ) async throws -> SearchPage<Fields> {
        try await searchResult(
            table: table,
            query: query,
            field: field,
            comparison: comparison,
            options: options,
            page: page
        )
    }

    private func searchResult<Result: Decodable>(
        table: String,
        query: String,
        field: String?,
        comparison: String?,
        options: [String: AnyJSON]?,
        page: [String: AnyJSON]?
    ) async throws -> Result {
        let name = try functionName(table: table, query: query)
        var params: [String: AnyJSON] = ["q": .string(query)]
        params["search_field"] = field.map(AnyJSON.string)
        params["comparison"] = comparison.map(AnyJSON.string)
        params["options"] = options.map(AnyJSON.object)
        params["page"] = page.map(AnyJSON.object)

        try Task.checkCancellation()
        let value: Result = try await rpc(page == nil ? name : name + "_page", params: params)
            .execute()
            .value
        try Task.checkCancellation()
        return value
    }
}
