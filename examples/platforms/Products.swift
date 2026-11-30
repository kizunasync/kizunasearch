import Foundation
import KizunaSearch
import Supabase
import SwiftUI

struct Products: View {
    let supabase: SupabaseClient

    private struct Fields: Decodable {
        let name: String?
    }

    @State private var query = "headphones"
    @State private var request: String?
    @State private var hits: [Hit<Fields>]?
    @State private var failed = false

    private var term: String {
        query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var body: some View {
        VStack(spacing: 16) {
            TextField("Product", text: $query)
                .textFieldStyle(.roundedBorder)
                .disabled(request != nil)

            Button(request == nil ? "Search" : "Searching…") {
                request = term
            }
            .disabled(request != nil || term.isEmpty || term.unicodeScalars.count > 80)

            if failed {
                Text("Search failed. Try again.")
            } else if hits?.isEmpty == true {
                Text("Try a different product name.")
            }

            List(hits ?? []) { hit in
                Text(hit.fields.name ?? hit.id)
            }
        }
        .padding()
        .task(id: request) {
            if let request {
                await search(request)
            }
        }
    }

    @MainActor
    private func search(_ term: String) async {
        failed = false
        hits = nil
        defer { request = nil }

        do {
            hits = try await supabase.searchRows(
                in: "products",
                query: term,
                as: Fields.self
            )
        } catch {
            failed = !Task.isCancelled
        }
    }
}
