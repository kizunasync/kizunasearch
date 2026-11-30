import Foundation
import Supabase
import SwiftUI

struct Products: View {
    let supabase: SupabaseClient

    private struct Fields: Decodable {
        let name: String?
    }

    private struct ResultRow: Decodable, Identifiable {
        let id: String
        let fields: Fields
    }

    @State private var query = "headphones"
    @State private var request: String?
    @State private var hits: [ResultRow]?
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
            let rows: [ResultRow] = try await supabase
                .rpc("kizunasearch_products", params: ["q": term])
                .execute()
                .value
            try Task.checkCancellation()
            hits = rows
        } catch {
            failed = !Task.isCancelled
        }
    }
}
